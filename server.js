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
const { BookIndex, normalize, tokenize } = require('./lib/text');
const { buildPageMap, normalizeAiIndex, heuristicIndex } = require('./lib/structure');
const { generate, parseJson, engineInfo, GEMINI_MODEL } = require('./lib/ai');
const prompts = require('./lib/prompts');

const app = express();
const PORT = process.env.PORT || 8080;

const MAX_PAGES = Number(process.env.MAX_PAGES) || 400;
const MAX_OCR_PAGES = Number(process.env.MAX_OCR_PAGES) || 25;
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 32;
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

function lessonText(pages, start, end, lang) {
  const parts = [];
  for (const page of pages) {
    if (page.n < start || page.n > end) continue;
    if (!page.text || !page.text.trim()) continue;
    const label = lang === 'en' ? `=== page ${page.n} ===` : `=== صفحة ${page.n} ===`;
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
    },
    engine: engineInfo(),
  });
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(require('os').tmpdir(), 'hakim-uploads');
      require('fs').mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.pdf`),
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname || '');
    cb(ok ? null : new Error('PDF_ONLY'), ok);
  },
});

// Start an extraction. Returns a job id; the browser polls progress and then
// takes the whole book payload away with it.
app.post('/api/extract', (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return bad(res, 413, `حجم الملف أكبر من ${MAX_UPLOAD_MB} ميجابايت.`);
      if (err.message === 'PDF_ONLY') return bad(res, 415, 'الملف يجب أن يكون PDF.');
      return bad(res, 400, 'تعذر استلام الملف.');
    }
    if (!req.file) return bad(res, 400, 'لم يتم اختيار ملف.');

    const lang = req.body.lang === 'en' ? 'en' : 'ar';
    const subject = String(req.body.subject || '').slice(0, 120).trim();
    const grade = prompts.gradeInfo(req.body.grade, lang).id;
    const originalName = (req.file.originalname || '').replace(/\.pdf$/i, '').slice(0, 160);
    const filePath = req.file.path;

    const job = newJob();
    job.message = msg(lang, 'جارٍ تجهيز الملف…', 'Preparing the file…');
    res.json({ jobId: job.id });

    const setProgress = (progress, message) => {
      job.progress = progress;
      job.message = message;
    };

    try {
      const extracted = await extractBook(filePath, {
        maxPages: MAX_PAGES,
        maxOcrPages: MAX_OCR_PAGES,
        lang,
        onProgress: (p) => setProgress(p.progress, p.message),
      });
      await fs.unlink(filePath).catch(() => {});

      setProgress(74, msg(lang, 'تحليل الفهرس والفصول…', 'Detecting chapters and lessons…'));

      let index = null;
      let indexEngine = null;
      const pageMap = buildPageMap(extracted.pages, lang);
      if (pageMap.length > 20) {
        try {
          const p = prompts.indexPrompt({
            pageMap,
            pageCount: extracted.pageCount,
            lang,
            gradeLabel: prompts.gradeInfo(grade, lang).label,
            subject,
          });
          const result = await generate('index', p);
          indexEngine = result.engine;
          index = normalizeAiIndex(parseJson(result.text), {
            pageCount: extracted.pageCount,
            lang,
            fallbackTitle: originalName,
            subject,
          });
        } catch (aiErr) {
          console.error('index ai failed:', aiErr.message);
        }
      }
      if (!index) {
        index = heuristicIndex(extracted.pages, extracted.pageCount, lang);
        index.estimated = true;
      }

      const warnings = [...extracted.warnings];
      if (index.estimated) {
        warnings.push({
          type: 'structure-estimated',
          text: msg(
            lang,
            'تعذر استخراج عناوين الفصول من الكتاب، لذلك قُسّم إلى دروس متساوية. يمكنك اختيار أي درس والعمل عليه.',
            'Chapter headings could not be read from the book, so it was split into equal lessons. You can still pick any lesson.'
          ),
        });
      }

      job.book = {
        title: index.title || originalName || msg(lang, 'كتاب بدون عنوان', 'Untitled book'),
        subject: index.subject || subject,
        grade,
        gradeLabel: prompts.gradeInfo(grade, lang).label,
        lang,
        pageCount: extracted.pageCount,
        pdfPages: extracted.pdfPages,
        pages: extracted.pages.map((p) => ({ n: p.n, text: p.text })),
        chapters: index.chapters,
        lessons: index.lessons,
        warnings,
        ocrPageCount: extracted.ocrDone.length,
        indexEngine,
      };
      job.phase = 'ready';
      job.progress = 100;
      job.message = msg(lang, 'تم التحليل بنجاح.', 'Analysis complete.');
      console.log(`book ready: ${job.book.pageCount}p, ${job.book.lessons.length} lessons, engine=${indexEngine || 'heuristic'}`);
    } catch (e) {
      console.error('pipeline failed:', e.message);
      await fs.unlink(filePath).catch(() => {});
      job.phase = 'error';
      job.error = e.message || msg(lang, 'خطأ غير معروف', 'Unknown error');
      job.message = msg(lang, 'تعذر تحليل الملف.', 'Could not analyse the file.');
    }
  });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'انتهت صلاحية التحليل، ارفع الملف مرة أخرى.', code: 'JOB_GONE' });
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
  const text = lessonText(pages, start, end, meta.lang);
  if (!text.trim()) return bad(res, 422, msg(meta.lang, 'لا يوجد نص كافٍ في صفحات هذا الدرس.', 'This lesson has too little text.'));

  try {
    const p = prompts.explainPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
      subject: meta.subject,
      simpler: Boolean(req.body && req.body.simpler),
    });
    const result = await generate('explain', p);
    res.json({ markdown: result.text, engine: result.engine });
  } catch (e) {
    console.error('explain failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر توليد الشرح: ${e.message}`, `Could not generate the explanation: ${e.message}`));
  }
});

app.post('/api/summary', async (req, res) => {
  const pages = pagesFromPayload(req.body);
  const meta = metaFromPayload(req.body);
  const { start, end } = lessonPagesFromPayload(req.body, pages);
  const text = lessonText(pages, start, end, meta.lang);
  if (!text.trim()) return bad(res, 422, msg(meta.lang, 'لا يوجد نص كافٍ في صفحات هذا الدرس.', 'This lesson has too little text.'));

  try {
    const p = prompts.summaryPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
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

  const index = new BookIndex(pages);
  const hits = index.search(question, { k: 5, boostPages: lessonPages });
  const byPage = new Map(pages.map((p) => [p.n, p]));
  const contextPages = [];
  const seen = new Set();
  const addPage = (n) => {
    if (seen.has(n)) return;
    const page = byPage.get(n);
    if (!page || !page.text) return;
    seen.add(n);
    contextPages.push({ n, text: page.text.slice(0, 2200) });
  };
  hits.forEach((h) => addPage(h.page));
  lessonPages.slice(0, 4).forEach(addPage);
  contextPages.sort((a, b) => a.n - b.n);
  const selected = contextPages.slice(0, 6);

  if (!selected.length) {
    return res.json({
      answer: msg(
        meta.lang,
        'لم أجد في صفحات هذا الكتاب نصًا يتعلق بسؤالك. جرّب صياغة أخرى أو اختر درسًا آخر.',
        'I could not find anything in this book related to your question. Try rephrasing it or pick another lesson.'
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
  const text = lessonText(pages, start, end, meta.lang);
  if (text.trim().length < 200) {
    return bad(res, 422, msg(meta.lang, 'نص هذا الدرس قصير جدًا لبناء اختبار منه.', 'This lesson has too little text to build a quiz.'));
  }

  try {
    const p = prompts.quizPrompt({
      lessonText: text,
      lang: meta.lang,
      gradeLabel: meta.gradeLabel,
      bookTitle: meta.bookTitle,
      lessonTitle: meta.lessonTitle,
    });
    const result = await generate('quiz', p);
    const parsed = parseJson(result.text);
    const items = buildQuizItems(parsed, end);
    if (items.length < 3) throw new Error(msg(meta.lang, 'الأسئلة المولّدة غير كافية', 'Not enough questions were generated'));
    res.json({ items, engine: result.engine });
  } catch (e) {
    console.error('quiz failed:', e.message);
    bad(res, 502, msg(meta.lang, `تعذر إنشاء الاختبار: ${e.message}`, `Could not build the quiz: ${e.message}`));
  }
});

function buildQuizItems(parsed, maxPage) {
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
      page: Number.isFinite(Number(q.page)) ? Math.min(maxPage, Math.max(1, Number(q.page))) : null,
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
