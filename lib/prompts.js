'use strict';

// Prompt building for every AI action. Kept server-side so both the n8n path
// and the direct path receive identical instructions.

const { unitName, unitMany, citeShort, citeExample } = require('./units');

const GRADES = [
  { id: 'g1', ar: 'الصف الأول الابتدائي', en: 'Grade 1', age: 7 },
  { id: 'g2', ar: 'الصف الثاني الابتدائي', en: 'Grade 2', age: 8 },
  { id: 'g3', ar: 'الصف الثالث الابتدائي', en: 'Grade 3', age: 9 },
  { id: 'g4', ar: 'الصف الرابع الابتدائي', en: 'Grade 4', age: 10 },
  { id: 'g5', ar: 'الصف الخامس الابتدائي', en: 'Grade 5', age: 11 },
  { id: 'g6', ar: 'الصف السادس الابتدائي', en: 'Grade 6', age: 12 },
  { id: 'g7', ar: 'الصف الأول الإعدادي', en: 'Grade 7', age: 13 },
  { id: 'g8', ar: 'الصف الثاني الإعدادي', en: 'Grade 8', age: 14 },
  { id: 'g9', ar: 'الصف الثالث الإعدادي', en: 'Grade 9', age: 15 },
  { id: 'g10', ar: 'الصف الأول الثانوي', en: 'Grade 10', age: 16 },
  { id: 'g11', ar: 'الصف الثاني الثانوي', en: 'Grade 11', age: 17 },
  { id: 'g12', ar: 'الصف الثالث الثانوي', en: 'Grade 12', age: 18 },
];

function gradeInfo(id, lang = 'ar') {
  const g = GRADES.find((x) => x.id === id) || GRADES.find((x) => x.id === 'g6');
  return { id: g.id, label: lang === 'en' ? g.en : g.ar, age: g.age };
}

const TONE = {
  ar: 'أنت "حكيم"، مساعد تعليمي ودود وواضح يعمل داخل تطبيق Hakim AI Study. تتحدث بالعربية الفصحى المبسطة، وتشرح كما يشرح مدرس خبير لطالب في سنه.',
  en: 'You are "Hakim", a friendly, clear teaching assistant inside the Hakim AI Study app. You write in plain, warm English and explain like an experienced teacher talking to a student of that age.',
};

// The citation example has to match the source: a pasted text has no pages.
function rulesFor(lang, unit = 'page') {
  const one = unitName(unit, lang);
  const many = unitMany(unit, lang);
  const ex = citeExample(unit, lang);
  if (lang === 'en') {
    return `Strict rules:
- Use only the supplied book content. Do not add outside knowledge.
- If the book does not contain enough to answer, say so clearly and suggest what to do next.
- Cite the ${one} for each fact in parentheses like this: (${ex}).
- Never invent ${one} numbers that are not in the supplied text.
- The book is divided into ${many}; when you mention where something is, name it as a ${one}, never as a page unless the ${one} really is a page.${unit === 'time' ? ' This book is a video transcript: the marker before each part is a timestamp (mm:ss), so cite the timestamp itself.' : ''}
- Write clean text and simple Markdown (## headings, - lists, **bold**).`;
  }
  return `قواعد صارمة:
- اعتمد فقط على محتوى الكتاب المرفق. لا تضف معلومات من خارج الكتاب.
- إذا لم يوجد في الكتاب ما يكفي للإجابة، قل ذلك بوضوح واقترح ما يمكن فعله.
- عند ذكر معلومة من الكتاب أضف المرجع بين قوسين بهذا الشكل: (${ex}).
- لا تخترع أرقام ${many} غير موجودة في النص المرفق.
- الكتاب مقسّم إلى ${many}؛ عند الإشارة إلى موضع معلومة سمِّ الوحدة كما هي (${one})، ولا تقل "صفحة" إلا إذا كانت الوحدة صفحة فعلًا.${unit === 'time' ? ' هذا الكتاب نص فيديو: العلامة قبل كل مقطع توقيت (دقيقة:ثانية)، فاذكر التوقيت نفسه كمرجع.' : ''}
- اكتب نصًا عربيًا سليمًا بلا رموز غريبة، والتنسيق بصيغة Markdown بسيطة (عناوين ##، قوائم -، **عريض**).`;
}

function pageBlock(pages, lang, unit = 'page') {
  return pages
    .map((p) => `=== ${p.label || `${unitName(unit, lang)} ${p.n}`} ===\n${p.text}`)
    .join('\n\n');
}

function trimText(text, max) {
  if (!text) return '';
  const t = String(text);
  if (t.length <= max) return t;
  return `${t.slice(0, max)}\n… [تم اختصار بقية النص]`;
}

/* ------------------------------ Index ---------------------------------- */

function indexPrompt({ pageMap, pageCount, lang, gradeLabel, subject, unit = 'page' }) {
  const isEn = lang === 'en';
  const system = `${isEn ? TONE.en : TONE.ar}\n\n${rulesFor(lang, unit)}`;
  const user = isEn
    ? `Below is a compact map of a book with ${pageCount} ${unitMany(unit, lang)}: for every ${unitName(unit, lang)}, its number and the first lines of its text.

Build a study index for the book.

Rules:
- Return chapters, and inside each chapter its lessons.
- Use the book's real headings when they appear. If headings are missing, name each lesson by its actual topic.
- Every lesson must have startPage and endPage inside 1..${pageCount}, and the lessons together must cover the whole book in order without overlapping. The numbers are ${unitName(unit, lang)} numbers.
- Prefer lessons of 3 to 15 ${unitMany(unit, lang)}. Do not create a lesson per ${unitName(unit, lang)}.
- Keep titles short (max 8 words) and in English.
- Also return the book title and subject, using the real title if the text shows one${subject ? `, otherwise use "${subject}"` : ''}.
- The grade is ${gradeLabel}.

CONTENT MAP:
${pageMap}`
    : `فيما يلي خريطة مختصرة لكتاب مكوّن من ${pageCount} ${unitMany(unit, lang)}: رقم كل ${unitName(unit, lang)} وأول سطور نصها.

ابنِ فهرسًا دراسيًا للكتاب.

القواعد:
- أرجع الفصول، وداخل كل فصل دروسه.
- استخدم عناوين الكتاب الحقيقية عندما تظهر. إن لم توجد عناوين، سمِّ كل درس بموضوعه الفعلي من المحتوى.
- كل درس له startPage و endPage داخل النطاق 1..${pageCount}، والأرقام هنا أرقام ${unitMany(unit, lang)}. والدروس معًا تغطي الكتاب كاملًا بالترتيب دون تداخل.
- الدرس من 3 إلى 15 ${unitMany(unit, lang)}، ولا تصنع درسًا لكل ${unitName(unit, lang)}.
- العناوين قصيرة (٨ كلمات كحد أقصى) وبالعربية.
- أرجع أيضًا عنوان الكتاب والمادة، مستخدمًا العنوان الحقيقي إن ظهر${subject ? `، وإلا استخدم "${subject}"` : ''}.
- الصف الدراسي: ${gradeLabel}.

خريطة المحتوى:
${pageMap}`;
  return {
    system,
    user,
    temperature: 0.2,
    maxTokens: 4096,
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        subject: { type: 'string' },
        chapters: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              lessons: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    startPage: { type: 'integer' },
                    endPage: { type: 'integer' },
                  },
                  required: ['title', 'startPage', 'endPage'],
                },
              },
            },
            required: ['title', 'lessons'],
          },
        },
      },
      required: ['title', 'chapters'],
    },
  };
}

/* ------------------------------ Explain -------------------------------- */

function explainPrompt({ lessonText, lang, gradeLabel, bookTitle, lessonTitle, subject, simpler, unit = 'page' }) {
  const isEn = lang === 'en';
  const system = `${isEn ? TONE.en : TONE.ar}\n\n${rulesFor(lang, unit)}`;
  const user = isEn
    ? `Explain this lesson simply for a ${gradeLabel} student.

Structure your answer with these headings:
## The big idea
## Step by step
## A simple example
## Remember
## Check yourself (one short question)

Keep it to about 500 words, short sentences, everyday words.${simpler ? ' Make it even simpler and shorter than a normal explanation: use very short sentences and one everyday analogy.' : ''}

Book: ${bookTitle}${subject ? ` (${subject})` : ''}
Lesson: ${lessonTitle}

LESSON TEXT:
${trimText(lessonText, 24000)}`
    : `اشرح هذا الدرس ببساطة لطالب في ${gradeLabel}.

استخدم هذه العناوين في الإجابة:
## الفكرة الكبيرة
## خطوة بخطوة
## مثال بسيط
## تذكّر
## اختبر نفسك (سؤال واحد قصير)

اجعل الشرح في حدود ٥٠٠ كلمة، بجمل قصيرة وكلمات سهلة.${simpler ? ' اجعله أبسط وأقصر من المعتاد: جمل قصيرة جدًا وتشبيه واحد من الحياة اليومية.' : ''}

الكتاب: ${bookTitle}${subject ? ` (${subject})` : ''}
الدرس: ${lessonTitle}

نص الدرس:
${trimText(lessonText, 24000)}`;
  return { system, user, temperature: 0.4, maxTokens: 3000 };
}

// Split an explain/quiz user prompt into the instruction (changes per request)
// and the lesson body (fixed for a lesson, and therefore cacheable as a Gemini
// context cache prefix).
function splitLessonPart(user, lang) {
  const marker = lang === 'en' ? '\n\nLESSON TEXT:\n' : '\n\nنص الدرس:\n';
  const i = String(user || '').indexOf(marker);
  if (i < 0) return null;
  return { head: user.slice(0, i), text: user.slice(i + 2) };
}

/* -------------------------------- Ask ---------------------------------- */

function askPrompt({ question, contextPages, history, lang, gradeLabel, bookTitle, lessonTitle, unit = 'page' }) {
  const isEn = lang === 'en';
  const system = `${isEn ? TONE.en : TONE.ar}\n\n${rulesFor(lang, unit)}`;
  const historyText = (history || [])
    .map((m) => `${m.role === 'user' ? (isEn ? 'Student' : 'الطالب') : 'Hakim'}: ${m.content}`)
    .join('\n');
  const user = isEn
    ? `Answer the student's question using only the book content below. Keep the answer short and clear (max 200 words), for a ${gradeLabel} student. Cite like this: ${citeExample(unit, lang)}.

Book: ${bookTitle}
Lesson: ${lessonTitle}
${historyText ? `\nEarlier in this conversation:\n${historyText}\n` : ''}
BOOK CONTENT:
${pageBlock(contextPages, lang, unit)}

QUESTION: ${question}`
    : `أجب عن سؤال الطالب بالاعتماد على أجزاء الكتاب التالية فقط. اجعل الإجابة قصيرة وواضحة (٢٠٠ كلمة كحد أقصى)، لطالب في ${gradeLabel}. أضف المرجع مثل ${citeExample(unit, lang)}.

الكتاب: ${bookTitle}
الدرس: ${lessonTitle}
${historyText ? `\nسياق المحادثة السابقة:\n${historyText}\n` : ''}
محتوى الكتاب:
${pageBlock(contextPages, lang, unit)}

السؤال: ${question}`;
  return { system, user, temperature: 0.35, maxTokens: 1600 };
}

/* -------------------------------- Quiz --------------------------------- */

function quizPrompt({ lessonText, lang, gradeLabel, bookTitle, lessonTitle, counts, unit = 'page' }) {
  const isEn = lang === 'en';
  const system = `${isEn ? TONE.en : TONE.ar}\n\n${rulesFor(lang, unit)}`;
  const c = counts || { mcq: 4, tf: 2, fill: 1, short: 1 };
  const user = isEn
    ? `Create a quiz on this lesson for a ${gradeLabel} student.

Exactly ${c.mcq} multiple-choice questions (4 options each), ${c.tf} true/false, ${c.fill} fill-in-the-blank, and ${c.short} short-answer question. Total ${c.mcq + c.tf + c.fill + c.short} questions.

Rules:
- Every question must be answerable from the lesson text only.
- "answer" is: for mcq the exact text of the correct option; for tf "true" or "false"; for fill the missing word or short phrase; for short a model answer of 1-2 sentences.
- For fill questions, put a blank as ____ in the question and list 1-2 other accepted spellings in "acceptable".
- "explanation" is 1-2 sentences saying why the answer is right, in simple words.
- "page" is the marker shown before the part where the answer appears${unit === 'time' ? ' (a timestamp like 02:15)' : ` (a ${unitName(unit, lang)} number)`}.
- Mix easy and medium difficulty. No trick questions.

Book: ${bookTitle}
Lesson: ${lessonTitle}

LESSON TEXT:
${trimText(lessonText, 20000)}`
    : `أنشئ اختبارًا على هذا الدرس لطالب في ${gradeLabel}.

بالضبط ${c.mcq} أسئلة اختيار من متعدد (٤ اختيارات لكل سؤال)، و${c.tf} صح/خطأ، و${c.fill} أكمل الفراغ، و${c.short} سؤال قصير. المجموع ${c.mcq + c.tf + c.fill + c.short} أسئلة.

القواعد:
- كل سؤال يُجاب من نص الدرس فقط.
- حقل "answer": في اختيار من متعدد = النص الحرفي للاختيار الصحيح؛ في صح/خطأ = "صح" أو "خطأ"؛ في أكمل = الكلمة أو العبارة الناقصة؛ في السؤال القصير = إجابة نموذجية من جملة أو جملتين.
- في أسئلة أكمل ضع فراغًا بهذا الشكل ____ داخل السؤال، وأضف في "acceptable" صيغتين مقبولتين أخريين إن وُجدتا.
- "explanation" جملة أو جملتان تشرحان سبب صحة الإجابة بكلمات بسيطة.
- "page" العلامة المكتوبة قبل المقطع الذي توجد فيه الإجابة${unit === 'time' ? ' (توقيت مثل 02:15)' : ` (رقم ${unitName(unit, lang)})`}.
- نوّع بين سهل ومتوسط، ولا تضع أسئلة خادعة.

الكتاب: ${bookTitle}
الدرس: ${lessonTitle}

نص الدرس:
${trimText(lessonText, 20000)}`;
  return {
    system,
    user,
    temperature: 0.5,
    maxTokens: 4096,
    schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['mcq', 'tf', 'fill', 'short'] },
              question: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              answer: { type: 'string' },
              acceptable: { type: 'array', items: { type: 'string' } },
              explanation: { type: 'string' },
              page: { type: 'integer' },
            },
            required: ['type', 'question', 'answer', 'explanation'],
          },
        },
      },
      required: ['questions'],
    },
  };
}

/* ------------------------------- Summary -------------------------------- */

function summaryPrompt({ lessonText, lang, gradeLabel, bookTitle, lessonTitle, unit = 'page' }) {
  const isEn = lang === 'en';
  const system = `${isEn ? TONE.en : TONE.ar}\n\n${rulesFor(lang, unit)}`;
  const user = isEn
    ? `Write a revision summary of this lesson for a ${gradeLabel} student.

Use these sections:
## Key ideas (bullets)
## Definitions (term: meaning)
## Formulas and rules (only if the lesson has any; otherwise write "None in this lesson")
## Quick facts to remember

Be compact: a student should be able to revise from it in 3 minutes. Cite like this: ${citeExample(unit, lang)}.

Book: ${bookTitle}
Lesson: ${lessonTitle}

LESSON TEXT:
${trimText(lessonText, 22000)}`
    : `اكتب ملخص مراجعة لهذا الدرس لطالب في ${gradeLabel}.

استخدم هذه الأقسام:
## أهم الأفكار (نقاط)
## التعريفات (المصطلح: المعنى)
## القوانين والقواعد (فقط إن وُجدت في الدرس، وإلا اكتب "لا توجد في هذا الدرس")
## معلومات سريعة للحفظ

اجعله مختصرًا: يستطيع الطالب المراجعة منه في ٣ دقائق. أضف المرجع مثل ${citeExample(unit, lang)}.

الكتاب: ${bookTitle}
الدرس: ${lessonTitle}

نص الدرس:
${trimText(lessonText, 22000)}`;
  return { system, user, temperature: 0.3, maxTokens: 2500 };
}

/* ---------------------------- Short answers ----------------------------- */

function gradePrompt({ question, expected, answer, lang, gradeLabel }) {
  const isEn = lang === 'en';
  const system = isEn
    ? 'You are a fair, encouraging teacher grading one short-answer question. Judge meaning, not spelling.'
    : 'أنت مدرس عادل ومشجع تصحح سؤالًا قصيرًا واحدًا. احكم على المعنى لا على الإملاء.';
  const user = isEn
    ? `Question: ${question}
Model answer: ${expected}
Student answer: ${answer}
Student grade: ${gradeLabel}

Grade the student answer: score 1 if it carries the same meaning as the model answer, 0.5 if partly right, 0 if wrong or off-topic. Feedback: one or two encouraging sentences in English explaining what was right or missing.`
    : `السؤال: ${question}
الإجابة النموذجية: ${expected}
إجابة الطالب: ${answer}
صف الطالب: ${gradeLabel}

صحح إجابة الطالب: score = 1 إذا كان المعنى مطابقًا للإجابة النموذجية، و0.5 إذا كان صحيحًا جزئيًا، و0 إذا كانت خاطئة أو خارج الموضوع. feedback: جملة أو جملتان مشجعتان بالعربية توضحان ما صح وما نقص.`;
  return {
    system,
    user,
    temperature: 0.1,
    maxTokens: 500,
    schema: {
      type: 'object',
      properties: {
        score: { type: 'number' },
        verdict: { type: 'string', enum: ['correct', 'partial', 'wrong'] },
        feedback: { type: 'string' },
      },
      required: ['score', 'verdict', 'feedback'],
    },
  };
}

module.exports = {
  GRADES,
  gradeInfo,
  indexPrompt,
  explainPrompt,
  askPrompt,
  quizPrompt,
  summaryPrompt,
  gradePrompt,
  splitLessonPart,
};
