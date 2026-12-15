# حكيم AI Study

منتج من منتجات حكيم: يرفع المستخدم كتابًا بصيغة PDF، فيُستخرج النص، ويُقسَّم إلى دروس، ثم يشرح كل درس، ويجيب عن الأسئلة من صفحات الكتاب نفسه، ويولّد اختبارًا يُصحَّح فورًا. عربي أولًا مع دعم الإنجليزية، وبلا حساب ولا قاعدة بيانات.

## ما يحتاجه

- Node.js 20، وأداتا `poppler-utils` و`tesseract-ocr` (بالعربي والإنجليزي) على PATH.
- مفتاح Gemini على السيرفر فقط، في متغير `GEMINI_API_KEY`. المتصفح لا يرى أي مفتاح.

## التشغيل

```bash
npm install
GEMINI_API_KEY=... PORT=8080 node server.js
```

أو بـDocker:

```bash
docker build -t hakim-ai-study .
docker run -p 8080:8080 -e GEMINI_API_KEY=... hakim-ai-study
```

## متغيرات البيئة الأساسية

| المتغير | مطلوب | المعنى |
| --- | --- | --- |
| `GEMINI_API_KEY` | نعم | مفتاح Gemini على السيرفر |
| `GEMINI_MODEL` | لا | الموديل المستخدم (الافتراضي `gemini-3.5-flash-lite`) |
| `N8N_WEBHOOK_URL` | لا | مسار n8n البديل لتشغيل خط الذكاء الاصطناعي |
| `PORT` | لا | منفذ السيرفر |

بقية المتغيرات (حدود الرفع والصفحات والجلسات) في القسم الإنجليزي تحت.

## وركفلو n8n

السيرفر بيستدعي وركفلو n8n الأول، ولو n8n نايم بيروح لمكالمة Gemini مباشرة. الوركفلو اسمه «Hakim AI Study» ومحفوظ هنا في `n8n/hakim-ai-study.json`.

اللي بيعمله: ويب هوك `POST /webhook/hakim-ai` بيستقبل الطلب، ويتحقق من الهيدر `x-hakim-secret`، ويبني طلب `generateContent` لموديل Gemini (مع `system` و`schema` اختياريين)، ويرجّع رد JSON كما هو.

للاستيراد: في n8n، Workflows ← Import from File ← اختر الملف، وبعدين فعّل الوركفلو. لازم يتوفر في بيئة n8n:

- `GEMINI_API_KEY` — مفتاح Gemini، بيتبعت في هيدر `x-goog-api-key`.
- `N8N_SECRET` — نفس القيمة اللي في `N8N_SECRET` عند التطبيق، وهي اللي بتتحقق في `x-hakim-secret`.

الملف المرفوع منزوع منه القيمتين: مكانهم تعبيرات `$env.GEMINI_API_KEY` و`$env.N8N_SECRET`. لو نسخة n8n عندك مانعة قراءة متغيرات البيئة من داخل الـnodes (`N8N_BLOCK_ENV_ACCESS_IN_NODE`)، استخدم Header Auth credential أو فعّل القراءة.

بعد التفعيل، حط رابط الـwebhook الإنتاجي في `N8N_WEBHOOK_URL` عند التطبيق.

## التخزين والكاش (توفير التكلفة)

- `lib/store.js`: الشرح والاختبار بيتولّدوا مرة واحدة لكل درس. المفتاح `sha256` من نص الدرس بعد التنظيف + الصف والمادة واللغة والوحدة + `PROMPT_VERSION`. أول طالب بيولّد، والباقي بياخد نفس الناتج من الذاكرة بدل ما يدفع نفس التوكنز تاني.
- `POST /api/explain` و`POST /api/quiz` بيقبلوا `regenerate: true` لتجاوز المخزن وإعادة التوليد (وبيكتبوا فوق القديم). الرد بيزوّد حقل `cached` من غير أي تغيير في `markdown` أو `items` أو `engine`.
- `GET /api/lesson-store` إحصائيات (عدد الدروس المخزنة، hits/misses)، و`POST /api/lesson-store/purge` بجسم `{ "key": "..." }` لدرس واحد أو `{}` للكل، محمي بهيدر `x-hakim-secret` اللي قيمته `N8N_SECRET`. لو المتغير مش مضبوط على السيرفر الراوت مقفول (503).
- **تخزين دائم اختياري:** لو `DATABASE_URL` موجود، المخزن بيتكتب في Postgres (Neon أو Supabase أو Render) وبيفضل بعد أي restart أو نوم. من غير `DATABASE_URL` التطبيق بيشتغل في الذاكرة زي الأول. لو الداتابيز وقعت أو الاتصال اتأخر، القراءة والكتابة بيرجعوا للذاكرة في صمت (circuit breaker 60 ثانية) والطلب بيكمل عادي. الجدول بيتعمل تلقائيًا (`CREATE TABLE IF NOT EXISTS`) أول مرة.
- متغيرات التخزين الدائم: `DATABASE_URL` (connection string)، `LESSON_STORE_DRIVER` (`auto` افتراضي: postgres لو فيه DATABASE_URL، وإلا file لو فيه LESSON_STORE_FILE، وإلا memory)، `LESSON_STORE_FILE` (محرك ملف JSON للاستضافة الذاتية والاختبارات)، `LESSON_STORE_TABLE` (افتراضي `lesson_artifacts`)، و`PGSSL_NO_VERIFY=1` لو احتجت تعطيل التحقق من شهادة SSL (مش مستحسن).
- الحجم الأقصى والصلاحية: `LESSON_STORE_MAX` (افتراضي 400 درس في الذاكرة) و`LESSON_STORE_TTL_MIN` (افتراضي 30 يوم، وبيتطبق على الداتابيز كمان عند التنظيف).
- `GEMINI_CACHE=1` بيشغّل context caching صريح للجزء الثابت (system + نص الدرس) في نداءات الشرح والاختبار، بمدة `GEMINI_CACHE_TTL_S` (افتراضي 3600 ثانية). لو إنشاء الكاش فشل أو انتهت صلاحيته، الكود بيرجع لنداء عادي من غير ما يقع.

## الاختبارات

```bash
npm test
```

`test/run.js` بيشغّل السيرفر الحقيقي على محاكي Gemini محلي (`GEMINI_BASE_URL`)، من غير مفتاح ومن غير أي نداء خارجي.

## بنية الكود

- `server.js` — سيرفر Express ومسارات `/api/*`.
- `lib/` — استخراج النص وOCR، تطبيع العربية وفهرس BM25، تقسيم الدروس، تعليمات الذكاء الاصطناعي، وموجّه الموديل.
- `public/` — الواجهة (JavaScript عادي، RTL).

---

# Hakim AI Study — MVP

Upload a PDF book, get a lesson index, simple explanations, a chat grounded in the book, and quizzes that are marked instantly.

Arabic RTL first, English supported. No database, no accounts, no payments: everything lives in session memory on the server.

## What it does

1. **Upload** a PDF (up to 32 MB, up to 400 pages), pick the subject, the grade and the explanation language.
2. **Analysis**: the text layer is extracted with poppler; pages without a text layer are rendered and read with Tesseract OCR (Arabic + English).
3. **Index**: the AI groups the pages into chapters and lessons with real page ranges. If the AI cannot do it, the book is split into equal lessons and the app says so.
4. **Lesson actions**:
   - *Explain to me* — a simple explanation written for the chosen grade, with page references.
   - *Ask Hakim* — a chat answered only from the book's own pages (BM25 retrieval over the extracted pages), with the source pages shown.
   - *Quiz me* — multiple choice, true/false, fill in the blank and short answer, marked instantly, with the correct answer, an explanation, the page reference and a final score.
   - *Lesson summary* — key ideas, definitions, formulas.

## Architecture

```
browser (public/, vanilla JS, RTL)
   |
   |  /api/*  (session cookie, no accounts)
   v
Express server (server.js, Node 20, Docker)
   |-- lib/extract.js   pdftotext / pdftoppm + tesseract OCR
   |-- lib/text.js      Arabic normalisation + BM25 index
   |-- lib/structure.js page map -> chapters/lessons (validated, gap-filled)
   |-- lib/prompts.js   every AI instruction (server-side only)
   |-- lib/ai.js        AI router: n8n webhook first, direct Gemini fallback
   |
   +--> n8n workflow "Hakim AI Study" (webhook -> Gemini -> JSON)   [primary]
   +--> Gemini API directly, same model and prompts                  [fallback]
```

The browser never sees an API key. Sessions are held in a `Map` keyed by an
httpOnly cookie; nothing is written to disk or to any database.

### Why the fallback exists

The n8n instance runs on a free Render plan: it sleeps (roughly 20:00-08:00
Cairo) and cold-starts in about a minute. The backend probes it, wakes it in the
background, and answers through the direct path when n8n is asleep so the app
never looks broken. The footer shows which path answered.

## Environment variables

| Name | Required | Default | Meaning |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | yes | — | Server-side key for the Gemini API |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Model used for every AI action |
| `N8N_WEBHOOK_URL` | no | — | n8n production webhook URL for the pipeline |
| `N8N_SECRET` | no | — | Shared secret sent as `x-hakim-secret` |
| `N8N_HEALTH_URL` | no | — | n8n health endpoint used for the probe |
| `MAX_PAGES` | no | 400 | Pages processed per upload |
| `MAX_OCR_PAGES` | no | 40 | Pages OCR'd per upload |
| `MAX_UPLOAD_MB` | no | 32 | Upload size limit |
| `SESSION_TTL_MIN` | no | 60 | Idle minutes before a session is dropped |
| `MAX_SESSIONS` | no | 8 | Books kept in memory at once |

## Local run

```bash
npm install
GEMINI_API_KEY=... PORT=8080 node server.js
```

Requires `poppler-utils` and `tesseract-ocr` (`tesseract-ocr-ara`, `tesseract-ocr-eng`) on the PATH; the Dockerfile installs them.

## Limits of this MVP

- One book per browser session; a refresh usually keeps it, a server restart or sleep loses it.
- OCR is capped (40 pages) to keep the free 512 MB instance healthy.
- Nothing is stored, so there is no history, no accounts and no sharing links yet.
- Retrieval is lexical (BM25) over the extracted pages; there are no embeddings yet.
