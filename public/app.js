'use strict';

/* ===== i18n ===== */
const DICT = {
  ar: {
    brandTag: 'مساعدك في فهم الكتاب',
    sessionChip: 'جلسة مؤقتة',
    newBook: 'كتاب جديد',
    eyebrow: 'تعلّم أذكى مع حكيم',
    heroTitle: 'ارفع كتابك ودع حكيم يساعدك على فهمه',
    heroLede:
      'حوّل أي كتاب أو مذكرة PDF إلى فهرس دروس، شرح مبسّط، محادثة على محتوى الكتاب، واختبارات تفاعلية تُصحَّح فورًا.',
    uploadCta: 'ارفع ملف PDF',
    noSignup: 'بدون تسجيل · بدون حساب',
    f1t: 'اشرح لي',
    f1d: 'شرح مبسّط يناسب عمر الطالب، مع الإشارة إلى صفحات الكتاب.',
    f2t: 'اسأل حكيم',
    f2d: 'محادثة على محتوى الدرس، والإجابة من الكتاب نفسه بأرقام الصفحات.',
    f3t: 'اختبرني',
    f3d: 'اختيار من متعدد، صح وخطأ، أكمل، وأسئلة قصيرة مع تصحيح فوري.',
    f4t: 'ملخص الدرس',
    f4d: 'أهم الأفكار والتعريفات والقوانين في صفحة واحدة للمراجعة.',
    noticeTitle: 'ملاحظة مهمة عن الخصوصية',
    noticeBody:
      'ملفك ومحتواه يبقيان في ذاكرة الجلسة فقط، ولا يُحفظان في أي قاعدة بيانات ولا يُربطان بأي حساب. تحديث الصفحة أو نوم الخادم قد يفقد التقدم، لذا ابدأ برفع الملف مرة أخرى عند الحاجة.',
    step1: 'رفع الملف',
    step2: 'التحليل',
    step3: 'الفهرس',
    step4: 'المذاكرة',
    uploadTitle: 'ارفع كتابك',
    uploadSub: 'اختر ملف PDF من جهازك، وحدد المادة والصف ولغة الشرح.',
    dropTitle: 'اسحب الملف هنا أو اضغط للاختيار',
    dropHint: 'PDF فقط · حتى 32 ميجابايت · 400 صفحة',
    subjectLabel: 'اسم المادة',
    subjectPh: 'مثال: العلوم',
    gradeLabel: 'الصف الدراسي',
    langLabel: 'لغة الشرح',
    langAr: 'العربية',
    langEn: 'English',
    analyzeBtn: 'ابدأ التحليل',
    back: 'رجوع',
    uploadFine: 'لا يُحفظ الملف بعد المعالجة: نستخرج النص ونحتفظ به في ذاكرة الجلسة فقط.',
    procTitle: 'جارٍ تحليل الكتاب…',
    procHint: 'الكتب المصورة تحتاج وقتًا أطول لأننا نحوّل الصفحات إلى نص (OCR).',
    errTitle: 'تعذر إكمال التحليل',
    retry: 'جرّب ملفًا آخر',
    indexTitle: 'فهرس الكتاب',
    backToIndex: 'رجوع إلى الفهرس',
    aExplain: 'اشرح لي',
    aExplainD: 'شرح مبسّط يناسب عمرك',
    aAsk: 'اسأل حكيم',
    aAskD: 'محادثة على محتوى الدرس',
    aQuiz: 'اختبرني',
    aQuizD: 'أسئلة وتصحيح فوري',
    aSummary: 'ملخص الدرس',
    aSummaryD: 'أهم المعلومات والقوانين',
    showText: 'عرض نص الدرس من الكتاب',
    backToLesson: 'رجوع إلى الدرس',
    footerNote: 'نسخة MVP: لا قاعدة بيانات، لا حسابات، جلسة مؤقتة.',
  },
  en: {
    brandTag: 'Your study companion',
    sessionChip: 'Temporary session',
    newBook: 'New book',
    eyebrow: 'Study smarter with Hakim',
    heroTitle: 'Upload your book and let Hakim help you understand it',
    heroLede:
      'Turn any PDF book or handout into a lesson index, simple explanations, a chat grounded in the book, and quizzes that are marked instantly.',
    uploadCta: 'Upload a PDF',
    noSignup: 'No sign-up · No account',
    f1t: 'Explain to me',
    f1d: 'A simple explanation that fits the student age, with page references.',
    f2t: 'Ask Hakim',
    f2d: 'A chat about the lesson, answered from the book itself with page numbers.',
    f3t: 'Quiz me',
    f3d: 'Multiple choice, true/false, fill-in and short answers, marked instantly.',
    f4t: 'Lesson summary',
    f4d: 'Key ideas, definitions and formulas on one revision page.',
    noticeTitle: 'A note about privacy',
    noticeBody:
      'Your file and its content stay in session memory only. Nothing is stored in a database and nothing is linked to an account. Refreshing the page or the server going to sleep can lose the work, so upload again when needed.',
    step1: 'Upload',
    step2: 'Analysis',
    step3: 'Index',
    step4: 'Study',
    uploadTitle: 'Upload your book',
    uploadSub: 'Pick a PDF from your device, then set the subject, grade and explanation language.',
    dropTitle: 'Drop the file here or click to choose',
    dropHint: 'PDF only · up to 32 MB · 400 pages',
    subjectLabel: 'Subject',
    subjectPh: 'e.g. Science',
    gradeLabel: 'Grade',
    langLabel: 'Explanation language',
    langAr: 'العربية',
    langEn: 'English',
    analyzeBtn: 'Start analysis',
    back: 'Back',
    uploadFine: 'The file is not stored after processing: we keep the extracted text in session memory only.',
    procTitle: 'Analysing the book…',
    procHint: 'Scanned books take longer because pages are turned into text with OCR.',
    errTitle: 'Analysis could not finish',
    retry: 'Try another file',
    indexTitle: 'Book index',
    backToIndex: 'Back to the index',
    aExplain: 'Explain to me',
    aExplainD: 'Simple explanation for your age',
    aAsk: 'Ask Hakim',
    aAskD: 'Chat about this lesson',
    aQuiz: 'Quiz me',
    aQuizD: 'Questions with instant marking',
    aSummary: 'Lesson summary',
    aSummaryD: 'Key facts and rules',
    showText: 'Show the lesson text from the book',
    backToLesson: 'Back to the lesson',
    footerNote: 'MVP: no database, no accounts, temporary session.',
  },
};

const state = {
  lang: 'ar',
  contentLang: 'ar',
  meta: null,
  bookId: null,
  book: null,
  lesson: null,
  quiz: null,
  quizIndex: 0,
  chat: [],
  busy: false,
  engine: null,
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const t = (key) => (DICT[state.lang] && DICT[state.lang][key]) || key;
const L = (ar, en) => (state.lang === 'en' ? en : ar);

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ===== Minimal Markdown renderer (safe: escapes first) ===== */
function inlineMd(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/\((ص\s?\d+(?:\s?[،,]\s?\d+)*)\)/g, '<span class="cite">($1)</span>');
  s = s.replace(/\((p\.?\s?\d+(?:\s?[,\u060C]\s?\d+)*)\)/gi, '<span class="cite">($1)</span>');
  s = s.replace(/\[ص\s?(\d+)\]/g, '<span class="cite">[ص $1]</span>');
  s = s.replace(/\[p\.?\s?(\d+)\]/gi, '<span class="cite">[p. $1]</span>');
  return s;
}

function mdToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  const out = [];
  let listType = null;
  let paragraph = [];
  let inCode = false;
  let codeLines = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${inlineMd(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (/^```/.test(line.trim())) {
      if (inCode) {
        out.push(`<pre><code>${esc(codeLines.join('\n'))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        flushParagraph();
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const level = Math.min(3, heading[1].length + 1);
      out.push(`<h${level}>${inlineMd(heading[2])}</h${level}>`);
      continue;
    }
    if (/^([-*•])\s+/.test(line)) {
      flushParagraph();
      if (listType !== 'ul') {
        closeList();
        out.push('<ul>');
        listType = 'ul';
      }
      out.push(`<li>${inlineMd(line.replace(/^([-*•])\s+/, ''))}</li>`);
      continue;
    }
    const ordered = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      if (listType !== 'ol') {
        closeList();
        out.push('<ol>');
        listType = 'ol';
      }
      out.push(`<li>${inlineMd(ordered[2])}</li>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      out.push(`<blockquote>${inlineMd(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushParagraph();
      closeList();
      out.push('<hr />');
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  closeList();
  if (inCode && codeLines.length) out.push(`<pre><code>${esc(codeLines.join('\n'))}</code></pre>`);
  return out.join('\n');
}

/* ===== Views ===== */
const VIEWS = ['home', 'upload', 'processing', 'index', 'lesson', 'panel'];

function show(view) {
  for (const name of VIEWS) {
    const el = document.getElementById(`view-${name}`);
    if (el) el.hidden = name !== view;
  }
  $('#newBookBtn').hidden = !(state.book && view !== 'home' && view !== 'upload');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toast(message, ms = 4200) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    el.hidden = true;
  }, ms);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: { ...(options.body && !(options.body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) },
  });
  let payload = null;
  const text = await res.text();
  try {
    payload = text ? JSON.parse(text) : null;
  } catch (e) {
    payload = { error: text || `HTTP ${res.status}` };
  }
  if (!res.ok) {
    const err = new Error((payload && payload.error) || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

function setEngine(engine) {
  if (!engine) return;
  state.engine = engine;
  const note = $('#engineNote');
  note.textContent =
    engine === 'n8n' ? L('مسار المعالجة: n8n', 'Pipeline: n8n') : L('مسار المعالجة: مباشر', 'Pipeline: direct');
}

/* ===== i18n application ===== */
function applyLang() {
  const html = document.documentElement;
  html.lang = state.lang;
  html.dir = state.lang === 'en' ? 'ltr' : 'rtl';
  for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of $$('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  $('#langToggle').textContent = state.lang === 'en' ? 'ع' : 'EN';
  document.title =
    state.lang === 'en'
      ? 'Hakim AI Study — upload your book and let Hakim help'
      : 'Hakim AI Study — ارفع كتابك ودع حكيم يساعدك على فهمه';
  if (state.book) renderIndex();
  if (state.lesson) renderLessonHeader();
  if (state.engine) setEngine(state.engine);
}

/* ===== Upload ===== */
function initUploadForm() {
  const select = $('#gradeSelect');
  const grades = (state.meta && state.meta.grades) || [];
  select.innerHTML = grades
    .map((g) => `<option value="${esc(g.id)}">${esc(state.lang === 'en' ? g.en : g.ar)}</option>`)
    .join('');
  select.value = 'g6';

  const drop = $('#dropzone');
  const input = $('#fileInput');

  const setFile = (file) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      toast(L('الملف يجب أن يكون PDF.', 'The file must be a PDF.'));
      return;
    }
    const maxBytes = ((state.meta && state.meta.limits && state.meta.limits.maxUploadMb) || 32) * 1024 * 1024;
    if (file.size > maxBytes) {
      toast(L('حجم الملف أكبر من الحد المسموح.', 'The file is larger than the allowed limit.'));
      return;
    }
    drop._file = file;
    drop.classList.add('has-file');
    const label = () => {
      const current = input.files && input.files[0] ? input.files[0] : file;
      const size = current.size || file.size;
      const sizeText = size > 0 ? ` · ${(size / 1048576).toFixed(1)} MB` : '';
      $('#dzTitle').textContent = `${current.name}${sizeText}`;
    };
    label();
    // Some browsers report size 0 until the file handle is read, so retry a few
    // times instead of showing "0.0 MB".
    let tries = 0;
    const refresh = setInterval(() => {
      tries += 1;
      label();
      const current = input.files && input.files[0];
      if ((current && current.size > 0) || tries > 10) clearInterval(refresh);
    }, 250);
    $('#analyzeBtn').disabled = false;
  };

  input.addEventListener('change', () => setFile(input.files && input.files[0]));
  ['dragenter', 'dragover'].forEach((ev) =>
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.add('drag');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.classList.remove('drag');
    })
  );
  drop.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) setFile(file);
  });

  $$('#langChoice .seg').forEach((btn) =>
    btn.addEventListener('click', () => {
      $$('#langChoice .seg').forEach((b) => b.classList.toggle('active', b === btn));
      state.contentLang = btn.dataset.value;
    })
  );

  $('#analyzeBtn').addEventListener('click', () => startAnalysis());
}

async function startAnalysis() {
  const file = $('#dropzone')._file;
  if (!file) return;
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('subject', $('#subjectInput').value || '');
  form.append('grade', $('#gradeSelect').value || 'g6');
  form.append('lang', state.contentLang || 'ar');

  show('processing');
  $('#procSpinner').hidden = false;
  $('#procError').hidden = true;
  $('#procTitle').textContent = t('procTitle');
  $('#procStage').textContent = L('جارٍ رفع الملف…', 'Uploading the file…');
  $('#procBar').style.width = '3%';

  try {
    const res = await uploadWithProgress(form, (pct) => {
      // upload owns the first 60% of the bar, analysis the rest
      const shown = Math.max(3, Math.round(pct * 0.6));
      $('#procBar').style.width = `${shown}%`;
      $('#procStage').textContent = L(`جارٍ رفع الملف… ${pct}%`, `Uploading the file… ${pct}%`);
    });
    state.bookId = res.bookId;
    $('#procBar').style.width = '62%';
    $('#procStage').textContent = L('بدأ التحليل…', 'Analysis started…');
    pollStatus();
  } catch (err) {
    showProcessingError(err.message);
  }
}

function uploadWithProgress(form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/books');
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let payload = null;
      try {
        payload = JSON.parse(xhr.responseText || '{}');
      } catch (e) {
        payload = { error: `HTTP ${xhr.status}` };
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
      else reject(new Error(payload.error || `HTTP ${xhr.status}`));
    };
    xhr.onerror = () =>
      reject(new Error(L('تعذر إرسال الملف. تحقق من الاتصال ثم حاول مرة أخرى.', 'Could not send the file. Check your connection and try again.')));
    xhr.ontimeout = () => reject(new Error(L('انتهت مهلة الرفع.', 'The upload timed out.')));
    xhr.timeout = 10 * 60 * 1000;
    xhr.send(form);
  });
}

function showProcessingError(message) {
  $('#procSpinner').hidden = true;
  $('#procTitle').textContent = t('errTitle');
  $('#procStage').textContent = '';
  $('#procError').hidden = false;
  $('#procErrorMsg').textContent = message;
  $('#procBar').style.width = '0%';
}

let pollTimer = null;

function pollStatus() {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    try {
      const { status } = await api(`/api/books/${state.bookId}/status`);
      if (!status) return;
      if (status.phase === 'processing') {
        $('#procBar').style.width = `${Math.max(4, status.progress || 4)}%`;
        $('#procStage').textContent = status.message || '';
        return;
      }
      clearInterval(pollTimer);
      if (status.phase === 'ready') {
        $('#procBar').style.width = '100%';
        await loadBook();
      } else if (status.phase === 'error') {
        showProcessingError(status.error || L('حدث خطأ غير معروف.', 'Something went wrong.'));
      } else if (status.phase === 'gone') {
        showProcessingError(L('انتهت الجلسة على الخادم. ارفع الملف مرة أخرى.', 'The session expired on the server. Please upload again.'));
      }
    } catch (err) {
      clearInterval(pollTimer);
      showProcessingError(err.message);
    }
  }, 1500);
}

/* ===== Index ===== */
async function loadBook() {
  const book = await api(`/api/books/${state.bookId}`);
  state.book = book;
  renderIndex();
  show('index');
}

function renderIndex() {
  const book = state.book;
  if (!book) return;
  $('#bookTitle').textContent = book.title || L('كتاب بدون عنوان', 'Untitled book');
  const parts = [];
  if (book.subject) parts.push(book.subject);
  parts.push(L(`${book.pageCount} صفحة`, `${book.pageCount} pages`));
  parts.push(L(`${book.lessons.length} درسًا`, `${book.lessons.length} lessons`));
  if (book.gradeLabel) parts.push(book.gradeLabel);
  $('#bookMeta').textContent = parts.join(' · ');

  const badges = [];
  if (book.ocrPageCount) badges.push(`<span class="badge warn">${L(`${book.ocrPageCount} صفحة OCR`, `${book.ocrPageCount} OCR pages`)}</span>`);
  badges.push(`<span class="badge">${L('جاهز للمذاكرة', 'Ready to study')}</span>`);
  $('#bookBadges').innerHTML = badges.join('');

  $('#bookWarnings').innerHTML = (book.warnings || [])
    .map(
      (w) =>
        `<div class="warn-line"><span>⚠️</span><span>${esc(w.text)}</span></div>`
    )
    .join('');

  $('#chapterList').innerHTML = (book.chapters || [])
    .map((chapter, i) => {
      const lessons = chapter.lessons || [];
      const from = Math.min(...lessons.map((l) => l.startPage));
      const to = Math.max(...lessons.map((l) => l.endPage));
      return `<details class="chapter" ${i === 0 ? 'open' : ''}>
        <summary>
          <span>${esc(chapter.title)}</span>
          <span class="ch-meta">${L(`صفحات ${from}–${to}`, `pages ${from}–${to}`)}</span>
        </summary>
        ${lessons
          .map(
            (lesson) => `<button class="lesson-row" data-lesson="${esc(lesson.id)}">
              <span class="lr-title">${esc(lesson.title)}</span>
              <span class="lr-pages">${L(`ص ${lesson.startPage}–${lesson.endPage}`, `p. ${lesson.startPage}–${lesson.endPage}`)}</span>
              <span class="lr-go">${L('ابدأ ←', 'Start →')}</span>
            </button>`
          )
          .join('')}
      </details>`;
    })
    .join('');

  $$('#chapterList .lesson-row').forEach((btn) =>
    btn.addEventListener('click', () => openLesson(btn.dataset.lesson))
  );
}

/* ===== Lesson ===== */
async function openLesson(lessonId) {
  const book = state.book;
  if (!book) return;
  const lesson = book.lessons.find((l) => l.id === lessonId);
  if (!lesson) return;
  state.lesson = lesson;
  state.chat = [];
  renderLessonHeader();
  show('lesson');
  try {
    const data = await api(`/api/books/${state.bookId}/lessons/${lessonId}`);
    $('#lessonTextBody').textContent = data.text || L('لا يوجد نص في هذا الدرس.', 'No text in this lesson.');
  } catch (err) {
    $('#lessonTextBody').textContent = err.message;
  }
  try {
    const chat = await api(`/api/books/${state.bookId}/chat/${lessonId}`);
    state.chat = chat.messages || [];
  } catch (e) {
    state.chat = [];
  }
}

function renderLessonHeader() {
  const lesson = state.lesson;
  if (!lesson) return;
  $('#lessonChapter').textContent = lesson.chapterTitle || '';
  $('#lessonTitle').textContent = lesson.title;
  $('#lessonMeta').textContent = L(
    `الصفحات ${lesson.startPage}–${lesson.endPage} · ${lesson.endPage - lesson.startPage + 1} صفحات`,
    `Pages ${lesson.startPage}–${lesson.endPage} · ${lesson.endPage - lesson.startPage + 1} pages`
  );
}

/* ===== Panel ===== */
function openPanel(kicker, title) {
  $('#panelKicker').textContent = kicker;
  $('#panelTitle').textContent = title;
  $('#panelTools').innerHTML = '';
  $('#panelBody').innerHTML = '';
  show('panel');
}

function loadingBlock(text) {
  return `<div class="typing"><i></i><i></i><i></i> <span>${esc(text)}</span></div>`;
}

async function runExplain(simpler = false) {
  const lesson = state.lesson;
  openPanel(L('الشرح', 'Explanation'), lesson.title);
  $('#panelTools').innerHTML = `<button class="ghost-btn" id="simplerBtn">${L('أبسط من ذلك', 'Make it simpler')}</button>`;
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يكتب الشرح من صفحات الدرس…', 'Hakim is writing the explanation from the lesson pages…'));
  $('#simplerBtn').addEventListener('click', () => runExplain(true));
  try {
    const res = await api(`/api/books/${state.bookId}/lessons/${lesson.id}/explain`, {
      method: 'POST',
      body: JSON.stringify({ simpler }),
    });
    setEngine(res.engine);
    $('#panelBody').innerHTML = `<div class="md">${mdToHtml(res.markdown)}</div>`;
  } catch (err) {
    $('#panelBody').innerHTML = `<div class="error-box"><strong>${esc(t('errTitle'))}</strong><p>${esc(err.message)}</p></div>`;
  }
}

async function runSummary() {
  const lesson = state.lesson;
  openPanel(L('الملخص', 'Summary'), lesson.title);
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يجمع أهم المعلومات…', 'Hakim is collecting the key facts…'));
  try {
    const res = await api(`/api/books/${state.bookId}/lessons/${lesson.id}/summary`, { method: 'POST', body: '{}' });
    setEngine(res.engine);
    $('#panelBody').innerHTML = `<div class="md">${mdToHtml(res.markdown)}</div>`;
  } catch (err) {
    $('#panelBody').innerHTML = `<div class="error-box"><strong>${esc(t('errTitle'))}</strong><p>${esc(err.message)}</p></div>`;
  }
}

/* ===== Ask ===== */
function runAsk() {
  const lesson = state.lesson;
  openPanel(L('اسأل حكيم', 'Ask Hakim'), lesson.title);
  const suggestions = [
    L('ما أهم فكرة في هذا الدرس؟', 'What is the main idea of this lesson?'),
    L('أعطني مثالًا من الدرس', 'Give me an example from the lesson'),
    L('ما الفرق بين المفاهيم الأساسية هنا؟', 'What is the difference between the key concepts here?'),
  ];
  $('#panelBody').innerHTML = `
    <div class="chat">
      <div class="chat-log" id="chatLog"></div>
      <div class="suggestions" id="suggestions">${suggestions
        .map((s) => `<button class="suggestion">${esc(s)}</button>`)
        .join('')}</div>
      <form class="chat-input" id="askForm">
        <textarea id="askInput" rows="2" placeholder="${esc(L('اكتب سؤالك عن الدرس…', 'Type your question about the lesson…'))}"></textarea>
        <button class="primary-btn" type="submit">${esc(L('اسأل', 'Ask'))}</button>
      </form>
    </div>`;

  const log = $('#chatLog');
  const renderChat = () => {
    log.innerHTML = state.chat
      .map((m) =>
        m.role === 'user'
          ? `<div class="bubble user">${esc(m.content)}</div>`
          : `<div class="bubble hakim"><div class="md">${mdToHtml(m.content)}</div>${
              m.sources && m.sources.length
                ? `<div class="bubble-sources">${m.sources
                    .map((p) => `<span class="src-chip">${L('ص', 'p.')} ${esc(p)}</span>`)
                    .join('')}</div>`
                : ''
            }</div>`
      )
      .join('');
    log.scrollTop = log.scrollHeight;
  };
  renderChat();

  const ask = async (question) => {
    if (!question.trim() || state.busy) return;
    state.busy = true;
    state.chat.push({ role: 'user', content: question.trim() });
    renderChat();
    const pending = document.createElement('div');
    pending.className = 'bubble hakim';
    pending.innerHTML = loadingBlock(L('حكيم يبحث في الكتاب…', 'Hakim is searching the book…'));
    log.appendChild(pending);
    log.scrollTop = log.scrollHeight;
    try {
      const res = await api(`/api/books/${state.bookId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: question.trim(), lessonId: state.lesson.id }),
      });
      setEngine(res.engine);
      state.chat.push({ role: 'assistant', content: res.answer, sources: res.sources });
    } catch (err) {
      state.chat.push({ role: 'assistant', content: `⚠️ ${err.message}` });
    } finally {
      state.busy = false;
      renderChat();
    }
  };

  $('#askForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#askInput');
    const value = input.value;
    input.value = '';
    ask(value);
  });
  $$('#suggestions .suggestion').forEach((btn) =>
    btn.addEventListener('click', () => ask(btn.textContent))
  );
}

/* ===== Quiz ===== */
async function startQuiz() {
  const lesson = state.lesson;
  openPanel(L('اختبرني', 'Quiz me'), lesson.title);
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يكتب أسئلة من محتوى الدرس…', 'Hakim is writing questions from the lesson…'));
  try {
    const quiz = await api(`/api/books/${state.bookId}/lessons/${lesson.id}/quiz`, { method: 'POST', body: '{}' });
    setEngine(quiz.engine);
    state.quiz = quiz;
    state.quizIndex = 0;
    state.quizResults = {};
    renderQuizQuestion();
  } catch (err) {
    $('#panelBody').innerHTML = `<div class="error-box"><strong>${esc(t('errTitle'))}</strong><p>${esc(err.message)}</p>
      <button class="primary-btn" id="quizRetry">${esc(L('حاول مرة أخرى', 'Try again'))}</button></div>`;
    const retry = $('#quizRetry');
    if (retry) retry.addEventListener('click', startQuiz);
  }
}

const TYPE_LABEL = {
  mcq: { ar: 'اختيار من متعدد', en: 'Multiple choice' },
  tf: { ar: 'صح أم خطأ', en: 'True / False' },
  fill: { ar: 'أكمل الفراغ', en: 'Fill in the blank' },
  short: { ar: 'سؤال قصير', en: 'Short answer' },
};

function renderQuizQuestion() {
  const quiz = state.quiz;
  const item = quiz.items[state.quizIndex];
  const done = Object.keys(state.quizResults).length;
  const dots = quiz.items
    .map((q, i) => {
      const r = state.quizResults[q.id];
      const cls = i === state.quizIndex ? 'current' : r ? (r.verdict === 'correct' ? 'correct' : 'wrong') : '';
      return `<span class="${cls}"></span>`;
    })
    .join('');

  const label = TYPE_LABEL[item.type] ? TYPE_LABEL[item.type][state.lang] || TYPE_LABEL[item.type].ar : '';

  let input = '';
  if (item.type === 'mcq') {
    input = `<div class="options">${(item.options || [])
      .map(
        (opt, i) =>
          `<button class="option" data-opt="${esc(opt)}"><span class="opt-key">${'أبجد'[i] || i + 1}</span><span>${esc(opt)}</span></button>`
      )
      .join('')}</div>`;
  } else if (item.type === 'tf') {
    input = `<div class="options">
      <button class="option" data-opt="true"><span class="opt-key">✓</span><span>${esc(L('صح', 'True'))}</span></button>
      <button class="option" data-opt="false"><span class="opt-key">✕</span><span>${esc(L('خطأ', 'False'))}</span></button>
    </div>`;
  } else if (item.type === 'fill') {
    input = `<div class="answer-area"><textarea id="answerInput" rows="2" placeholder="${esc(L('اكتب الكلمة الناقصة', 'Type the missing word'))}"></textarea></div>`;
  } else {
    input = `<div class="answer-area"><textarea id="answerInput" rows="3" placeholder="${esc(L('اكتب إجابتك في جملة أو جملتين', 'Answer in one or two sentences'))}"></textarea></div>`;
  }

  $('#panelBody').innerHTML = `
    <div class="quiz-top">
      <div class="quiz-dots">${dots}</div>
      <span class="q-type">${esc(label)}</span>
    </div>
    <p class="q-text">${esc(item.question)}</p>
    ${input}
    <div id="feedbackArea"></div>
    <div class="quiz-actions">
      <button class="primary-btn" id="submitAnswer">${esc(L('تحقق من الإجابة', 'Check answer'))}</button>
    </div>`;

  let selected = null;
  $$('#panelBody .option').forEach((btn) =>
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      $$('#panelBody .option').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      selected = btn.dataset.opt;
    })
  );

  $('#submitAnswer').addEventListener('click', async () => {
    const answer =
      item.type === 'mcq' || item.type === 'tf' ? selected : ($('#answerInput') && $('#answerInput').value) || '';
    if (!answer || !String(answer).trim()) {
      toast(L('اختر إجابة أو اكتبها أولًا.', 'Choose or type an answer first.'));
      return;
    }
    $('#submitAnswer').disabled = true;
    $('#feedbackArea').innerHTML = loadingBlock(L('جارٍ التصحيح…', 'Marking…'));
    try {
      const res = await api(`/api/books/${state.bookId}/quiz/${quiz.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ itemId: item.id, answer }),
      });
      setEngine(res.engine);
      state.quizResults[item.id] = res;
      renderFeedback(item, res);
    } catch (err) {
      $('#feedbackArea').innerHTML = `<div class="feedback bad"><strong>${esc(L('تعذر التصحيح', 'Could not mark'))}</strong>${esc(err.message)}</div>`;
      $('#submitAnswer').disabled = false;
    }
  });
}

function renderFeedback(item, res) {
  $$('#panelBody .option').forEach((btn) => {
    btn.disabled = true;
    const val = btn.dataset.opt;
    const correctVal =
      item.type === 'tf' ? (res.correctAnswer === L('صح', 'True') ? 'true' : 'false') : res.correctAnswer;
    if (val === correctVal) btn.classList.add('correct');
    else if (btn.classList.contains('selected')) btn.classList.add('wrong');
  });

  const cls = res.verdict === 'correct' ? 'ok' : res.verdict === 'partial' ? 'partial' : 'bad';
  const headline =
    res.verdict === 'correct'
      ? L('إجابة صحيحة! 🎉', 'Correct! 🎉')
      : res.verdict === 'partial'
      ? L('إجابة جزئية 👍', 'Partly correct 👍')
      : L('إجابة غير صحيحة', 'Not quite');
  const answerLine =
    res.verdict === 'correct'
      ? ''
      : `<div><strong>${esc(L('الإجابة الصحيحة:', 'Correct answer:'))}</strong> ${esc(res.correctAnswer || '')}</div>`;

  $('#feedbackArea').innerHTML = `<div class="feedback ${cls}">
      <strong>${esc(headline)}</strong>
      ${answerLine}
      ${res.explanation ? `<div>${esc(res.explanation)}</div>` : ''}
      ${res.feedback ? `<div>${esc(res.feedback)}</div>` : ''}
      ${res.page ? `<div class="ref">${esc(L(`المرجع: صفحة ${res.page}`, `Reference: page ${res.page}`))}</div>` : ''}
    </div>`;

  const isLast = state.quizIndex >= state.quiz.items.length - 1;
  $('#submitAnswer').outerHTML = `<button class="primary-btn" id="nextQuestion">${
    isLast ? esc(L('عرض النتيجة', 'See my result')) : esc(L('السؤال التالي', 'Next question'))
  }</button>`;
  $('#nextQuestion').addEventListener('click', () => {
    if (isLast) return showQuizResult();
    state.quizIndex += 1;
    renderQuizQuestion();
  });
}

async function showQuizResult() {
  const quiz = state.quiz;
  $('#panelBody').innerHTML = loadingBlock(L('نجمع النتيجة…', 'Adding up your score…'));
  try {
    const result = await api(`/api/books/${state.bookId}/quiz/${quiz.id}/result`);
    const pct = result.score;
    const message =
      pct >= 85
        ? L('ممتاز! أتقنت الدرس.', 'Excellent! You have mastered this lesson.')
        : pct >= 60
        ? L('جيد جدًا، راجع الأسئلة التي أخطأت فيها.', 'Well done. Review the questions you missed.')
        : L('تحتاج مراجعة أخرى للدرس ثم أعد الاختبار.', 'Review the lesson again, then retake the quiz.');
    $('#panelBody').innerHTML = `
      <div class="result">
        <div class="result-ring" style="--pct:${pct}"><span>${pct}%</span></div>
        <h3>${esc(message)}</h3>
        <p class="muted">${esc(
          L(`أجبت بشكل صحيح على ${result.review.filter((r) => r.verdict === 'correct').length} من ${result.total} أسئلة`,
            `You answered ${result.review.filter((r) => r.verdict === 'correct').length} of ${result.total} correctly`)
        )}</p>
        <div class="quiz-actions" style="justify-content:center">
          <button class="primary-btn" id="retakeQuiz">${esc(L('اختبار جديد', 'New quiz'))}</button>
          <button class="ghost-btn" id="reviewBack">${esc(L('رجوع إلى الدرس', 'Back to lesson'))}</button>
        </div>
      </div>
      <div class="review">
        ${result.review
          .map((r) => {
            const cls = r.verdict === 'correct' ? 'pill-ok' : r.verdict === 'partial' ? 'pill-partial' : 'pill-bad';
            const icon = r.verdict === 'correct' ? '✓' : r.verdict === 'partial' ? '≈' : '✕';
            return `<div class="review-item">
              <div class="ri-head">
                <span>${esc(r.question)}</span>
                <span class="${cls}">${icon}</span>
              </div>
              <div class="ri-body">
                <div><strong>${esc(L('إجابتك:', 'Your answer:'))}</strong> ${esc(r.given || L('بدون إجابة', 'No answer'))}</div>
                ${r.verdict === 'correct' ? '' : `<div><strong>${esc(L('الصحيحة:', 'Correct:'))}</strong> ${esc(r.correctAnswer)}</div>`}
                ${r.explanation ? `<div>${esc(r.explanation)}</div>` : ''}
                ${r.page ? `<div class="ref">${esc(L(`صفحة ${r.page}`, `page ${r.page}`))}</div>` : ''}
              </div>
            </div>`;
          })
          .join('')}
      </div>`;
    $('#retakeQuiz').addEventListener('click', startQuiz);
    $('#reviewBack').addEventListener('click', () => show('lesson'));
  } catch (err) {
    $('#panelBody').innerHTML = `<div class="error-box"><strong>${esc(L('تعذر حساب النتيجة', 'Could not load the result'))}</strong><p>${esc(err.message)}</p></div>`;
  }
}

/* ===== Wiring ===== */
function wire() {
  $('#startUpload').addEventListener('click', () => {
    show('upload');
    initUploadForm();
  });
  $('#brandLink').addEventListener('click', (e) => {
    e.preventDefault();
    show(state.book ? 'index' : 'home');
  });
  $('#newBookBtn').addEventListener('click', () => {
    $('#dropzone')._file = null;
    $('#dropzone').classList.remove('has-file');
    $('#dzTitle').textContent = t('dropTitle');
    $('#analyzeBtn').disabled = true;
    show('upload');
    initUploadForm();
  });
  $('#langToggle').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    applyLang();
  });
  $('#backHome').addEventListener('click', () => show('home'));
  $('#retryUpload').addEventListener('click', () => {
    $('#dropzone')._file = null;
    $('#dropzone').classList.remove('has-file');
    $('#dzTitle').textContent = t('dropTitle');
    $('#analyzeBtn').disabled = true;
    show('upload');
    initUploadForm();
  });
  $('#backToIndex').addEventListener('click', () => {
    renderIndex();
    show('index');
  });
  $('#backToLesson').addEventListener('click', () => show('lesson'));
  $$('#actionGrid .action-tile').forEach((tile) =>
    tile.addEventListener('click', () => {
      const action = tile.dataset.action;
      if (action === 'explain') runExplain(false);
      else if (action === 'summary') runSummary();
      else if (action === 'ask') runAsk();
      else if (action === 'quiz') startQuiz();
    })
  );
}

async function boot() {
  wire();
  try {
    state.meta = await api('/api/meta');
    initUploadForm();
  } catch (e) {
    /* meta is optional for the home screen */
  }
  applyLang();
  try {
    const current = await api('/api/books/current');
    if (current && current.status && current.status.phase === 'ready' && current.book) {
      state.bookId = current.bookId;
      await loadBook();
      return;
    }
    if (current && current.status && current.status.phase === 'processing') {
      state.bookId = current.bookId;
      show('processing');
      pollStatus();
      return;
    }
  } catch (e) {
    /* fresh visit */
  }
  show('home');
  try {
    const health = await api('/api/health');
    if (health && health.engine) setEngine(health.engine.stats && health.engine.stats.lastEngine);
  } catch (e) {}
}

boot();
