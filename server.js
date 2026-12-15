'use strict';

// Hakim AI Study — stateless backend.
//
// The book lives in the browser tab's memory. The server holds no session and
// no book data: every request carries what it needs. A Render restart or a
// free-tier sleep therefore cannot lose the user's work. The only server state
// is a short-lived progress record for an extraction that is running right now
// (see /api/jobs/:id); if the server restarts mid-extraction the browser simply
// re-sends the same file.

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');

const { extractBook } = require('./lib/extract');
const { extractOffice, textSections, toSegments } = require('./lib/office');
const { fetchPage } = require('./lib/web');
const { readVideo, probeVideo } = require('./lib/youtube');
const units = require('./lib/units');
const { BookIndex, normalize, tokenize } = require('./lib/text');
const { buildPageMap, normalizeAiIndex, heuristicIndex } = require('./lib/structure');
const { generate, generateWithCache, parseJson, engineInfo, GEMINI_MODEL } = require('./lib/ai');
const lessonStore = require('./lib/store');
const prompts = require('./lib/prompts');

const app = express();
const PORT = process.env.PORT || 8080;

const MAX_PAGES = Number(process.env.MAX_PAGES) || 400;
const MAX_OCR_PAGES = Number(process.env.MAX_OCR_PAGES) || 25;
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 32;
const MAX_TEXT_CHARS = Number(process.env.MAX_TEXT_CHARS) || 200000;
const JOB_TTL_MS = 15 * 60 * 1000;
// A finished analysis stays readable for this long so a repeated poll, a slow
// network or a back/forward can never turn a success into a 404.
const READY_TTL_MS = 10 * 60 * 1000;

app.use(express.json({ limit: '24mb' }));
app.use(
  express.static(path.join(__dirname, 'public'), {
    index: false,
    extensions: ['html'],
    etag: true,
    maxAge: 0,
    setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache'),
  })
);

/* ------------------------- extraction jobs (progress only) ------------------------- */

const jobs = new Map();

function newJob() {
  const job = {
    id: crypto.randomBytes(10).toString('hex'),
    createdAt: Date.now(),
    phase: 'processing',
    progress: 2,
    message: '',
    error: null,
    book: null,
    readyAt: null,
  };
  jobs.set(job.id, job);
  return job;
}

setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (job.phase === 'ready') {
      if (job.readyAt && now - job.readyAt > READY_TTL_MS) jobs.delete(id);
    } else if (now - job.createdAt > JOB_TTL_MS) {
      jobs.delete(id);
    }
  }
}, 60 * 1000).unref();

function msg(lang, ar, en) {
  return lang === 'en' ? en : ar;
}

function bad(res, status, message) {
  return res.status(status).json({ error: message });
}

/* --------------------------------- payload helpers --------------------------------- */

function pagesFromPayload(payload) {
  const pages = Array.isArray(payload && payload.pages) ? payload.pages : [];
  const clean = [];
  for (const p of pages) {
    const n = Number(p && p.n);
    const text = typeof (p && p.text) === 'string' ? p.text : '';
    if (!Number.isFinite(n) || n < 1) continue;
    clean.push({ n, text });
  }
  return clean.sort((a, b) => a.n - b.n);
}

function lessonPagesFromPayload(payload, pages) {
  const lesson = payload && payload.lesson ? payload.lesson : {};
  let start = Number(lesson.startPage) || (pages.length ? pages[0].n : 1);
  let end = Number(lesson.endPage) || (pages.length ? pages[pages.length - 1].n : start);
  if (start > end) [start, end] = [end, start];
  return { start, end };
}

function lessonText(pages, start, end, lang, unit = 'page') {
  const parts = [];
  for (const page of pages) {
    if (page.n < start || page.n > end) continue;
    if (!page.text || !page.text.trim()) continue;
    const label = `=== ${page.label || units.cite(unit, page.n, lang)} ===`;
    parts.push(`${label}\n${page.text}`);
  }
  return parts.join('\n\n');
}

function metaFromPayload(payload) {
  const lang = payload && payload.lang === 'en' ? 'en' : 'ar';
  const grade = prompts.gradeInfo(payload && payload.grade, lang);
  return {
    lang,
    grade: grade.id,
    gradeLabel: grade.label,
    bookTitle: (payload && payload.bookTitle ? String(payload.bookTitle) : '').slice(0, 200),
    lessonTitle: (payload && payload.lessonTitle ? String(payload.lessonTitle) : '').slice(0, 200),
    subject: (payload && payload.subject ? String(payload.subject) : '').slice(0, 120),
    unit: ['page', 'slide', 'section'].includes(payload && payload.unit) ? payload.unit : 'page',
  };
}

/* ------------------------------------ routes ------------------------------------ */

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    mode: 'stateless',
    uptime: Math.round(process.uptime()),
    engine: engineInfo(),
    memoryMb: Math.round(process.memoryUsage().rss / 1048576),
  });
});

app.get('/api/meta', (req, res) => {
  res.json({
    grades: prompts.GRADES,
    limits: {
      maxUploadMb: MAX_UPLOAD_MB,
      maxPages: MAX_PAGES,
      maxOcrPages: MAX_OCR_PAGES,
      maxTextChars: MAX_TEXT_CHARS,
    },
    inputTypes: ['text', 'docx', 'pptx', 'pdf'],
    engine: engineInfo(),
  });
});

const UPLOAD_EXT = new Set(['pdf', 'docx', 'pptx']);

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(require('os').tmpdir(), 'hakim-uploads');
      require('fs').mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = (path.extname(file.originalname || '') || '.bin').toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = (path.extname(file.originalname || '') || '').toLowerCase().replace('.', '');
    const ok = UPLOAD_EXT.has(ext);
    cb(ok ? null : new Error('UNSUPPORTED_FILE'), ok);
  },
});

const SOURCE_LABEL = {
  pdf: { ar: 'ملف PDF', en: 'PDF' },
  docx: { ar: 'ملف Word', en: 'Word' },
  pptx: { ar: 'ملف PowerPoint', en: 'PowerPoint' },
  text: { ar: 'نص ملصق', en: 'Pasted text' },
  web: { ar: 'صفحة ويب', en: 'Web page' },
  youtube: { ar: 'فيديو يوتيوب', en: 'YouTube video' },
};

function sourceLabel(sourceType, lang) {
  const l = SOURCE_LABEL[sourceType] || SOURCE_LABEL.pdf;
  return lang === 'en' ? l.en : l.ar;
}

// Build the index and the book object from segments. Shared by every input
// path: pasted text, Word, PowerPoint and PDF all land here, so the rest of the
// app (lesson, explain, ask, quiz) never learns where the text came from.
async function buildBook(job, opts) {
  const { unit, sourceType, title, subject, grade, lang } = opts;
  const warnings = [...(opts.warnings || [])];
  // Every segment carries the label a citation should use: a page, a slide, a
  // section, or a video timestamp.
  const segments = (opts.segments || []).map((s, i) => ({
    ...s,
    n: s.n || i + 1,
    label: s.label || units.cite(unit, s.n || i + 1, lang),
  }));
  const count = segments.length;
  const setProgress = (progress, message) => {
    job.progress = progress;
    job.message = message;
  };

  setProgress(74, msg(lang, 'تحليل الفهرس والفصول…', 'Detecting chapters and lessons…'));

  let index = null;
  let indexEngine = null;
  const singleUnit = count <= 2;
  if (!singleUnit) {
    const pageMap = buildPageMap(segments, lang, unit);
    if (pageMap.length > 20) {
      try {
        const p = prompts.indexPrompt({
          pageMap,
          pageCount: count,
          lang,
          gradeLabel: prompts.gradeInfo(grade, lang).label,
          subject,
          unit,
        });
        const result = await generate('index', p);
        indexEngine = result.engine;
        index = normalizeAiIndex(parseJson(result.text), {
          pageCount: count,
          lang,
          unit,
          fallbackTitle: title,
          subject,
        });
      } catch (aiErr) {
        console.error('index ai failed:', aiErr.message);
      }
    }
  }

  if (!index) {
    if (singleUnit) {
      // A short pasted note is its own single lesson: no need to guess a
      // structure, and it is ready immediately.
      const chapterTitle = msg(lang, 'المحتوى', 'Content');
      const lessonTitle = title || msg(lang, 'النص كامل', 'The whole text');
      index = {
        title: title || '',
        subject: subject || '',
        estimated: false,
        chapters: [{ id: 'c1', title: chapterTitle, lessons: [{ id: 'l1', title: lessonTitle, startPage: 1, endPage: Math.max(1, count) }] }],
        lessons: [{ id: 'l1', title: lessonTitle, chapterTitle, startPage: 1, endPage: Math.max(1, count) }],
      };
    } else {
      index = heuristicIndex(segments, count, lang, unit);
      index.estimated = true;
    }
  }

  if (index.estimated) {
    warnings.push({
      type: 'structure-estimated',
      text: msg(
        lang,
        'تعذر استخراج عناوين الفصول من المحتوى، لذلك قُسّم إلى دروس متساوية. يمكنك اختيار أي درس والعمل عليه.',
        'Chapter headings could not be read from the content, so it was split into equal lessons. You can still pick any lesson.'
      ),
    });
  }

  job.book = {
    title: index.title || title || msg(lang, 'محتوى بدون عنوان', 'Untitled content'),
    subject: index.subject || subject,
    grade,
    gradeLabel: prompts.gradeInfo(grade, lang).label,
    lang,
    unit,
    sourceType,
    sourceLabel: sourceLabel(sourceType, lang),
    sourceUrl: opts.sourceUrl || '',
    sourceTitle: opts.sourceTitle || '',
    sourceVia: opts.sourceVia || '',
    pageCount: count,
    count,
    pdfPages: opts.pdfPages || null,
    pages: segments.map((p) => ({ n: p.n, text: p.text, title: p.title || '', label: p.label, ts: p.ts })),
    chapters: index.chapters,
    lessons: index.lessons,
    warnings,
    ocrPageCount: opts.ocrPageCount || 0,
    indexEngine,
  };
  job.phase = 'ready';
  job.progress = 100;
  job.message = msg(lang, 'تم التحليل بنجاح.', 'Analysis complete.');
  console.log(
    `book ready: ${sourceType} ${count} ${unit}, ${job.book.lessons.length} lessons, engine=${indexEngine || 'heuristic'}`
  );
}

function formFields(body) {
  const lang = body && body.lang === 'en' ? 'en' : 'ar';
  return {
    lang,
    subject: String((body && body.subject) || '').slice(0, 120).trim(),
    title: String((body && body.title) || '').slice(0, 200).trim(),
    grade: prompts.gradeInfo(body && body.grade, lang).id,
  };
}

// Start an extraction from a file (PDF, Word, PowerPoint). Returns a job id; the
// browser polls progress and then takes the whole book payload away with it.
app.post('/api/extract', (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return bad(res, 413, `حجم الملف أكبر من ${MAX_UPLOAD_MB} ميجابايت.`);
      if (err.message === 'UNSUPPORTED_FILE') return bad(res, 415, 'نقبل PDF أو Word (.docx) أو PowerPoint (.pptx).');
      return bad(res, 400, 'تعذر استلام الملف.');
    }
    if (!req.file) return bad(res, 400, 'لم يتم اختيار ملف.');

    const { lang, subject, title, grade } = formFields(req.body);
    const ext = (path.extname(req.file.originalname || '') || '').toLowerCase().replace('.', '');
    const originalName = (req.file.originalname || '')
      .replace(/\.(pdf|docx|pptx)$/i, '')
      .slice(0, 160);
    const filePath = req.file.path;

    const job = newJob();
    job.message = msg(lang, 'جارٍ تجهيز الملف…', 'Preparing the file…');
    res.json({ jobId: job.id });

    const setProgress = (progress, message) => {
      job.progress = progress;
      job.message = message;
    };

    try {
      let segments;
      let unit;
      let warnings = [];
      const extra = {};

      if (ext === 'pdf') {
        const extracted = await extractBook(filePath, {
          maxPages: MAX_PAGES,
          maxOcrPages: MAX_OCR_PAGES,
          lang,
          onProgress: (p) => setProgress(p.progress, p.message),
        });
        segments = extracted.pages.map((p) => ({ n: p.n, text: p.text }));
        unit = 'page';
        warnings = extracted.warnings;
        extra.pdfPages = extracted.pdfPages;
        extra.ocrPageCount = extracted.ocrDone.length;
      } else {
        setProgress(20, msg(lang, 'قراءة محتوى الملف…', 'Reading the file…'));
        const office = await extractOffice(filePath, ext, { fallbackTitle: title || originalName });
        segments = office.segments;
        unit = office.unit;
        setProgress(70, msg(lang, 'تم استخراج النص.', 'Text extracted.'));
      }
      await fs.unlink(filePath).catch(() => {});

      if (!segments.length) throw new Error(msg(lang, 'لم نجد نصًا في هذا الملف.', 'No text was found in this file.'));

      await buildBook(job, {
        segments,
        unit,
        sourceType: ext,
        title: title || originalName,
        subject,
        grade,
        lang,
        warnings,
        ...extra,
      });
    } catch (e) {
      console.error('pipeline failed:', e.message);
      await fs.unlink(filePath).catch(() => {});
      job.phase = 'error';
      job.error = e.message || msg(lang, 'خطأ غير معروف', 'Unknown error');
      job.message = msg(lang, 'تعذر تحليل الملف.', 'Could not analyse the file.');
    }
  });
});

const WEB_ERRORS = {
  BAD_URL: {
    ar: 'الرابط غير صالح. اكتب عنوان صفحة كاملًا يبدأ بـ http أو https.',
    en: 'That link is not valid. Enter a full page address starting with http or https.',
  },
  PRIVATE_HOST: {
    ar: 'هذا الرابط يشير إلى شبكة داخلية أو عنوان غير عام، ولا يمكن فتحه.',
    en: 'That address points to a private network or a non-public host, so it cannot be opened.',
  },
  DNS_FAILED: { ar: 'تعذر العثور على هذا الموقع. تحقق من الرابط.', en: 'That site could not be found. Check the link.' },
  TIMEOUT: { ar: 'الموقع تأخر في الرد. حاول مرة أخرى بعد قليل.', en: 'The site took too long to answer. Try again shortly.' },
  FETCH_FAILED: { ar: 'تعذر فتح الصفحة. تأكد أن الرابط يعمل في المتصفح.', en: 'The page could not be opened. Check that the link works in a browser.' },
  LOGIN_REQUIRED: {
    ar: 'هذه الصفحة تحتاج تسجيل دخول، لذلك لا يمكن قراءتها. استخدم صفحة متاحة للعامة، أو انسخ النص والصقه في تاب «لصق نص».',
    en: 'This page needs a sign-in, so it cannot be read. Use a public page, or copy the text and paste it in the "Paste text" tab.',
  },
  NOT_FOUND: { ar: 'الصفحة غير موجودة (404). تحقق من الرابط.', en: 'The page was not found (404). Check the link.' },
  NO_TEXT: {
    ar: 'لم أجد نصًا مقروءًا في هذه الصفحة. قد يكون المحتوى يُبنى بجافاسكربت. انسخ النص والصقه في تاب «لصق نص».',
    en: 'No readable text was found on this page. It may be built by JavaScript. Copy the text and paste it in the "Paste text" tab.',
  },
  TOO_MANY_REDIRECTS: { ar: 'الرابط يعيد التوجيه كثيرًا. جرّب الرابط النهائي للصفحة.', en: 'The link redirects too many times. Try the final page address.' },
};

function webError(code, lang) {
  const known = WEB_ERRORS[code];
  if (known) return lang === 'en' ? known.en : known.ar;
  if (/^HTTP_/.test(code)) {
    const status = code.slice(5);
    return msg(lang, `الموقع رفض الطلب (${status}). جرّب صفحة أخرى.`, `The site refused the request (${status}). Try another page.`);
  }
  return msg(lang, 'تعذر جلب هذه الصفحة.', 'This page could not be fetched.');
}

function originalFromUrl(u) {
  try {
    const parsed = new URL(u);
    return `${parsed.hostname}${parsed.pathname}`.slice(0, 160);
  } catch (e) {
    return '';
  }
}

// Ingest a public web page. The server fetches it (never the browser) and the
// fetch layer refuses private addresses on every hop.
app.post('/api/extract-url', (req, res) => {
  const { lang, subject, title, grade } = formFields(req.body);
  const url = String((req.body && req.body.url) || '').trim().slice(0, 2000);
  if (!url) return bad(res, 400, msg(lang, 'الصق رابط الصفحة أولًا.', 'Paste the page link first.'));

  const job = newJob();
  job.message = msg(lang, 'جارٍ فتح الصفحة…', 'Opening the page…');
  res.json({ jobId: job.id });

  setImmediate(async () => {
    try {
      job.progress = 25;
      const page = await fetchPage(url);
      if (page.kind === 'pdf') {
        // The link served a PDF: use the PDF path on the bytes we already have.
        const dir = path.join(require('os').tmpdir(), 'hakim-uploads');
        await fs.mkdir(dir, { recursive: true });
        const tmp = path.join(dir, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.pdf`);
        await fs.writeFile(tmp, page.buffer);
        try {
          const extracted = await extractBook(tmp, {
            maxPages: MAX_PAGES,
            maxOcrPages: MAX_OCR_PAGES,
            lang,
            onProgress: (p) => {
              job.progress = p.progress;
              job.message = p.message;
            },
          });
          await buildBook(job, {
            segments: extracted.pages.map((p) => ({ n: p.n, text: p.text })),
            unit: 'page',
            sourceType: 'web',
            sourceUrl: page.finalUrl,
            title: title || originalFromUrl(page.finalUrl),
            subject,
            grade,
            lang,
            warnings: extracted.warnings,
            pdfPages: extracted.pdfPages,
            ocrPageCount: extracted.ocrDone.length,
          });
        } finally {
          await fs.unlink(tmp).catch(() => {});
        }
        return;
      }

      job.progress = 55;
      job.message = msg(lang, 'استخراج نص المقال…', 'Extracting the article text…');
      const sections = textSections(page.text, title || page.title);
      const segments = toSegments(sections).slice(0, MAX_PAGES);
      if (!segments.length) throw new Error('NO_TEXT');
      await buildBook(job, {
        segments,
        unit: 'section',
        sourceType: 'web',
        sourceUrl: page.finalUrl,
        title: title || page.title || originalFromUrl(page.finalUrl),
        sourceTitle: page.title,
        subject,
        grade,
        lang,
        warnings: [],
      });
    } catch (e) {
      console.error('url pipeline failed:', e.message);
      job.phase = 'error';
      job.error = webError(e.message, lang);
      job.message = msg(lang, 'تعذر جلب الصفحة.', 'The page could not be fetched.');
    }
  });
});

const YT_ERRORS = {
  BAD_URL: {
    ar: 'هذا ليس رابط يوتيوب صالحًا. الصق رابط فيديو (watch أو youtu.be أو shorts).',
    en: 'That is not a valid YouTube link. Paste a video link (watch, youtu.be or shorts).',
  },
  NO_CAPTIONS: {
    ar: 'هذا الفيديو لا يحتوي على ترجمة يمكن قراءتها، لذلك لا أستطيع بناء كتاب منه. الخيارات: فيديو آخر بترجمة عربية أو إنجليزية، أو انسخ النص من «إظهار النص» في يوتيوب والصقه في تاب «لصق نص»، أو ارفع مذكرة الدرس كملف Word أو PDF.',
    en: 'This video has no readable captions, so no book can be built from it. Options: another video with Arabic or English captions, copy the transcript from YouTube and paste it in the "Paste text" tab, or upload the lesson notes as Word or PDF.',
  },
  PRIVATE: {
    ar: 'هذا الفيديو خاص أو مقيّد، ولا يمكن قراءته.',
    en: 'This video is private or restricted and cannot be read.',
  },
  NOT_FOUND: { ar: 'لم أجد هذا الفيديو. تحقق من الرابط.', en: 'That video was not found. Check the link.' },
  BLOCKED: {
    ar: 'تعذر جلب ترجمة الفيديو الآن: يوتيوب يرفض هذا الخادم، ومصادر الترجمة البديلة لم تستجب في هذه اللحظة. هذا ليس عيبًا في الفيديو. جرّب مرة أخرى بعد دقيقة، أو انسخ النص من «إظهار النص» في يوتيوب والصقه في تاب «لصق نص».',
    en: 'YouTube refused to serve captions for this video to the server right now (its own bot check). This is not a fault in the video. Options: try again shortly, copy the transcript from YouTube and paste it in the "Paste text" tab, or upload the lesson notes as Word or PDF.',
  },
  CAPTIONS_FAILED: {
    ar: 'تعذر تنزيل الترجمة من يوتيوب الآن. حاول بعد قليل.',
    en: 'The captions could not be downloaded from YouTube right now. Try again shortly.',
  },
  NETWORK: { ar: 'تعذر الوصول إلى يوتيوب الآن. حاول بعد قليل.', en: 'YouTube could not be reached right now. Try again shortly.' },
};

// Ingest a YouTube video through its caption track: no audio download, no
// transcription, and every citation is a timestamp.
app.post('/api/extract-youtube', (req, res) => {
  const { lang, subject, title, grade } = formFields(req.body);
  const url = String((req.body && req.body.url) || '').trim().slice(0, 2000);
  if (!url) return bad(res, 400, msg(lang, 'الصق رابط فيديو يوتيوب أولًا.', 'Paste the YouTube link first.'));

  const job = newJob();
  job.message = msg(lang, 'جارٍ قراءة ترجمة الفيديو…', 'Reading the video captions…');
  res.json({ jobId: job.id });

  setImmediate(async () => {
    try {
      job.progress = 30;
      const video = await readVideo(url);
      job.progress = 60;
      job.message = msg(lang, 'بناء فهرس الفيديو…', 'Building the video index…');
      const warnings = [];
      if (video.auto) {
        warnings.push({
          type: 'auto-captions',
          text: msg(
            lang,
            'الترجمة المستخدمة تلقائية من يوتيوب، وقد تحتوي أخطاء في الكلمات. النص هو ما يقوله الفيديو تقريبًا.',
            'These captions are auto-generated by YouTube and may contain word errors. The text approximates what the video says.'
          ),
        });
      }
      await buildBook(job, {
        segments: video.segments,
        unit: 'time',
        sourceType: 'youtube',
        sourceUrl: `https://www.youtube.com/watch?v=${video.id}`,
        title: title || video.title,
        sourceTitle: video.title,
        sourceVia: video.via || 'youtube',
        subject,
        grade,
        lang,
        warnings,
      });
    } catch (e) {
      console.error('youtube pipeline failed:', e.code || e.message, (e.tried || []).join(','));
      const code = e.code || 'NETWORK';
      job.phase = 'error';
      const known = YT_ERRORS[code];
      job.error = known ? (lang === 'en' ? known.en : known.ar) : msg(lang, 'تعذر تجهيز الفيديو.', 'The video could not be prepared.');
      job.message = msg(lang, 'تعذر تجهيز الفيديو.', 'The video could not be prepared.');
    }
  });
});

// Start an analysis from pasted text. No file, no OCR: this is the fast path.
app.post('/api/extract-text', (req, res) => {
  const { lang, subject, title, grade } = formFields(req.body);
  const text = String((req.body && req.body.text) || '');
  const letters = text.replace(/[^\p{L}\p{N}]/gu, '').length;
  if (letters < 80) {
    return bad(res, 422, msg(lang, 'النص قصير جدًا. الصق فقرة أو أكثر من الدرس.', 'That text is too short. Paste a paragraph or more of the lesson.'));
  }
  if (text.length > MAX_TEXT_CHARS) {
    return bad(res, 413, msg(lang, `النص أطول من الحد (${MAX_TEXT_CHARS} حرف).`, `The text is longer than the limit (${MAX_TEXT_CHARS} characters).`));
  }

  const job = newJob();
  job.message = msg(lang, 'جارٍ تجهيز النص…', 'Preparing the text…');
  res.json({ jobId: job.id });

  setImmediate(async () => {
    try {
      const sections = textSections(text, title || subject);
      const segments = toSegments(sections).slice(0, MAX_PAGES);
      if (!segments.length) throw new Error(msg(lang, 'لم نجد نصًا صالحًا في ما لصقته.', 'No usable text was found in what you pasted.'));
      await buildBook(job, {
        segments,
        unit: 'section',
        sourceType: 'text',
        title: title || subject,
        subject,
        grade,
        lang,
        warnings: [],
      });
    } catch (e) {
      console.error('text pipeline failed:', e.message);
      job.phase = 'error';
      job.error = e.message || msg(lang, 'خطأ غير معروف', 'Unknown error');
      job.message = msg(lang, 'تعذر تجهيز النص.', 'Could not prepare the text.');
    }
  });
});

// Which caption routes reach YouTube from this host. Read-only, for diagnosis.
app.get('/api/youtube-probe', async (req, res) => {
  try {
    res.json(await probeVideo(String(req.query.url || '')));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'انتهت صلاحية التحليل، أضف المحتوى مرة أخرى.', code: 'JOB_GONE' });
    return;
  }
  if (job.phase === 'ready') {
    // Idempotent: the book is handed out as often as the browser asks. Expiry
    // happens later on the sweeper's clock, never on a read.
    if (!job.readyAt) job.readyAt = Date.now();
    return res.json({ phase: 'ready', progress: 100, message: job.message, book: job.book });
  }
  res.json({ phase: job.phase, progress: job.progress, message: job.message, error: job.error });
});

/* --------------------------------- AI endpoints --------------------------------- */

app.post('/api/explain', async (req, res) => {
  const pages = pagesFromPayload(req.body);
  const meta = metaFromPayload(req.body);
  const { start, end } = lessonPagesFromPayload(req.body, pages);
  const text = lessonText(pages, start, end, meta.lang, meta.unit);
  if (!text.trim()) return bad(res, 422, msg(meta.lang, 'لا يوجد نص كافٍ في صفحات هذا الدرس.', 'This lesson has too little text.'));

  const simpler = Boolean(req.body && req.body.simpler);
  const kind = simpler ? 'explain-simpler' : 'explain';
  const key = lessonStore.lessonKey({
    text,
    grade: meta.grade,
    subject: meta.subject,
    lang: meta.lang,
    unit: meta.unit,
    kind,
  });
  const regenerate = Boolean(req.body && req.body.regenerate);
  if (!regenerate) {
    const stored = await lessonStore.get(key);
    if (stored) return res.json({ markdown: stored.value, engine: stored.engine, cached: true });
  }

  try {
    const p = prompts.explainPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
      subject: meta.subject,
      unit: meta.unit,
      simpler,
    });
    const parts = prompts.splitLessonPart(p.user, meta.lang);
    const result = await generateWithCache('explain', p, parts && { key, system: p.system, text: parts.text, head: parts.head });
    lessonStore.set(key, { kind, value: result.text, engine: result.engine });
    res.json({ markdown: result.text, engine: result.engine, cached: false });
  } catch (e) {
    console.error('explain failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر توليد الشرح: ${e.message}`, `Could not generate the explanation: ${e.message}`));
  }
});

app.post('/api/summary', async (req, res) => {
  const pages = pagesFromPayload(req.body);
  const meta = metaFromPayload(req.body);
  const { start, end } = lessonPagesFromPayload(req.body, pages);
  const text = lessonText(pages, start, end, meta.lang, meta.unit);
  if (!text.trim()) return bad(res, 422, msg(meta.lang, 'لا يوجد نص كافٍ في صفحات هذا الدرس.', 'This lesson has too little text.'));

  try {
    const p = prompts.summaryPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
      unit: meta.unit,
    });
    const result = await generate('summary', p);
    res.json({ markdown: result.text, engine: result.engine });
  } catch (e) {
    console.error('summary failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر توليد الملخص: ${e.message}`, `Could not generate the summary: ${e.message}`));
  }
});

app.post('/api/ask', async (req, res) => {
  const pages = pagesFromPayload(req.body);
  const meta = metaFromPayload(req.body);
  const question = String((req.body && req.body.question) || '').trim().slice(0, 800);
  if (question.length < 2) return bad(res, 400, msg(meta.lang, 'اكتب سؤالك أولًا.', 'Type your question first.'));
  if (!pages.length) return bad(res, 422, msg(meta.lang, 'لا يوجد نص في الكتاب.', 'The book has no text.'));

  const { start, end } = lessonPagesFromPayload(req.body, pages);
  const lessonPages = [];
  for (let p = start; p <= end; p++) lessonPages.push(p);

  // Stay inside the lesson the student chose. In a 76-section web book a
  // whole-book search drifts into other chapters and the answer stops matching
  // what is on screen.
  const lessonSet = new Set(lessonPages);
  const lessonSegments = pages.filter((p) => lessonSet.has(p.n) && p.text);
  const index = new BookIndex(lessonSegments);
  const hits = index.search(question, { k: 5 });

  const byPage = new Map(pages.map((p) => [p.n, p]));
  const contextPages = [];
  const seen = new Set();
  const addPage = (n) => {
    if (seen.has(n) || !lessonSet.has(n)) return;
    const page = byPage.get(n);
    if (!page || !page.text) return;
    seen.add(n);
    contextPages.push({ n, text: page.text.slice(0, 2200), label: page.label });
  };
  hits.forEach((h) => addPage(h.page));
  // Always give the model the opening of the lesson, so a short lesson is
  // answered from its own text even when no keyword matches.
  lessonSegments.slice(0, 4).forEach((p) => addPage(p.n));
  contextPages.sort((a, b) => a.n - b.n);
  const selected = contextPages.slice(0, 6);

  if (!selected.length) {
    return res.json({
      answer: msg(
        meta.lang,
        'هذا الدرس لا يحتوي على نص كافٍ للإجابة. جرّب درسًا آخر أو أعد رفع الكتاب.',
        'This lesson does not have enough text to answer. Try another lesson or add the book again.'
      ),
      sources: [],
      engine: null,
    });
  }

  try {
    const p = prompts.askPrompt({
      question,
      contextPages: selected,
      history: Array.isArray(req.body.history) ? req.body.history.slice(-6) : [],
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
      unit: meta.unit,
    });
    const result = await generate('ask', p);
    res.json({
      answer: result.text,
      sources: [...new Set(selected.map((c) => c.n))].sort((a, b) => a - b),
      engine: result.engine,
    });
  } catch (e) {
    console.error('ask failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر الإجابة: ${e.message}`, `Could not answer: ${e.message}`));
  }
});

app.post('/api/quiz', async (req, res) => {
  const pages = pagesFromPayload(req.body);
  const meta = metaFromPayload(req.body);
  const { start, end } = lessonPagesFromPayload(req.body, pages);
  const text = lessonText(pages, start, end, meta.lang, meta.unit);
  if (text.trim().length < 200) {
    return bad(res, 422, msg(meta.lang, 'نص هذا الدرس قصير جدًا لبناء اختبار منه.', 'This lesson has too little text to build a quiz.'));
  }

  const key = lessonStore.lessonKey({
    text,
    grade: meta.grade,
    subject: meta.subject,
    lang: meta.lang,
    unit: meta.unit,
    kind: 'quiz',
  });
  const regenerate = Boolean(req.body && req.body.regenerate);
  if (!regenerate) {
    const stored = await lessonStore.get(key);
    if (stored) return res.json({ items: stored.value, engine: stored.engine, cached: true });
  }

  try {
    const p = prompts.quizPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
      unit: meta.unit,
    });
    const parts = prompts.splitLessonPart(p.user, meta.lang);
    const result = await generateWithCache('quiz', p, parts && { key, system: p.system, text: parts.text, head: parts.head });
    const parsed = parseJson(result.text);
    const items = buildQuizItems(parsed, end, meta.unit, pages);
    if (items.length < 3) throw new Error(msg(meta.lang, 'الأسئلة المولّدة غير كافية', 'Not enough questions were generated'));
    lessonStore.set(key, { kind: 'quiz', value: items, engine: result.engine });
    res.json({ items, engine: result.engine, cached: false });
  } catch (e) {
    console.error('quiz failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر إنشاء الاختبار: ${e.message}`, `Could not build the quiz: ${e.message}`));
  }
});

function unitRefToNumber(raw, unit, pages, maxPage) {
  if (raw === undefined || raw === null) return null;
  if (unit === 'time') {
    const label = String(raw).trim();
    const direct = pages.find((p) => p.label === label);
    if (direct) return direct.n;
    const seconds = units.tsToSeconds(label);
    const withTs = pages.filter((p) => typeof p.ts === 'number');
    if (seconds !== null && withTs.length) {
      let best = withTs[0];
      for (const p of withTs) if (Math.abs(p.ts - seconds) < Math.abs(best.ts - seconds)) best = p;
      return best.n;
    }
    return null;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(maxPage, Math.max(1, n)) : null;
}

function buildQuizItems(parsed, maxPage, unit = 'page', pages = []) {
  const items = [];
  const raw = (parsed && Array.isArray(parsed.questions) ? parsed.questions : []).filter(Boolean);
  for (const q of raw) {
    const type = ['mcq', 'tf', 'fill', 'short'].includes(q.type) ? q.type : null;
    if (!type || !q.question || q.answer === undefined || q.answer === null) continue;
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o)).slice(0, 5) : undefined;
    let answer = String(q.answer).trim();
    if (type === 'mcq') {
      if (!options || options.length < 2) continue;
      const match = options.find((o) => normalize(o) === normalize(answer));
      answer = match || answer;
      if (!options.includes(answer)) continue;
    }
    if (type === 'tf') {
      const n = normalize(answer);
      const isTrue = ['صح', 'صحيح', 'true', 'yes', 'نعم'].includes(n);
      const isFalse = ['خطا', 'false', 'no', 'لا', 'غلط'].includes(n);
      if (!isTrue && !isFalse) continue;
      answer = isTrue ? 'true' : 'false';
    }
    if (type === 'fill') {
      // A blank whose answer is punctuation or a single symbol is not a question.
      if (!answer || !/[\p{L}\p{N}]/u.test(answer) || answer.length > 60) continue;
    }
    items.push({
      id: `q${items.length + 1}`,
      type,
      question: String(q.question).trim(),
      options,
      answer,
      acceptable: Array.isArray(q.acceptable) ? q.acceptable.map((a) => String(a)) : [],
      explanation: String(q.explanation || '').trim(),
      page: unitRefToNumber(q.page, unit, pages, maxPage),
    });
  }
  return items;
}

// Short answers are judged by the model; multiple choice, true/false and
// fill-in are marked in the browser against the answer key it already holds.
app.post('/api/grade', async (req, res) => {
  const meta = metaFromPayload(req.body);
  const question = String((req.body && req.body.question) || '').slice(0, 1000);
  const expected = String((req.body && req.body.expected) || '').slice(0, 1000);
  const answer = String((req.body && req.body.answer) || '').slice(0, 1200);
  if (!question || !expected) return bad(res, 400, 'بيانات السؤال ناقصة.');

  try {
    const p = prompts.gradePrompt({
      question,
      expected,
      answer,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
    });
    const result = await generate('grade', p);
    const parsed = parseJson(result.text);
    const score = Math.max(0, Math.min(1, Number(parsed.score) || 0));
    res.json({
      score,
      verdict: parsed.verdict || (score >= 0.99 ? 'correct' : score > 0 ? 'partial' : 'wrong'),
      feedback: String(parsed.feedback || '').trim(),
      engine: result.engine,
    });
  } catch (e) {
    console.error('grade failed:', e.message);
    // Deterministic fallback: keyword overlap against the model answer.
    const expectedTokens = new Set(tokenize(expected));
    const givenTokens = tokenize(answer);
    const hits = givenTokens.filter((t) => expectedTokens.has(t)).length;
    const ratio = expectedTokens.size ? hits / expectedTokens.size : 0;
    const score = ratio >= 0.6 ? 0.5 : 0;
    res.json({
      score,
      verdict: score > 0 ? 'partial' : 'wrong',
      feedback: msg(
        meta.lang,
        'تم التصحيح بمطابقة الكلمات لأن خدمة التصحيح الذكي لم تستجب.',
        'Graded by keyword matching because the AI grader did not respond.'
      ),
      engine: null,
      degraded: true,
    });
  }
});

/* ------------------------------ lesson store ------------------------------ */

// What is stored right now, and how often it is being reused.
app.get('/api/lesson-store', (req, res) => res.json(lessonStore.info()));

// Purge one lesson (by key) or everything. Guarded by the same shared secret
// the n8n webhook uses. With no secret configured the route stays closed, so a
// deploy can never expose an open purge endpoint by forgetting a variable.
app.post('/api/lesson-store/purge', async (req, res) => {
  const secret = process.env.N8N_SECRET || '';
  if (!secret) {
    return bad(res, 503, msg('ar', 'التنظيف غير مضبوط على الخادم.', 'Purge is not configured on this server.'));
  }
  if (String(req.headers['x-hakim-secret'] || '') !== secret) {
    return bad(res, 403, msg('ar', 'غير مصرح.', 'Not authorized.'));
  }
  const key = req.body && req.body.key ? String(req.body.key) : '';
  const removed = key ? ((await lessonStore.purge(key)) ? 1 : 0) : await lessonStore.purgeAll();
  res.json({ removed, store: lessonStore.info() });
});

// The HTML is rendered with a build stamp so a deploy never leaves a browser
// running yesterday's JavaScript against today's API.
const BUILD_ID = (process.env.RENDER_GIT_COMMIT || process.env.BUILD_ID || String(Date.now())).slice(0, 12) || String(Date.now());
let indexHtmlCache = null;

app.use(async (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      error: 'هذا الإصدار من الصفحة قديم. أعد تحميل الصفحة للمتابعة.',
      code: 'route_not_found',
    });
  }
  try {
    if (!indexHtmlCache) {
      const raw = await fs.readFile(path.join(__dirname, 'public', 'index.html'), 'utf8');
      indexHtmlCache = raw.replace(/__BUILD__/g, BUILD_ID);
    }
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    res.setHeader('X-App-Build', BUILD_ID);
    res.type('html').send(indexHtmlCache);
  } catch (e) {
    res.status(500).send('index.html missing');
  }
});

app.listen(PORT, () => {
  console.log(`Hakim AI Study (stateless) listening on ${PORT}`);
  console.log(`model=${GEMINI_MODEL} n8n=${process.env.N8N_WEBHOOK_URL ? 'configured' : 'not configured'}`);
});
