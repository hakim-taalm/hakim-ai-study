'use strict';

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

const SESSION_TTL_MS = (Number(process.env.SESSION_TTL_MIN) || 60) * 60 * 1000;
const MAX_SESSIONS = Number(process.env.MAX_SESSIONS) || 8;
const MAX_PAGES = Number(process.env.MAX_PAGES) || 400;
const MAX_OCR_PAGES = Number(process.env.MAX_OCR_PAGES) || 40;
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB) || 32;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', extensions: ['html'] }));

/* ------------------------------ Sessions -------------------------------- */

const sessions = new Map();

function newSession() {
  return {
    id: crypto.randomBytes(12).toString('hex'),
    createdAt: Date.now(),
    lastUsed: Date.now(),
    book: null,
    status: { phase: 'idle', progress: 0, message: '', error: null },
    quizzes: new Map(),
    chats: new Map(),
    cache: new Map(),
    inflight: 0,
  };
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function evictIfNeeded() {
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (now - s.lastUsed > SESSION_TTL_MS) sessions.delete(id);
  }
  if (sessions.size <= MAX_SESSIONS) return;
  const sorted = [...sessions.values()].sort((a, b) => a.lastUsed - b.lastUsed);
  while (sessions.size > MAX_SESSIONS && sorted.length) {
    const victim = sorted.shift();
    sessions.delete(victim.id);
  }
}

function getSession(req, res, { create = true } = {}) {
  const cookies = parseCookies(req.headers.cookie);
  let sid = cookies.hakim_sid;
  let session = sid ? sessions.get(sid) : null;
  if (!session && create) {
    session = newSession();
    res.cookie('hakim_sid', session.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
    });
    sessions.set(session.id, session);
    evictIfNeeded();
  }
  if (session) session.lastUsed = Date.now();
  return session;
}

setInterval(() => {
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (now - s.lastUsed > SESSION_TTL_MS) sessions.delete(id);
  }
}, 5 * 60 * 1000).unref();

/* -------------------------------- Utils --------------------------------- */

function msg(lang, ar, en) {
  return lang === 'en' ? en : ar;
}

function bad(res, status, message) {
  return res.status(status).json({ error: message });
}

function lessonText(book, lesson) {
  const parts = [];
  for (let p = lesson.startPage; p <= lesson.endPage; p++) {
    const page = book.pages[p - 1];
    if (!page || !page.text) continue;
    const label = book.lang === 'en' ? `=== page ${p} ===` : `=== صفحة ${p} ===`;
    parts.push(`${label}\n${page.text}`);
  }
  return parts.join('\n\n');
}

function requireBook(req, res) {
  const session = getSession(req, res);
  if (!session) return { error: bad(res, 401, 'الجلسة غير متاحة. أعد تحميل الصفحة.') };
  if (!session.book) return { error: bad(res, 404, 'لا يوجد كتاب في هذه الجلسة. ارفع ملف PDF أولًا.') };
  if (session.status.phase !== 'ready') {
    return { error: bad(res, 409, 'الكتاب ما زال قيد التحليل. انتظر انتهاء المعالجة.') };
  }
  return { session, book: session.book };
}

function findLesson(book, lessonId) {
  return book.lessons.find((l) => l.id === lessonId);
}

/* ------------------------------- Routes --------------------------------- */

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    sessions: sessions.size,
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
      sessionTtlMinutes: Math.round(SESSION_TTL_MS / 60000),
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
    const ok =
      file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname || '');
    cb(ok ? null : new Error('PDF_ONLY'), ok);
  },
});

app.post('/api/books', (req, res) => {
  const session = getSession(req, res);
  if (!session) return bad(res, 401, 'تعذر إنشاء جلسة.');
  if (session.status.phase === 'processing') {
    return bad(res, 409, 'هناك ملف قيد المعالجة بالفعل. انتظر انتهاءه.');
  }

  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return bad(res, 413, `حجم الملف أكبر من ${MAX_UPLOAD_MB} ميجابايت.`);
      }
      if (err.message === 'PDF_ONLY') return bad(res, 415, 'الملف يجب أن يكون PDF.');
      return bad(res, 400, 'تعذر استلام الملف.');
    }
    if (!req.file) return bad(res, 400, 'لم يتم اختيار ملف.');

    const lang = req.body.lang === 'en' ? 'en' : 'ar';
    const subject = String(req.body.subject || '').slice(0, 120).trim();
    const grade = prompts.gradeInfo(req.body.grade, lang).id;
    const originalName = (req.file.originalname || '').replace(/\.pdf$/i, '').slice(0, 160);

    session.book = null;
    session.quizzes.clear();
    session.chats.clear();
    session.cache.clear();
    session.status = {
      phase: 'processing',
      progress: 2,
      message: msg(lang, 'جارٍ تجهيز الملف…', 'Preparing the file…'),
      error: null,
      startedAt: Date.now(),
    };

    const filePath = req.file.path;
    res.json({ bookId: session.id, status: 'processing' });

    const setProgress = (stage, progress, message) => {
      session.status = { ...session.status, phase: 'processing', progress, message };
    };

    try {
      const extracted = await extractBook(filePath, {
        maxPages: MAX_PAGES,
        maxOcrPages: MAX_OCR_PAGES,
        onProgress: (p) => setProgress(p.stage, p.progress, p.message),
      });
      await fs.unlink(filePath).catch(() => {});

      setProgress('structuring', 74, msg(lang, 'تحليل الفهرس والفصول…', 'Detecting chapters and lessons…'));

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

      setProgress('indexing', 92, msg(lang, 'تجهيز محرك البحث داخل الكتاب…', 'Building the in-book search…'));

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

      session.book = {
        title: index.title || originalName || msg(lang, 'كتاب بدون عنوان', 'Untitled book'),
        subject: index.subject || subject,
        grade,
        lang,
        pageCount: extracted.pageCount,
        pdfPages: extracted.pdfPages,
        pages: extracted.pages,
        chapters: index.chapters,
        lessons: index.lessons,
        warnings,
        ocrPages: extracted.ocrDone,
        index: new BookIndex(extracted.pages),
        indexEngine,
        createdAt: Date.now(),
      };
      session.status = {
        phase: 'ready',
        progress: 100,
        message: msg(lang, 'تم التحليل بنجاح.', 'Analysis complete.'),
        error: null,
        startedAt: session.status.startedAt,
        finishedAt: Date.now(),
      };
      console.log(
        `book ready: ${session.book.pageCount}p, ${session.book.lessons.length} lessons, engine=${indexEngine || 'heuristic'}`
      );
    } catch (e) {
      console.error('pipeline failed:', e.message);
      await fs.unlink(filePath).catch(() => {});
      session.status = {
        phase: 'error',
        progress: 0,
        message: msg(lang, 'تعذر تحليل الملف.', 'Could not analyse the file.'),
        error: e.message || msg(lang, 'خطأ غير معروف', 'Unknown error'),
      };
    }
  });
});

app.get('/api/books/current', (req, res) => {
  const session = getSession(req, res, { create: false });
  if (!session) return res.json({ status: { phase: 'idle' } });
  const book = session.book;
  res.json({
    bookId: session.id,
    status: session.status,
    book: book
      ? {
          title: book.title,
          subject: book.subject,
          pageCount: book.pageCount,
          grade: book.grade,
          lang: book.lang,
          lessons: book.lessons.length,
          chapters: book.chapters.length,
        }
      : null,
  });
});

app.get('/api/books/:id/status', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return res.json({ status: { phase: 'gone', message: 'انتهت الجلسة. ارفع الملف مرة أخرى.' } });
  res.json({ status: session.status });
});

app.get('/api/books/:id', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const b = session.book;
  res.json({
    bookId: session.id,
    title: b.title,
    subject: b.subject,
    grade: b.grade,
    gradeLabel: prompts.gradeInfo(b.grade, b.lang).label,
    lang: b.lang,
    pageCount: b.pageCount,
    chapters: b.chapters,
    lessons: b.lessons,
    warnings: b.warnings,
    ocrPageCount: b.ocrPages.length,
  });
});

app.get('/api/books/:id/lessons/:lessonId', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const lesson = findLesson(session.book, req.params.lessonId);
  if (!lesson) return bad(res, 404, 'الدرس غير موجود.');
  const text = lessonText(session.book, lesson);
  res.json({
    lesson,
    charCount: text.length,
    text: text.slice(0, 40000),
  });
});

async function runAi(session, key, args, action) {
  if (key && session.cache.has(key)) return { ...session.cache.get(key), cached: true };
  const result = await generate(action, args);
  if (key) {
    session.cache.set(key, result);
    if (session.cache.size > 40) session.cache.delete(session.cache.keys().next().value);
  }
  return result;
}

app.post('/api/books/:id/lessons/:lessonId/explain', async (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const book = session.book;
  const lesson = findLesson(book, req.params.lessonId);
  if (!lesson) return bad(res, 404, 'الدرس غير موجود.');

  const simpler = Boolean(req.body && req.body.simpler);
  const text = lessonText(book, lesson);
  if (!text.trim()) return bad(res, 422, 'لا يوجد نص كافٍ في صفحات هذا الدرس.');

  try {
    const p = prompts.explainPrompt({
      lessonText: text,
      lang: book.lang,
      gradeLabel: prompts.gradeInfo(book.grade, book.lang).label,
      bookTitle: book.title,
      lessonTitle: lesson.title,
      subject: book.subject,
      simpler,
    });
    const result = await runAi(session, `explain:${lesson.id}:${simpler ? 'simple' : 'std'}`, p, 'explain');
    res.json({ markdown: result.text, engine: result.engine, cached: Boolean(result.cached) });
  } catch (e) {
    console.error('explain failed:', e.message);
    bad(res, 502, msg(book.lang, `تعذر توليد الشرح: ${e.message}`, `Could not generate the explanation: ${e.message}`));
  }
});

app.post('/api/books/:id/lessons/:lessonId/summary', async (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const book = session.book;
  const lesson = findLesson(book, req.params.lessonId);
  if (!lesson) return bad(res, 404, 'الدرس غير موجود.');
  const text = lessonText(book, lesson);
  if (!text.trim()) return bad(res, 422, 'لا يوجد نص كافٍ في صفحات هذا الدرس.');

  try {
    const p = prompts.summaryPrompt({
      lessonText: text,
      lang: book.lang,
      gradeLabel: prompts.gradeInfo(book.grade, book.lang).label,
      bookTitle: book.title,
      lessonTitle: lesson.title,
    });
    const result = await runAi(session, `summary:${lesson.id}`, p, 'summary');
    res.json({ markdown: result.text, engine: result.engine, cached: Boolean(result.cached) });
  } catch (e) {
    console.error('summary failed:', e.message);
    bad(res, 502, msg(book.lang, `تعذر توليد الملخص: ${e.message}`, `Could not generate the summary: ${e.message}`));
  }
});

app.post('/api/books/:id/ask', async (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const book = session.book;
  const question = String((req.body && req.body.question) || '').trim().slice(0, 800);
  if (question.length < 2) return bad(res, 400, msg(book.lang, 'اكتب سؤالك أولًا.', 'Type your question first.'));

  const lesson = findLesson(book, (req.body && req.body.lessonId) || '');
  const lessonPages = lesson
    ? Array.from({ length: lesson.endPage - lesson.startPage + 1 }, (_, i) => lesson.startPage + i)
    : [];

  const hits = book.index.search(question, { k: 5, boostPages: lessonPages });
  const pages = [];
  const seen = new Set();
  const addPage = (n) => {
    if (seen.has(n)) return;
    const page = book.pages[n - 1];
    if (!page || !page.text) return;
    seen.add(n);
    pages.push({ n, text: page.text.slice(0, 2200) });
  };
  hits.forEach((h) => addPage(h.page));
  lessonPages.slice(0, 4).forEach(addPage);
  pages.sort((a, b) => a.n - b.n);
  const contextPages = pages.slice(0, 6);

  if (!contextPages.length) {
    return res.json({
      answer: msg(
        book.lang,
        'لم أجد في صفحات هذا الكتاب نصًا يتعلق بسؤالك. جرّب صياغة أخرى أو اختر درسًا آخر.',
        'I could not find anything in this book related to your question. Try rephrasing it or pick another lesson.'
      ),
      sources: [],
      engine: null,
    });
  }

  const chatKey = lesson ? lesson.id : 'book';
  const history = session.chats.get(chatKey) || [];

  try {
    const p = prompts.askPrompt({
      question,
      contextPages,
      history: history.slice(-6),
      lang: book.lang,
      gradeLabel: prompts.gradeInfo(book.grade, book.lang).label,
      bookTitle: book.title,
      lessonTitle: lesson ? lesson.title : book.title,
    });
    const result = await generate('ask', p);
    const sources = [...new Set(contextPages.map((c) => c.n))].sort((a, b) => a - b);
    const nextHistory = [...history, { role: 'user', content: question }, { role: 'assistant', content: result.text }];
    session.chats.set(chatKey, nextHistory.slice(-12));
    res.json({ answer: result.text, sources, engine: result.engine });
  } catch (e) {
    console.error('ask failed:', e.message);
    bad(res, 502, msg(book.lang, `تعذر الإجابة: ${e.message}`, `Could not answer: ${e.message}`));
  }
});

app.get('/api/books/:id/chat/:lessonId', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return res.json({ messages: [] });
  const messages = session.chats.get(req.params.lessonId) || [];
  res.json({ messages });
});

/* --------------------------------- Quiz --------------------------------- */

function sanitizeQuiz(quiz) {
  return {
    id: quiz.id,
    lessonId: quiz.lessonId,
    items: quiz.items.map((i) => ({
      id: i.id,
      type: i.type,
      question: i.question,
      options: i.options || undefined,
    })),
    total: quiz.items.length,
    answered: quiz.answers.size,
    score: quizScore(quiz),
  };
}

function quizScore(quiz) {
  if (!quiz.items.length) return 0;
  let earned = 0;
  for (const item of quiz.items) {
    const a = quiz.answers.get(item.id);
    if (a) earned += a.score;
  }
  return Math.round((earned / quiz.items.length) * 100);
}

function normalizeAnswer(text) {
  return normalize(String(text || ''));
}

function buildQuizObject(lessonId, parsed, book) {
  const items = [];
  const raw = (parsed && Array.isArray(parsed.questions) ? parsed.questions : []).filter(Boolean);
  for (const q of raw) {
    const type = ['mcq', 'tf', 'fill', 'short'].includes(q.type) ? q.type : null;
    if (!type || !q.question || q.answer === undefined || q.answer === null) continue;
    let options = Array.isArray(q.options) ? q.options.map((o) => String(o)).slice(0, 5) : undefined;
    let answer = String(q.answer).trim();
    if (type === 'mcq') {
      if (!options || options.length < 2) continue;
      const match = options.find((o) => normalizeAnswer(o) === normalizeAnswer(answer));
      answer = match || answer;
      if (!options.includes(answer)) continue;
    }
    if (type === 'tf') {
      const n = normalizeAnswer(answer);
      const isTrue = ['صح', 'صحيح', 'true', 'yes', 'نعم'].includes(n);
      const isFalse = ['خطا', 'خطا', 'false', 'no', 'لا', 'غلط'].includes(n);
      if (!isTrue && !isFalse) continue;
      answer = isTrue ? 'true' : 'false';
    }
    if (type === 'fill' && !answer) continue;
    items.push({
      id: `q${items.length + 1}`,
      type,
      question: String(q.question).trim(),
      options,
      answer,
      acceptable: Array.isArray(q.acceptable) ? q.acceptable.map((a) => String(a)) : [],
      explanation: String(q.explanation || '').trim(),
      page: Number.isFinite(Number(q.page)) ? Math.min(book.pageCount, Math.max(1, Number(q.page))) : null,
    });
  }
  return items;
}

app.post('/api/books/:id/lessons/:lessonId/quiz', async (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session || !session.book) return bad(res, 404, 'لا يوجد كتاب في هذه الجلسة.');
  const book = session.book;
  const lesson = findLesson(book, req.params.lessonId);
  if (!lesson) return bad(res, 404, 'الدرس غير موجود.');
  const text = lessonText(book, lesson);
  if (text.trim().length < 200) {
    return bad(res, 422, msg(book.lang, 'نص هذا الدرس قصير جدًا لبناء اختبار منه.', 'This lesson has too little text to build a quiz.'));
  }

  try {
    const p = prompts.quizPrompt({
      lessonText: text,
      lang: book.lang,
      gradeLabel: prompts.gradeInfo(book.grade, book.lang).label,
      bookTitle: book.title,
      lessonTitle: lesson.title,
    });
    const result = await generate('quiz', p);
    const parsed = parseJson(result.text);
    const items = buildQuizObject(lesson.id, parsed, book);
    if (items.length < 3) throw new Error('الأسئلة المولّدة غير كافية');
    const quiz = {
      id: crypto.randomBytes(8).toString('hex'),
      lessonId: lesson.id,
      items,
      answers: new Map(),
      createdAt: Date.now(),
    };
    session.quizzes.set(quiz.id, quiz);
    res.json({ ...sanitizeQuiz(quiz), engine: result.engine });
  } catch (e) {
    console.error('quiz failed:', e.message);
    bad(res, 502, msg(book.lang, `تعذر إنشاء الاختبار: ${e.message}`, `Could not build the quiz: ${e.message}`));
  }
});

app.get('/api/books/:id/quiz/:quizId', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return bad(res, 404, 'لا توجد جلسة.');
  const quiz = session.quizzes.get(req.params.quizId);
  if (!quiz) return bad(res, 404, 'الاختبار غير موجود.');
  res.json(sanitizeQuiz(quiz));
});

app.post('/api/books/:id/quiz/:quizId/answer', async (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return bad(res, 404, 'لا توجد جلسة.');
  const quiz = session.quizzes.get(req.params.quizId);
  if (!quiz) return bad(res, 404, 'الاختبار غير موجود.');
  const book = session.book;
  const itemId = String((req.body && req.body.itemId) || '');
  const item = quiz.items.find((i) => i.id === itemId);
  if (!item) return bad(res, 404, 'السؤال غير موجود.');
  const given = req.body && req.body.answer !== undefined ? req.body.answer : '';

  let score = 0;
  let verdict = 'wrong';
  let feedback = '';
  let engine = null;

  if (item.type === 'mcq' || item.type === 'tf' || item.type === 'fill') {
    const expected = item.type === 'tf' ? item.answer : normalizeAnswer(item.answer);
    const got = item.type === 'tf' ? normalizeAnswer(given) : normalizeAnswer(given);
    const expectedVariants = new Set([expected]);
    if (item.type === 'fill') {
      for (const alt of item.acceptable || []) expectedVariants.add(normalizeAnswer(alt));
    }
    if (item.type === 'tf') {
      const truthy = ['صح', 'صحيح', 'true', 'yes', 'نعم'].includes(got);
      const falsy = ['خطا', 'false', 'no', 'لا', 'غلط'].includes(got);
      const answeredTrue = truthy ? 'true' : falsy ? 'false' : null;
      if (answeredTrue && answeredTrue === expected) {
        score = 1;
        verdict = 'correct';
      }
    } else if (expectedVariants.has(got)) {
      score = 1;
      verdict = 'correct';
    }
  } else {
    try {
      const p = prompts.gradePrompt({
        question: item.question,
        expected: item.answer,
        answer: String(given).slice(0, 1200),
        lang: book ? book.lang : 'ar',
        gradeLabel: book ? prompts.gradeInfo(book.grade, book.lang).label : '',
      });
      const result = await generate('grade', p);
      engine = result.engine;
      const parsed = parseJson(result.text);
      score = Math.max(0, Math.min(1, Number(parsed.score) || 0));
      verdict = parsed.verdict || (score >= 0.99 ? 'correct' : score > 0 ? 'partial' : 'wrong');
      feedback = String(parsed.feedback || '').trim();
    } catch (e) {
      console.error('grade failed:', e.message);
      const expectedTokens = new Set(tokenize(item.answer));
      const givenTokens = tokenize(String(given));
      const hits = givenTokens.filter((t) => expectedTokens.has(t)).length;
      score = expectedTokens.size ? Math.min(1, hits / expectedTokens.size) : 0;
      score = score >= 0.6 ? 0.5 : 0;
      verdict = score > 0 ? 'partial' : 'wrong';
      feedback = msg(
        book.lang,
        'تم التصحيح بمطابقة الكلمات لأن خدمة التصحيح الذكي لم تستجب.',
        'Graded by keyword matching because the AI grader did not respond.'
      );
    }
  }

  quiz.answers.set(item.id, { given, score, verdict, feedback });

  res.json({
    itemId: item.id,
    correct: verdict === 'correct',
    verdict,
    score,
    correctAnswer: item.type === 'tf' ? (item.answer === 'true' ? msg(book.lang, 'صح', 'True') : msg(book.lang, 'خطأ', 'False')) : item.answer,
    explanation: item.explanation,
    feedback,
    page: item.page,
    progress: { answered: quiz.answers.size, total: quiz.items.length, score: quizScore(quiz) },
    engine,
  });
});

app.get('/api/books/:id/quiz/:quizId/result', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return bad(res, 404, 'لا توجد جلسة.');
  const quiz = session.quizzes.get(req.params.quizId);
  if (!quiz) return bad(res, 404, 'الاختبار غير موجود.');
  const byType = {};
  for (const item of quiz.items) {
    const a = quiz.answers.get(item.id);
    byType[item.type] = byType[item.type] || { total: 0, correct: 0 };
    byType[item.type].total += 1;
    if (a && a.verdict === 'correct') byType[item.type].correct += 1;
  }
  res.json({
    score: quizScore(quiz),
    total: quiz.items.length,
    answered: quiz.answers.size,
    byType,
    review: quiz.items.map((item) => {
      const a = quiz.answers.get(item.id) || {};
      return {
        id: item.id,
        type: item.type,
        question: item.question,
        given: a.given || '',
        verdict: a.verdict || 'unanswered',
        correctAnswer: item.type === 'tf' ? (item.answer === 'true' ? 'صح' : 'خطأ') : item.answer,
        explanation: item.explanation,
        page: item.page,
      };
    }),
  });
});

app.delete('/api/books/:id', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies.hakim_sid;
  if (sid) sessions.delete(sid);
  res.clearCookie('hakim_sid', { path: '/' });
  res.json({ ok: true });
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return bad(res, 404, 'المسار غير موجود.');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Hakim AI Study listening on ${PORT}`);
  console.log(`model=${GEMINI_MODEL} n8n=${process.env.N8N_WEBHOOK_URL ? 'configured' : 'not configured'}`);
});
