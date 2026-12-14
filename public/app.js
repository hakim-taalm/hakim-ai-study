'use strict';

/* ===== i18n ===== */
const DICT = {
  ar: {
    brandTag: 'مساعدك في فهم الكتاب',
    brandHomeAria: 'حكيم — الموقع الرسمي، يفتح في تبويب جديد',
    visitsLabel: 'عدد الزوار:',
    sessionChip: 'بياناتك في هذا التاب',
    newBook: 'كتاب جديد',
    eyebrow: 'تعلّم أذكى مع حكيم',
    heroTitle: 'الصق درسك أو ارفع كتابك ودع حكيم يساعدك على فهمه',
    heroLede:
      'حوّل نصًا ملصقًا أو ملف Word أو PowerPoint أو PDF إلى فهرس دروس، شرح مبسّط، محادثة على محتوى الكتاب، واختبارات تفاعلية تُصحَّح فورًا.',
    uploadCta: 'ابدأ الآن',
    noSignup: 'بدون تسجيل · بدون حساب',
    f1t: 'اشرح لي',
    f1d: 'شرح مبسّط يناسب عمر الطالب، مع الإشارة إلى موضع المعلومة في الكتاب.',
    f2t: 'اسأل حكيم',
    f2d: 'محادثة على محتوى الدرس، والإجابة من الكتاب نفسه مع تحديد الموضع.',
    f3t: 'اختبرني',
    f3d: 'اختيار من متعدد، صح وخطأ، أكمل، وأسئلة قصيرة مع تصحيح فوري.',
    f4t: 'ملخص الدرس',
    f4d: 'أهم الأفكار والتعريفات والقوانين في صفحة واحدة للمراجعة.',
    noticeTitle: 'ملاحظة مهمة عن الخصوصية',
    noticeBody:
      'لا نحفظ كتابك ولا أي بيانات عنه على الخادم: النص والفهرس يبقيان في ذاكرة هذه الصفحة فقط، ولا يُربطان بأي حساب ولا قاعدة بيانات. تحديث الصفحة أو إغلاقها يفقد التقدم، لذلك أضف المحتوى مرة أخرى عند الحاجة.',
    reloadNote: 'أعدت تحميل الصفحة، لذلك يحتاج المحتوى إلى إضافته مرة أخرى. لا نحتفظ بأي نسخة على الخادم.',
    step1: 'رفع الملف',
    step2: 'التحليل',
    step3: 'الفهرس',
    step4: 'المذاكرة',
    uploadTitle: 'ارفع كتابك أو الصق النص',
    uploadSub: 'الصق نص الدرس، أو ارفع ملف Word أو PowerPoint أو PDF، ثم حدد المادة والصف ولغة الشرح.',
    tabText: 'لصق نص',
    tabDocx: 'ملف Word',
    tabPptx: 'PowerPoint',
    tabPdf: 'PDF (أبطأ)',
    tabWeb: 'رابط صفحة',
    tabYoutube: 'يوتيوب',
    urlPh: 'https://…',
    urlFine: 'نجلب الصفحة من الخادم ونستخرج نص المقال فقط، ثم نبني الفهرس من العناوين.',
    ytFine: 'نقرأ ترجمة الفيديو (captions) من يوتيوب. بدون ترجمة لا يمكن بناء الكتاب، ولن نحمّل الصوت.',
    ytSlow: 'يوتيوب بطيء الآن، نجرّب مصدرًا بديلًا للترجمة…',
    pastePh: 'الصق هنا نص الدرس من الكتاب أو المذكرة… يمكنك لصق صفحة أو عدة صفحات.',
    pasteFine: 'أسرع طريق: النص جاهز فورًا بلا رفع ملف وبلا OCR. الفقرات والعناوين تصبح أقسامًا في الفهرس.',
    titleLabel: 'عنوان الكتاب أو الدرس (اختياري)',
    titlePh: 'مثال: الخلية ووظائفها',
    dropTitle: 'اسحب الملف هنا أو اضغط للاختيار',
    dropHint: 'ملف Word (.docx) · حتى 32 ميجابايت',
    dropTitleDocx: 'اسحب ملف Word هنا أو اضغط للاختيار',
    dropHintDocx: 'ملف Word (.docx) · حتى 32 ميجابايت · العناوين تصبح أقسامًا',
    dropTitlePptx: 'اسحب ملف PowerPoint هنا أو اضغط للاختيار',
    dropHintPptx: 'ملف PowerPoint (.pptx) · حتى 32 ميجابايت · كل شريحة قسم مع ملاحظاتها',
    dropTitlePdf: 'اسحب ملف PDF هنا أو اضغط للاختيار',
    dropHintPdf: 'PDF · حتى 32 ميجابايت · 400 صفحة · أبطأ من النص وWord وPowerPoint',
    pdfSlowNote: 'PDF أبطأ: الصفحات المصورة تحتاج تحويلًا إلى نص (OCR)، وقد يستغرق التحليل دقائق.',
    unitPage: 'صفحة',
    unitSlide: 'شريحة',
    unitSection: 'قسم',
    unitManyPage: 'صفحات',
    unitManySlide: 'شرائح',
    unitManySection: 'أقسام',
    unitShortPage: 'ص',
    unitShortSlide: 'شريحة',
    unitShortSection: 'قسم',
    procText: 'جارٍ تجهيز النص…',
    textTooShort: 'النص قصير جدًا. الصق فقرة أو أكثر من الدرس.',
    urlNeeded: 'الصق رابط الصفحة أو الفيديو أولًا.',
    fetching: 'جارٍ جلب المحتوى من الرابط…',
    chooseFileFirst: 'اختر ملفًا أولًا، أو الصق نصًا.',
    subjectLabel: 'اسم المادة',
    subjectPh: 'مثال: العلوم',
    gradeLabel: 'الصف الدراسي',
    langLabel: 'لغة الشرح',
    langAr: 'العربية',
    langEn: 'English',
    analyzeBtn: 'ابدأ التحليل',
    back: 'رجوع',
    uploadFine: 'لا نحفظ ما تضيفه على الخادم: النص يعود إلى صفحتك ويبقى هنا فقط.',
    procTitle: 'جارٍ تحليل الكتاب…',
    procHint: 'الكتب المصورة تحتاج وقتًا أطول لأننا نحوّل الصفحات إلى نص (OCR).',
    hintText: 'النص يُجهَّز فورًا، والفهرس يُبنى من العناوين والفقرات.',
    hintWeb: 'نجلب الصفحة من الخادم ونستخرج نص المقال فقط.',
    hintYt: 'نقرأ ترجمة الفيديو من يوتيوب.',
    hintFile: 'نقرأ الملف على الخادم ثم نبني الفهرس من العناوين.',
    hintPdf: 'الصفحات المصورة تحتاج تحويلًا إلى نص (OCR)، وقد يستغرق التحليل دقائق.',
    errTitle: 'تعذر إكمال التحليل',
    retry: 'جرّب ملفًا آخر',
    retryUrl: 'رجوع وتغيير الرابط',
    pasteInstead: 'الصق النص بدلًا من الفيديو',
    pasteHint: 'انسخ النص من «إظهار النص» في يوتيوب والصقه هنا. الرابط محفوظ كالمصدر.',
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
    footerNote: 'نسخة MVP: لا قاعدة بيانات، لا حسابات، ولا حفظ للكتاب على الخادم.',
    serverWaking: 'الخادم كان نائماً ويستيقظ الآن… قد يستغرق نصف دقيقة.',
    reextract: 'أُعيد تشغيل الخادم، نعيد تجهيز الكتاب من الملف نفسه…',
  },
  en: {
    brandTag: 'Your study companion',
    brandHomeAria: 'Hakim — official site, opens in a new tab',
    visitsLabel: 'Visitors:',
    sessionChip: 'Your data stays in this tab',
    newBook: 'New book',
    eyebrow: 'Study smarter with Hakim',
    heroTitle: 'Paste your lesson or upload your book, and let Hakim help you understand it',
    heroLede:
      'Turn pasted text, a Word file, PowerPoint slides or a PDF into a lesson index, simple explanations, a chat grounded in the book, and quizzes marked instantly.',
    uploadCta: 'Start now',
    noSignup: 'No sign-up · No account',
    f1t: 'Explain to me',
    f1d: 'A simple explanation that fits the student age, with references to where it is in the book.',
    f2t: 'Ask Hakim',
    f2d: 'A chat about the lesson, answered from the book itself with the place it came from.',
    f3t: 'Quiz me',
    f3d: 'Multiple choice, true/false, fill-in and short answers, marked instantly.',
    f4t: 'Lesson summary',
    f4d: 'Key ideas, definitions and formulas on one revision page.',
    noticeTitle: 'A note about privacy',
    noticeBody:
      'Your book and everything about it stay in this page only. Nothing is stored on the server, in a database or against an account. Reloading or closing the page loses the work, so add the content again when needed.',
    reloadNote: 'You reloaded the page, so the content needs adding again. No copy is kept on the server.',
    step1: 'Upload',
    step2: 'Analysis',
    step3: 'Index',
    step4: 'Study',
    uploadTitle: 'Upload your book or paste the text',
    uploadSub: 'Paste the lesson text, or upload a Word, PowerPoint or PDF file, then set the subject, grade and explanation language.',
    tabText: 'Paste text',
    tabDocx: 'Word file',
    tabPptx: 'PowerPoint',
    tabPdf: 'PDF (slower)',
    tabWeb: 'Page link',
    tabYoutube: 'YouTube',
    urlPh: 'https://…',
    urlFine: 'The server fetches the page and keeps the article text, then builds the index from its headings.',
    ytFine: 'We read the video captions from YouTube. Without captions no book can be built, and we never download the audio.',
    ytSlow: 'YouTube is slow right now; trying another caption source…',
    pastePh: 'Paste the lesson text here… a page or several pages is fine.',
    pasteFine: 'The fastest path: ready immediately, no file and no OCR. Paragraphs and headings become sections in the index.',
    titleLabel: 'Book or lesson title (optional)',
    titlePh: 'e.g. The cell and its functions',
    dropTitle: 'Drop the file here or click to choose',
    dropHint: 'Word file (.docx) · up to 32 MB',
    dropTitleDocx: 'Drop a Word file here or click to choose',
    dropHintDocx: 'Word file (.docx) · up to 32 MB · headings become sections',
    dropTitlePptx: 'Drop a PowerPoint file here or click to choose',
    dropHintPptx: 'PowerPoint (.pptx) · up to 32 MB · one slide is one section, notes included',
    dropTitlePdf: 'Drop a PDF here or click to choose',
    dropHintPdf: 'PDF · up to 32 MB · 400 pages · slower than text, Word and PowerPoint',
    pdfSlowNote: 'PDF is slower: scanned pages need OCR, so analysis can take minutes.',
    unitPage: 'page',
    unitSlide: 'slide',
    unitSection: 'section',
    unitManyPage: 'pages',
    unitManySlide: 'slides',
    unitManySection: 'sections',
    unitShortPage: 'p.',
    unitShortSlide: 'slide',
    unitShortSection: 'section',
    procText: 'Preparing the text…',
    textTooShort: 'That text is too short. Paste a paragraph or more of the lesson.',
    urlNeeded: 'Paste the page or video link first.',
    fetching: 'Fetching the content from the link…',
    chooseFileFirst: 'Choose a file first, or paste some text.',
    subjectLabel: 'Subject',
    subjectPh: 'e.g. Science',
    gradeLabel: 'Grade',
    langLabel: 'Explanation language',
    langAr: 'العربية',
    langEn: 'English',
    analyzeBtn: 'Start analysis',
    back: 'Back',
    uploadFine: 'Nothing you add is kept on the server: the text comes back to your page and stays there.',
    procTitle: 'Analysing the book…',
    procHint: 'Scanned books take longer because pages are turned into text with OCR.',
    hintText: 'The text is prepared immediately; the index is built from its headings and paragraphs.',
    hintWeb: 'The server fetches the page and keeps only the article text.',
    hintYt: 'We read the video captions from YouTube.',
    hintFile: 'The file is read on the server, then the index is built from its headings.',
    hintPdf: 'Scanned pages need OCR, so analysis can take a few minutes.',
    errTitle: 'Analysis could not finish',
    retry: 'Try another file',
    retryUrl: 'Back and change the link',
    pasteInstead: 'Paste the text instead',
    pasteHint: 'Copy the transcript from YouTube and paste it here. The link is kept as the source.',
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
    footerNote: 'MVP: no database, no accounts, the book is never stored on the server.',
    serverWaking: 'The server was asleep and is waking up… this can take half a minute.',
    reextract: 'The server restarted, so we are preparing the book again from your file…',
  },
};

const state = {
  lang: 'ar',
  contentLang: 'ar',
  meta: null,
  book: null,
  lesson: null,
  quiz: null,
  quizIndex: 0,
  quizResults: {},
  chat: [],
  busy: false,
  engine: null,
  inputMode: 'text',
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

/* ===== Minimal Markdown renderer (escapes first) ===== */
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
      out.push(`<p dir="auto">${inlineMd(paragraph.join(' '))}</p>`);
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
      out.push(`<h${level} dir="auto">${inlineMd(heading[2])}</h${level}>`);
      continue;
    }
    if (/^([-*•])\s+/.test(line)) {
      flushParagraph();
      if (listType !== 'ul') {
        closeList();
        out.push('<ul>');
        listType = 'ul';
      }
      out.push(`<li dir="auto">${inlineMd(line.replace(/^([-*•])\s+/, ''))}</li>`);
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
      out.push(`<li dir="auto">${inlineMd(ordered[2])}</li>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      out.push(`<blockquote dir="auto">${inlineMd(line.replace(/^>\s?/, ''))}</blockquote>`);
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

function toast(message, ms = 4500) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    el.hidden = true;
  }, ms);
}

/**
 * fetch wrapper. A free Render instance sleeps and cold-starts in ~30-60s, so a
 * slow request is shown as "waking up" rather than as a failure.
 */
async function api(path, options = {}, onSlow) {
  const started = Date.now();
  let slowTimer = null;
  if (onSlow) {
    slowTimer = setTimeout(() => onSlow(), 4000);
  }
  try {
    const res = await fetch(path, {
      ...options,
      headers: {
        ...(options.body && !(options.body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch (e) {
      payload = { error: text || `HTTP ${res.status}` };
    }
    if (!res.ok) {
      const stale = payload && payload.code === 'route_not_found';
      const gone = payload && payload.code === 'JOB_GONE';
      const err = new Error(
        stale
          ? L('تم تحديث التطبيق. نحتاج إعادة تحميل الصفحة مرة واحدة للمتابعة.', 'The app was updated. One reload is needed to continue.')
          : gone
          ? L('انتهت صلاحية التحليل، أضف المحتوى مرة أخرى.', 'That analysis has expired. Please add the content again.')
          : (payload && payload.error) || L('تعذر إكمال الطلب. حاول مرة أخرى.', 'The request could not be completed. Please try again.')
      );
      err.status = res.status;
      err.code = (payload && payload.code) || null;
      err.staleClient = Boolean(stale);
      err.slow = Date.now() - started > 4000;
      if (stale) handleStaleClient();
      throw err;
    }
    return payload;
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
  }
}

let staleHandled = false;

function handleStaleClient() {
  if (staleHandled) return;
  staleHandled = true;
  const box = document.createElement('div');
  box.className = 'stale-box';
  box.innerHTML = `<strong>${esc(L('تم تحديث التطبيق', 'The app was updated'))}</strong>
    <p>${esc(L('نحتاج إعادة تحميل الصفحة مرة واحدة لتعمل النسخة الجديدة. سيفتح الكتاب من جديد بعد التحميل.', 'One page reload is needed so the new version runs. You will need to open the book again afterwards.'))}</p>
    <button class="primary-btn" id="staleReload">${esc(L('إعادة التحميل', 'Reload'))}</button>`;
  document.body.appendChild(box);
  const reload = () => {
    try {
      window.location.reload();
    } catch (e) {}
  };
  box.querySelector('#staleReload').addEventListener('click', reload);
  setTimeout(reload, 2500);
}

function setEngine(engine) {
  if (!engine) return;
  state.engine = engine;
  const note = $('#engineNote');
  if (note) note.textContent = engine === 'n8n' ? L('مسار المعالجة: n8n', 'Pipeline: n8n') : L('مسار المعالجة: مباشر', 'Pipeline: direct');
}

/* ===== i18n ===== */
function applyLang() {
  const html = document.documentElement;
  html.lang = state.lang;
  html.dir = state.lang === 'en' ? 'ltr' : 'rtl';
  for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of $$('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const el of $$('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  renderVisits();
  $('#langToggle').textContent = state.lang === 'en' ? 'ع' : 'EN';
  document.title =
    state.lang === 'en'
      ? 'Hakim AI Study — upload your book and let Hakim help'
      : 'Hakim AI Study — ارفع كتابك ودع حكيم يساعدك على فهمه';
  if (state.book) renderIndex();
  if (state.lesson) renderLessonHeader();
  if (state.engine) setEngine(state.engine);
  try {
    setMode(currentMode());
  } catch (e) {}
}

/* ===== visitor counter (aman.hakimkids.com, site=study) ===== */
const VISITS_URL = 'https://aman.hakimkids.com/counter.php?site=study';
let visitCount = null;

function renderVisits() {
  const el = $('#visits-count');
  if (!el) return;
  if (typeof visitCount !== 'number') {
    el.textContent = '—';
    return;
  }
  el.textContent = visitCount.toLocaleString(state.lang === 'en' ? 'en-US' : 'ar-EG');
}

function loadVisits() {
  fetch(VISITS_URL, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (d && typeof d.count === 'number') {
        visitCount = d.count;
        renderVisits();
      }
    })
    .catch(() => {
      /* the counter is decoration: if it is unreachable, the footer stays as it is */
    });
}

/* ===== units (page / slide / section) ===== */
const UNIT_KEYS = {
  page: ['unitPage', 'unitManyPage', 'unitShortPage'],
  slide: ['unitSlide', 'unitManySlide', 'unitShortSlide'],
  section: ['unitSection', 'unitManySection', 'unitShortSection'],
};

function unitWords() {
  const unit = (state.book && state.book.unit) || 'page';
  const keys = UNIT_KEYS[unit] || UNIT_KEYS.page;
  return { unit, one: t(keys[0]), many: t(keys[1]), short: t(keys[2]) };
}

function segLabel(n) {
  const pages = (state.book && state.book.pages) || [];
  const page = pages.find((p) => p.n === n);
  return page && page.label ? page.label : null;
}

// "صفحة 12" / "شريحة 3" / "قسم 2" / "02:15": the citation always names the real unit.
function uCite(n) {
  const w = unitWords();
  return segLabel(n) || `${w.one} ${n}`;
}

function uCiteShort(n) {
  const w = unitWords();
  return segLabel(n) || `${w.short} ${n}`;
}

function uRange(a, b) {
  const w = unitWords();
  if (w.unit === 'time') return `${uCite(a)} – ${uCite(b)}`;
  return `${w.many} ${a}–${b}`;
}

// A video citation links back to that moment.
function linkifyTimes(html) {
  const book = state.book;
  if (!book || book.unit !== 'time' || !book.sourceUrl) return html;
  const base = book.sourceUrl;
  return html
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith('<')) return part;
      return part.replace(/(\d{1,2}:\d{2}(?::\d{2})?)/g, (m) => {
        const bits = m.split(':').map(Number);
        const secs = bits.length === 3 ? bits[0] * 3600 + bits[1] * 60 + bits[2] : bits[0] * 60 + bits[1];
        const sep = base.includes('?') ? '&' : '?';
        return `<a class="ts-link" href="${esc(`${base}${sep}t=${secs}`)}" target="_blank" rel="noopener">${esc(m)}</a>`;
      });
    })
    .join('');
}

function mdHtml(markdown) {
  return linkifyTimes(mdToHtml(markdown));
}

/* ===== payload builders ===== */
function bookMeta() {
  const b = state.book;
  return {
    lang: b.lang,
    grade: b.grade,
    bookTitle: b.title,
    subject: b.subject,
    unit: b.unit || 'page',
  };
}

function lessonPayload(extra = {}) {
  const b = state.book;
  const lesson = state.lesson;
  const pages = b.pages.filter((p) => p.n >= lesson.startPage && p.n <= lesson.endPage);
  return {
    ...bookMeta(),
    lessonTitle: lesson.title,
    lesson: { startPage: lesson.startPage, endPage: lesson.endPage },
    pages,
    ...extra,
  };
}

function wholeBookPayload(extra = {}) {
  const b = state.book;
  return {
    ...bookMeta(),
    lessonTitle: state.lesson ? state.lesson.title : b.title,
    lesson: state.lesson ? { startPage: state.lesson.startPage, endPage: state.lesson.endPage } : null,
    pages: b.pages.map((p) => ({ n: p.n, text: (p.text || '').slice(0, 6000) })),
    ...extra,
  };
}

/* ===== Upload ===== */
const INPUT_MODES = {
  text: { accept: '', icon: '📝' },
  docx: { accept: '.docx', ext: /\.docx$/i, icon: '📄', titleKey: 'dropTitleDocx', hintKey: 'dropHintDocx' },
  pptx: { accept: '.pptx', ext: /\.pptx$/i, icon: '📊', titleKey: 'dropTitlePptx', hintKey: 'dropHintPptx' },
  pdf: { accept: '.pdf,application/pdf', ext: /\.pdf$/i, icon: '📕', titleKey: 'dropTitlePdf', hintKey: 'dropHintPdf' },
  web: { url: true, icon: '🔗' },
  youtube: { url: true, icon: '▶️' },
};

function currentMode() {
  return state.inputMode || 'text';
}

function updateAnalyzeState() {
  const btn = $('#analyzeBtn');
  if (!btn) return;
  const mode = currentMode();
  state.failedMode = mode;
  if (mode === 'text') {
    const text = ($('#textInput').value || '').trim();
    btn.disabled = text.replace(/[^\p{L}\p{N}]/gu, '').length < 80;
    return;
  }
  if (mode === 'web' || mode === 'youtube') {
    btn.disabled = ($('#urlInput').value || '').trim().length < 8;
    return;
  }
  btn.disabled = !$('#dropzone')._file;
}

function clearFile() {
  const drop = $('#dropzone');
  drop._file = null;
  drop.classList.remove('has-file');
  const mode = INPUT_MODES[currentMode()] || INPUT_MODES.docx;
  if (mode.titleKey) $('#dzTitle').textContent = t(mode.titleKey);
  updateAnalyzeState();
}

function setMode(mode) {
  state.inputMode = mode;
  $$('#inputTabs .itab').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  const isText = mode === 'text';
  const isUrl = Boolean(INPUT_MODES[mode] && INPUT_MODES[mode].url);
  $('#paneText').hidden = !isText;
  $('#paneUrl').hidden = !isUrl;
  $('#paneFile').hidden = isText || isUrl;
  if (isUrl) {
    $('#urlFine').textContent = t(mode === 'youtube' ? 'ytFine' : 'urlFine');
    $('#urlInput').placeholder = mode === 'youtube' ? 'https://youtu.be/…' : 'https://…';
    updateAnalyzeState();
    return;
  }
  if (!isText) {
    const m = INPUT_MODES[mode];
    $('#fileInput').setAttribute('accept', m.accept);
    $('#dzIcon').textContent = m.icon;
    $('#dzHint').textContent = t(m.hintKey);
    const file = $('#dropzone')._file;
    if (file && !m.ext.test(file.name)) clearFile();
    if (!file) $('#dzTitle').textContent = t(m.titleKey);
  }
  updateAnalyzeState();
}

function resetInput() {
  clearFile();
  const ta = $('#textInput');
  if (ta) ta.value = '';
  const title = $('#titleInput');
  if (title) title.value = '';
  const url = $('#urlInput');
  if (url) url.value = '';
  updateAnalyzeState();
}

function initUploadForm() {
  const select = $('#gradeSelect');
  const grades = (state.meta && state.meta.grades) || [];
  const previous = select.value;
  select.innerHTML = grades
    .map((g) => `<option value="${esc(g.id)}">${esc(state.lang === 'en' ? g.en : g.ar)}</option>`)
    .join('');
  select.value = previous || 'g5';

  const drop = $('#dropzone');
  const input = $('#fileInput');
  const textarea = $('#textInput');

  const setFile = (file) => {
    if (!file) return;
    const mode = INPUT_MODES[currentMode()] || INPUT_MODES.docx;
    if (!mode.ext || !mode.ext.test(file.name)) {
      toast(
        currentMode() === 'pdf'
          ? L('هذا التاب لملفات PDF فقط. اختر تاب Word أو PowerPoint أو الصق النص.', 'This tab is for PDF files only. Pick the Word or PowerPoint tab, or paste the text.')
          : currentMode() === 'docx'
          ? L('هذا التاب لملفات Word (.docx) فقط.', 'This tab is for Word files (.docx) only.')
          : L('هذا التاب لملفات PowerPoint (.pptx) فقط.', 'This tab is for PowerPoint files (.pptx) only.')
      );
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
      const sizeText =
        size >= 1048576 ? ` · ${(size / 1048576).toFixed(1)} MB` : size > 0 ? ` · ${Math.max(1, Math.round(size / 1024))} KB` : '';
      $('#dzTitle').textContent = `${current.name}${sizeText}`;
    };
    label();
    let tries = 0;
    const refresh = setInterval(() => {
      tries += 1;
      label();
      const current = input.files && input.files[0];
      if ((current && current.size > 0) || tries > 10) clearInterval(refresh);
    }, 250);
    updateAnalyzeState();
  };

  if (initUploadForm._wired) {
    setMode(currentMode());
    return;
  }
  initUploadForm._wired = true;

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

  $$('#inputTabs .itab').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
  textarea.addEventListener('input', updateAnalyzeState);
  $('#urlInput').addEventListener('input', updateAnalyzeState);
  setMode(currentMode());

  $$('#langChoice .seg').forEach((btn) =>
    btn.addEventListener('click', () => {
      $$('#langChoice .seg').forEach((b) => b.classList.toggle('active', b === btn));
      state.contentLang = btn.dataset.value;
    })
  );

  $('#analyzeBtn').addEventListener('click', () => startAnalysis());
}

function uploadWithProgress(form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/extract');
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
    xhr.timeout = 15 * 60 * 1000;
    xhr.send(form);
  });
}

let pollTimer = null;

async function startAnalysis(attempt = 1) {
  const mode = currentMode();
  const title = ($('#titleInput').value || '').trim();
  const subject = ($('#subjectInput').value || '').trim();
  const grade = $('#gradeSelect').value || 'g5';
  const lang = state.contentLang || 'ar';
  const file = $('#dropzone')._file;

  const begin = () => {
    show('processing');
    $('#procSpinner').hidden = false;
    $('#procError').hidden = true;
    $('#procTitle').textContent = t('procTitle');
    const hint = $('#procHint');
    if (hint) {
      hint.hidden = false;
      const hintKey =
        mode === 'text' ? 'hintText' : mode === 'web' ? 'hintWeb' : mode === 'youtube' ? 'hintYt' : mode === 'pdf' ? 'hintPdf' : 'hintFile';
      hint.textContent = t(hintKey);
    }
    const alt = $('#pasteInstead');
    if (alt) alt.hidden = true;
    $('#procBar').style.width = '4%';
  };

  state.failedMode = mode;
  if (mode === 'text') {
    const text = ($('#textInput').value || '').trim();
    if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 80) {
      toast(t('textTooShort'));
      return;
    }
    if (attempt === 1) {
      begin();
      $('#procStage').textContent = t('procText');
    }
    try {
      const res = await api(
        '/api/extract-text',
        { method: 'POST', body: JSON.stringify({ text, title, subject, grade, lang }) },
        () => {
          $('#procStage').textContent = t('serverWaking');
        }
      );
      $('#procBar').style.width = '55%';
      $('#procStage').textContent = L('بدأ التحليل…', 'Analysis started…');
      pollJob(res.jobId, null, attempt);
    } catch (err) {
      showProcessingError(err.message);
    }
    return;
  }

  if (mode === 'web' || mode === 'youtube') {
    const url = ($('#urlInput').value || '').trim();
    state.failedMode = mode;
    state.failedUrl = url;
    if (url.length < 8) {
      toast(t('urlNeeded'));
      return;
    }
    if (attempt === 1) {
      begin();
      $('#procStage').textContent = t('fetching');
    }
    try {
      const res = await api(
        mode === 'youtube' ? '/api/extract-youtube' : '/api/extract-url',
        { method: 'POST', body: JSON.stringify({ url, title, subject, grade, lang }) },
        () => {
          $('#procStage').textContent = mode === 'youtube' ? t('ytSlow') : t('serverWaking');
        }
      );
      $('#procBar').style.width = '55%';
      $('#procStage').textContent = L('بدأ التحليل…', 'Analysis started…');
      pollJob(res.jobId, null, attempt);
    } catch (err) {
      showProcessingError(err.message);
    }
    return;
  }

  if (!file) {
    toast(t('chooseFileFirst'));
    return;
  }

  const form = new FormData();
  form.append('file', file, file.name);
  form.append('subject', subject);
  form.append('title', title);
  form.append('grade', grade);
  form.append('lang', lang);

  if (attempt === 1) {
    begin();
    $('#procStage').textContent = L('جارٍ رفع الملف…', 'Uploading the file…');
    $('#procBar').style.width = '3%';
  }

  try {
    const res = await uploadWithProgress(form, (pct) => {
      if (attempt > 1) return;
      const shown = Math.max(3, Math.round(pct * 0.55));
      $('#procBar').style.width = `${shown}%`;
      $('#procStage').textContent = L(`جارٍ رفع الملف… ${pct}%`, `Uploading the file… ${pct}%`);
    });
    $('#procBar').style.width = '60%';
    $('#procStage').textContent = L('بدأ التحليل…', 'Analysis started…');
    pollJob(res.jobId, file, attempt);
  } catch (err) {
    showProcessingError(err.message);
  }
}

function pollJob(jobId, file, attempt) {
  clearInterval(pollTimer);
  let sawReady = false;
  pollTimer = setInterval(async () => {
    try {
      const job = await api(`/api/jobs/${jobId}`, {}, () => {
        $('#procStage').textContent = t('serverWaking');
      });
      if (job.phase === 'ready') {
        clearInterval(pollTimer);
        sawReady = true;
        $('#procBar').style.width = '100%';
        state.book = job.book;
        renderIndex();
        show('index');
        return;
      }
      if (job.phase === 'error') {
        clearInterval(pollTimer);
        showProcessingError(job.error || L('حدث خطأ غير معروف.', 'Something went wrong.'));
        return;
      }
      $('#procBar').style.width = `${Math.max(3, Math.min(99, job.progress || 5))}%`;
      $('#procStage').textContent = job.message || '';
    } catch (err) {
      clearInterval(pollTimer);
      if (sawReady) return;
      if (err.status === 404 && attempt < 3) {
        // The server restarted mid-extraction. The file is still here, so just
        // run it again instead of asking the user to start over.
        $('#procStage').textContent = t('reextract');
        $('#procBar').style.width = '5%';
        startAnalysis(attempt + 1);
        return;
      }
      showProcessingError(
        err.status === 404
          ? L('انتهت صلاحية التحليل على الخادم، أضف المحتوى مرة أخرى وسيبدأ من جديد.', 'The analysis expired on the server. Add the content again to restart it.')
          : err.message
      );
    }
  }, 1500);
}

function showProcessingError(message) {
  $('#procSpinner').hidden = true;
  $('#procTitle').textContent = t('errTitle');
  $('#procStage').textContent = '';
  $('#procError').hidden = false;
  $('#procErrorMsg').textContent = message;
  $('#procBar').style.width = '0%';
  const hint = $('#procHint');
  if (hint) hint.hidden = true;
  // A YouTube failure leaves her with nothing to do here unless the paste path
  // is one tap away, with the link already recorded as the source.
  const alt = $('#pasteInstead');
  const retry = $('#retryUpload');
  if (alt) alt.hidden = state.failedMode !== 'youtube';
  if (retry) retry.textContent = state.failedMode === 'youtube' || state.failedMode === 'web' ? t('retryUrl') : t('retry');
}

/* ===== Index ===== */
function renderIndex() {
  const book = state.book;
  if (!book) return;
  $('#bookTitle').textContent = book.title || L('كتاب بدون عنوان', 'Untitled book');
  const w = unitWords();
  const parts = [];
  if (book.subject) parts.push(book.subject);
  parts.push(`${book.count || book.pageCount} ${w.many}`);
  parts.push(L(`${book.lessons.length} درسًا`, `${book.lessons.length} lessons`));
  if (book.gradeLabel) parts.push(book.gradeLabel);
  $('#bookMeta').textContent = parts.join(' · ');

  const badges = [];
  if (book.sourceLabel) badges.push(`<span class="badge src">${esc(book.sourceLabel)}</span>`);
  if (book.sourceUrl) {
    const shown = book.sourceUrl.replace(/^https?:\/\//, '');
    badges.push(
      `<span class="badge src"><a class="source-link" href="${esc(book.sourceUrl)}" target="_blank" rel="noopener" title="${esc(
        book.sourceUrl
      )}">${esc(shown.length > 52 ? `${shown.slice(0, 52)}…` : shown)}</a></span>`
    );
  }
  if (book.ocrPageCount) badges.push(`<span class="badge warn">${L(`${book.ocrPageCount} صفحة OCR`, `${book.ocrPageCount} OCR pages`)}</span>`);
  badges.push(`<span class="badge">${L('جاهز للمذاكرة', 'Ready to study')}</span>`);
  $('#bookBadges').innerHTML = badges.join('');

  $('#bookWarnings').innerHTML = (book.warnings || [])
    .map((w) => `<div class="warn-line"><span>⚠️</span><span>${esc(w.text)}</span></div>`)
    .join('');

  $('#chapterList').innerHTML = (book.chapters || [])
    .map((chapter, i) => {
      const lessons = chapter.lessons || [];
      const from = Math.min(...lessons.map((l) => l.startPage));
      const to = Math.max(...lessons.map((l) => l.endPage));
      return `<details class="chapter" ${i === 0 ? 'open' : ''}>
        <summary>
          <span>${esc(chapter.title)}</span>
          <span class="ch-meta">${esc(uRange(from, to))}</span>
        </summary>
        ${lessons
          .map(
            (lesson) => `<button class="lesson-row" data-lesson="${esc(lesson.id)}">
              <span class="lr-title">${esc(lesson.title)}</span>
              <span class="lr-pages">${esc(`${unitWords().short} ${lesson.startPage}–${lesson.endPage}`)}</span>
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
function openLesson(lessonId) {
  const book = state.book;
  if (!book) return;
  const lesson = book.lessons.find((l) => l.id === lessonId);
  if (!lesson) return;
  state.lesson = lesson;
  state.chat = (state.chats && state.chats[lesson.id]) || [];
  renderLessonHeader();
  show('lesson');
  const text = book.pages
    .filter((p) => p.n >= lesson.startPage && p.n <= lesson.endPage && p.text)
    .map((p) => `${uCite(p.n)}\n${p.text}`)
    .join('\n\n');
  $('#lessonTextBody').textContent = text || L('لا يوجد نص في هذا الدرس.', 'No text in this lesson.');
}

function renderLessonHeader() {
  const lesson = state.lesson;
  if (!lesson) return;
  $('#lessonChapter').textContent = lesson.chapterTitle || '';
  $('#lessonTitle').textContent = lesson.title;
  const w = unitWords();
  const span =
    w.unit === 'time'
      ? `${uCite(lesson.startPage)} – ${uCite(lesson.endPage)}`
      : uRange(lesson.startPage, lesson.endPage);
  $('#lessonMeta').textContent = `${span} · ${lesson.endPage - lesson.startPage + 1} ${w.many}`;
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
  return `<div class="typing"><i></i><i></i><i></i> <span class="typing-text">${esc(text)}</span></div>`;
}

async function runExplain(simpler = false) {
  const lesson = state.lesson;
  openPanel(L('الشرح', 'Explanation'), lesson.title);
  $('#panelTools').innerHTML = `<button class="ghost-btn" id="simplerBtn">${L('أبسط من ذلك', 'Make it simpler')}</button>`;
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يكتب الشرح من صفحات الدرس…', 'Hakim is writing the explanation from the lesson pages…'));
  $('#simplerBtn').addEventListener('click', () => runExplain(true));
  try {
    const res = await api(
      '/api/explain',
      { method: 'POST', body: JSON.stringify(lessonPayload({ simpler })) },
      () => {
        const el = $('#panelBody .typing-text');
        if (el) el.textContent = t('serverWaking');
      }
    );
    setEngine(res.engine);
    $('#panelBody').innerHTML = `<div class="md" dir="auto">${mdHtml(res.markdown)}</div>`;
  } catch (err) {
    $('#panelBody').innerHTML = `<div class="error-box"><strong>${esc(t('errTitle'))}</strong><p>${esc(err.message)}</p></div>`;
  }
}

async function runSummary() {
  const lesson = state.lesson;
  openPanel(L('الملخص', 'Summary'), lesson.title);
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يجمع أهم المعلومات…', 'Hakim is collecting the key facts…'));
  try {
    const res = await api('/api/summary', { method: 'POST', body: JSON.stringify(lessonPayload()) }, () => {
      const el = $('#panelBody .typing-text');
      if (el) el.textContent = t('serverWaking');
    });
    setEngine(res.engine);
    $('#panelBody').innerHTML = `<div class="md" dir="auto">${mdHtml(res.markdown)}</div>`;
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
          ? `<div class="bubble user" dir="auto">${esc(m.content)}</div>`
          : `<div class="bubble hakim"><div class="md" dir="auto">${mdHtml(m.content)}</div>${
              m.sources && m.sources.length
                ? `<div class="bubble-sources">${m.sources
                    .map((p) => `<span class="src-chip">${esc(uCiteShort(p))}</span>`)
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
      const history = state.chat.slice(-7, -1).map((m) => ({ role: m.role, content: m.content }));
      const res = await api(
        '/api/ask',
        { method: 'POST', body: JSON.stringify(wholeBookPayload({ question: question.trim(), history })) },
        () => {
          const el = pending.querySelector('.typing-text');
          if (el) el.textContent = t('serverWaking');
        }
      );
      setEngine(res.engine);
      state.chat.push({ role: 'assistant', content: res.answer, sources: res.sources });
    } catch (err) {
      state.chat.push({ role: 'assistant', content: `⚠️ ${err.message}` });
    } finally {
      state.busy = false;
      state.chats = state.chats || {};
      state.chats[state.lesson.id] = state.chat;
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
  $$('#suggestions .suggestion').forEach((btn) => btn.addEventListener('click', () => ask(btn.textContent)));
}

/* ===== Quiz ===== */
async function startQuiz() {
  const lesson = state.lesson;
  openPanel(L('اختبرني', 'Quiz me'), lesson.title);
  $('#panelBody').innerHTML = loadingBlock(L('حكيم يكتب أسئلة من محتوى الدرس…', 'Hakim is writing questions from the lesson…'));
  try {
    const res = await api('/api/quiz', { method: 'POST', body: JSON.stringify(lessonPayload()) }, () => {
      const el = $('#panelBody .typing-text');
      if (el) el.textContent = t('serverWaking');
    });
    setEngine(res.engine);
    state.quiz = res.items;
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
  const items = state.quiz;
  const item = items[state.quizIndex];
  const dots = items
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
          `<button class="option" data-opt="${esc(opt)}"><span class="opt-key">${'أبجد'[i] || i + 1}</span><span dir="auto">${esc(opt)}</span></button>`
      )
      .join('')}</div>`;
  } else if (item.type === 'tf') {
    input = `<div class="options">
      <button class="option" data-opt="true"><span class="opt-key">✓</span><span dir="auto">${esc(L('صح', 'True'))}</span></button>
      <button class="option" data-opt="false"><span class="opt-key">✕</span><span dir="auto">${esc(L('خطأ', 'False'))}</span></button>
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
    <p class="q-text" dir="auto">${esc(item.question)}</p>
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
      const result = await markAnswer(item, answer);
      state.quizResults[item.id] = result;
      renderFeedback(item, result);
    } catch (err) {
      $('#feedbackArea').innerHTML = `<div class="feedback bad"><strong>${esc(L('تعذر التصحيح', 'Could not mark'))}</strong>${esc(err.message)}</div>`;
      $('#submitAnswer').disabled = false;
    }
  });
}

async function markAnswer(item, answer) {
  const lang = state.book.lang;
  if (item.type === 'short') {
    const res = await api(
      '/api/grade',
      {
        method: 'POST',
        body: JSON.stringify({
          lang,
          grade: state.book.grade,
          question: item.question,
          expected: item.answer,
          answer: String(answer),
        }),
      },
      () => {
        const el = $('#feedbackArea .typing-text');
        if (el) el.textContent = t('serverWaking');
      }
    );
    setEngine(res.engine);
    return {
      verdict: res.verdict,
      score: res.score,
      feedback: res.feedback,
      correctAnswer: item.answer,
      explanation: item.explanation,
      page: item.page,
    };
  }

  let correct = false;
  if (item.type === 'tf') {
    const truthy = ['صح', 'صحيح', 'true', 'yes', 'نعم'].includes(normalizeAnswer(answer));
    const answered = truthy ? 'true' : 'false';
    correct = answered === item.answer;
  } else if (item.type === 'fill') {
    const variants = new Set([item.answer, ...(item.acceptable || [])].map(normalizeAnswer));
    correct = variants.has(normalizeAnswer(answer));
  } else {
    correct = normalizeAnswer(answer) === normalizeAnswer(item.answer);
  }
  return {
    verdict: correct ? 'correct' : 'wrong',
    score: correct ? 1 : 0,
    correctAnswer: item.type === 'tf' ? (item.answer === 'true' ? L('صح', 'True') : L('خطأ', 'False')) : item.answer,
    explanation: item.explanation,
    page: item.page,
  };
}

function normalizeAnswer(text) {
  let s = String(text || '');
  try {
    s = s.normalize('NFKC');
  } catch (e) {}
  s = s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
  s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
  s = s.replace(/\u0649/g, '\u064A');
  s = s.replace(/\u0629/g, '\u0647');
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function renderFeedback(item, res) {
  $$('#panelBody .option').forEach((btn) => {
    btn.disabled = true;
    const val = btn.dataset.opt;
    const correctVal = item.type === 'tf' ? (normalizeAnswer(res.correctAnswer) === normalizeAnswer(L('صح', 'True')) ? 'true' : 'false') : res.correctAnswer;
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
    res.verdict === 'correct' ? '' : `<div><strong>${esc(L('الإجابة الصحيحة:', 'Correct answer:'))}</strong> ${esc(res.correctAnswer || '')}</div>`;

  $('#feedbackArea').innerHTML = `<div class="feedback ${cls}" dir="auto">
      <strong>${esc(headline)}</strong>
      ${answerLine}
      ${res.explanation ? `<div dir="auto">${esc(res.explanation)}</div>` : ''}
      ${res.feedback ? `<div dir="auto">${esc(res.feedback)}</div>` : ''}
      ${res.page ? `<div class="ref">${esc(`${L('المرجع:', 'Reference:')} ${uCite(res.page)}`)}</div>` : ''}
    </div>`;

  const isLast = state.quizIndex >= state.quiz.length - 1;
  $('#submitAnswer').outerHTML = `<button class="primary-btn" id="nextQuestion">${
    isLast ? esc(L('عرض النتيجة', 'See my result')) : esc(L('السؤال التالي', 'Next question'))
  }</button>`;
  $('#nextQuestion').addEventListener('click', () => {
    if (isLast) return showQuizResult();
    state.quizIndex += 1;
    renderQuizQuestion();
  });
}

function showQuizResult() {
  const items = state.quiz;
  const review = items.map((item) => {
    const r = state.quizResults[item.id] || { verdict: 'unanswered', given: '' };
    return {
      id: item.id,
      type: item.type,
      question: item.question,
      given: r.given || '',
      verdict: r.verdict,
      correctAnswer: r.correctAnswer || (item.type === 'tf' ? (item.answer === 'true' ? 'صح' : 'خطأ') : item.answer),
      explanation: item.explanation,
      page: item.page,
    };
  });
  const earned = items.reduce((sum, item) => sum + ((state.quizResults[item.id] || {}).score || 0), 0);
  const pct = Math.round((earned / items.length) * 100);
  const correctCount = review.filter((r) => r.verdict === 'correct').length;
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
      <p class="muted">${esc(L(`أجبت بشكل صحيح على ${correctCount} من ${items.length} أسئلة`, `You answered ${correctCount} of ${items.length} correctly`))}</p>
      <div class="quiz-actions" style="justify-content:center">
        <button class="primary-btn" id="retakeQuiz">${esc(L('اختبار جديد', 'New quiz'))}</button>
        <button class="ghost-btn" id="reviewBack">${esc(L('رجوع إلى الدرس', 'Back to lesson'))}</button>
      </div>
    </div>
    <div class="review">
      ${review
        .map((r) => {
          const cls = r.verdict === 'correct' ? 'pill-ok' : r.verdict === 'partial' ? 'pill-partial' : 'pill-bad';
          const icon = r.verdict === 'correct' ? '✓' : r.verdict === 'partial' ? '≈' : '✕';
          return `<div class="review-item">
            <div class="ri-head">
              <span dir="auto">${esc(r.question)}</span>
              <span class="${cls}">${icon}</span>
            </div>
            <div class="ri-body">
              <div dir="auto"><strong>${esc(L('إجابتك:', 'Your answer:'))}</strong> <span dir="auto">${esc(r.given || L('بدون إجابة', 'No answer'))}</span></div>
              ${r.verdict === 'correct' ? '' : `<div dir="auto"><strong>${esc(L('الصحيحة:', 'Correct:'))}</strong> <span dir="auto">${esc(r.correctAnswer)}</span></div>`}
              ${r.explanation ? `<div dir="auto">${esc(r.explanation)}</div>` : ''}
              ${r.page ? `<div class="ref">${esc(uCite(r.page))}</div>` : ''}
            </div>
          </div>`;
        })
        .join('')}
    </div>`;
  $('#retakeQuiz').addEventListener('click', startQuiz);
  $('#reviewBack').addEventListener('click', () => show('lesson'));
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
    resetInput();
    show('upload');
    initUploadForm();
  });
  $('#langToggle').addEventListener('click', () => {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    applyLang();
  });
  $('#backHome').addEventListener('click', () => show('home'));
  $('#pasteInstead').addEventListener('click', () => {
    show('upload');
    initUploadForm();
    setMode('text');
    const title = $('#titleInput');
    if (title) title.value = state.failedUrl || '';
    const hint = $('#procHint');
    if (hint) hint.hidden = false;
    toast(t('pasteHint'), 8000);
    const ta = $('#textInput');
    if (ta) ta.focus();
  });
  $('#retryUpload').addEventListener('click', () => {
    show('upload');
    initUploadForm();
    updateAnalyzeState();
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
  loadVisits();
  try {
    state.meta = await api('/api/meta');
    initUploadForm();
  } catch (e) {
    /* meta is optional for the home screen */
  }
  applyLang();

  // A reload loses the in-memory book by design. Say so plainly instead of
  // blaming a "session".
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'reload') {
      const note = $('#reloadNote');
      if (note) note.hidden = false;
    }
  } catch (e) {}

  show('home');
  try {
    const health = await api('/api/health');
    if (health && health.engine) setEngine(health.engine.stats && health.engine.stats.lastEngine);
  } catch (e) {}
}

boot();
