'use strict';

// Local test suite for the lesson store and the Gemini context cache.
// Runs the real server against a mock Gemini endpoint (GEMINI_BASE_URL), so no
// API key and no network call to Google are needed.

const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const MOCK_PORT = 8799;
const APP_PORT = 8099;

let failures = 0;
function check(name, cond, extra) {
  if (cond) {
    console.log('ok   -', name);
  } else {
    failures += 1;
    console.log('FAIL -', name, extra === undefined ? '' : JSON.stringify(extra));
  }
}

/* ------------------------------- mock Gemini ------------------------------- */

const mock = { calls: [], caches: 0, failCached: false, failCacheCreate: false };

const quizJson = JSON.stringify({
  questions: [
    { type: 'mcq', question: 'س١', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', explanation: 'لأن أ صحيحة', page: 2 },
    { type: 'mcq', question: 'س٢', options: ['أ', 'ب', 'ج', 'د'], answer: 'ب', explanation: 'لأن ب صحيحة', page: 3 },
    { type: 'tf', question: 'س٣', answer: 'صح', explanation: 'صحيحة', page: 4 },
    { type: 'fill', question: 'س٤ ____', answer: 'كلمة', explanation: 'الكلمة الناقصة', page: 5 },
  ],
});

function mockServer() {
  return http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let parsed = {};
      try {
        parsed = JSON.parse(body || '{}');
      } catch (e) {}
      mock.calls.push({ url: req.url, body: parsed });
      const send = (code, obj) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      if (req.url.includes('/cachedContents')) {
        if (mock.failCacheCreate) return send(400, { error: { message: 'too small to cache' } });
        mock.caches += 1;
        return send(200, { name: `cachedContents/mock-${mock.caches}`, model: parsed.model });
      }
      if (req.url.includes(':generateContent')) {
        if (parsed.cachedContent && mock.failCached) {
          return send(403, { error: { message: 'CachedContent not found' } });
        }
        const wantsJson = parsed.generationConfig && parsed.generationConfig.responseMimeType === 'application/json';
        const text = wantsJson ? quizJson : '## الفكرة الكبيرة\nشرح تجريبي للدرس.';
        return send(200, {
          candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
          usageMetadata: {
            promptTokenCount: 100,
            candidatesTokenCount: 50,
            cachedContentTokenCount: parsed.cachedContent ? 80 : 0,
          },
        });
      }
      send(404, { error: { message: 'not found' } });
    });
  });
}

/* -------------------------------- app runner ------------------------------- */

function startApp(extraEnv) {
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      GEMINI_API_KEY: 'test-key',
      GEMINI_BASE_URL: `http://127.0.0.1:${MOCK_PORT}/v1beta`,
      N8N_WEBHOOK_URL: '',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', (d) => process.stderr.write('[app] ' + d));
  return child;
}

async function waitUp(url) {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('app did not start');
}

const lessonPages = [];
for (let n = 1; n <= 8; n++) {
  lessonPages.push({
    n,
    text: `صفحة ${n}. هذا نص درس تجريبي في علم العروض يشرح المقاطع والتفعيلات والزحافات والعلل، ويكرر الجملة ليكون النص طويلًا بما يكفي لبناء اختبار منه. `.repeat(4),
  });
}
const basePayload = {
  pages: lessonPages,
  lesson: { startPage: 1, endPage: 8 },
  lang: 'ar',
  grade: 'g9',
  bookTitle: 'محاضرات في علم العروض',
  lessonTitle: 'المقاطع العروضية',
  subject: 'اللغة العربية',
};

async function post(p, body, headers) {
  const r = await fetch(`http://127.0.0.1:${APP_PORT}${p}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(headers || {}) },
    body: JSON.stringify(body || {}),
  });
  return { status: r.status, json: await r.json() };
}
async function get(p) {
  const r = await fetch(`http://127.0.0.1:${APP_PORT}${p}`);
  return { status: r.status, json: await r.json() };
}
const genCalls = () => mock.calls.filter((c) => c.url.includes(':generateContent'));

async function main() {
  const server = mockServer();
  await new Promise((r) => server.listen(MOCK_PORT, '127.0.0.1', r));

  /* -------- A: lesson store, no explicit cache -------- */
  let app = startApp({ N8N_SECRET: '' });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);

  let r = await post('/api/explain', basePayload);
  check('explain first call is generated', r.status === 200 && r.json.cached === false && typeof r.json.markdown === 'string', r.json);
  check('explain keeps engine field', typeof r.json.engine === 'string', r.json);
  const afterFirst = genCalls().length;

  r = await post('/api/explain', basePayload);
  check('explain second call served from store', r.status === 200 && r.json.cached === true, r.json);
  check('second explain made no model call', genCalls().length === afterFirst, genCalls().length);

  r = await post('/api/explain', { ...basePayload, regenerate: true });
  check('regenerate bypasses the store', r.status === 200 && r.json.cached === false, r.json);
  check('regenerate made a model call', genCalls().length === afterFirst + 1, genCalls().length);

  r = await post('/api/explain', { ...basePayload, grade: 'g10' });
  check('different grade is a different key', r.json.cached === false, r.json);

  r = await post('/api/quiz', basePayload);
  check('quiz first call generated', r.status === 200 && r.json.cached === false && Array.isArray(r.json.items) && r.json.items.length >= 3, r.json);
  const afterQuiz = genCalls().length;
  r = await post('/api/quiz', basePayload);
  check('quiz second call served from store', r.json.cached === true && Array.isArray(r.json.items), r.json);
  check('quiz cached call made no model call', genCalls().length === afterQuiz, genCalls().length);

  r = await get('/api/lesson-store');
  check('store reports entries', r.status === 200 && r.json.entries >= 3, r.json);
  check('store reports hits', r.json.stats && r.json.stats.hits >= 2, r.json.stats);

  r = await post('/api/lesson-store/purge', {});
  check('purge is closed when no secret is configured', r.status === 503, r.status);

  // Same lesson text but different words must not collide.
  const otherPages = lessonPages.map((p) => ({ ...p, text: p.text + ' نص مختلف تمامًا.' }));
  r = await post('/api/explain', { ...basePayload, pages: otherPages });
  check('edited lesson text is a new key', r.json.cached === false, r.json);

  app.kill();

  /* -------- B: purge with the shared secret -------- */
  app = startApp({ N8N_SECRET: 'test-secret' });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);
  await post('/api/explain', basePayload);
  r = await post('/api/lesson-store/purge', {});
  check('purge without header is refused', r.status === 403, r.status);
  r = await post('/api/lesson-store/purge', {}, { 'x-hakim-secret': 'test-secret' });
  check('purge with header clears the store', r.status === 200 && r.json.removed >= 1, r.json);
  app.kill();

  /* -------- C: explicit context cache -------- */
  mock.calls = [];
  mock.caches = 0;
  mock.failCached = false;
  app = startApp({ GEMINI_CACHE: '1', N8N_SECRET: '' });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);

  r = await post('/api/explain', basePayload);
  check('cached path still returns markdown', r.status === 200 && typeof r.json.markdown === 'string', r.json);
  check('a cache was created', mock.calls.some((c) => c.url.includes('/cachedContents')), mock.calls.map((c) => c.url));
  const cachedCall = genCalls().find((c) => c.body.cachedContent);
  check('generateContent used the cache', Boolean(cachedCall));
  check('cached request carries the instruction, not the lesson text', cachedCall && !cachedCall.body.contents[0].parts[0].text.includes('هذا نص درس تجريبي'), cachedCall && cachedCall.body.contents[0].parts[0].text.slice(0, 80));

  const cachesBefore = mock.caches;
  r = await post('/api/quiz', basePayload);
  check('quiz reuses the same cache', mock.caches === cachesBefore && Boolean(genCalls().find((c) => c.body.cachedContent && c.body.generationConfig.responseMimeType === 'application/json')), mock.caches);

  // Now make the cached call fail: the app must fall back and still answer.
  mock.failCached = true;
  const before = genCalls().length;
  r = await post('/api/explain', { ...basePayload, regenerate: true });
  check('expired cache falls back to a normal call', r.status === 200 && typeof r.json.markdown === 'string', r.json);
  check('fallback reached the model', genCalls().length > before, genCalls().length);
  app.kill();

  /* -------- D: cache creation failure is harmless -------- */
  mock.calls = [];
  mock.failCacheCreate = true;
  mock.failCached = false;
  app = startApp({ GEMINI_CACHE: '1', N8N_SECRET: '' });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);
  r = await post('/api/explain', basePayload);
  check('cache create failure still answers', r.status === 200 && typeof r.json.markdown === 'string', r.json);
  check('no cachedContent sent after a failed create', !genCalls().some((c) => c.body.cachedContent), genCalls().map((c) => c.body.cachedContent));
  app.kill();

  /* -------- E: the store survives a restart (file driver) -------- */
  const storeFile = '/tmp/hakim-lesson-store-test.json';
  try {
    require('fs').unlinkSync(storeFile);
  } catch (e) {}
  mock.calls = [];
  app = startApp({ LESSON_STORE_DRIVER: 'file', LESSON_STORE_FILE: storeFile });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);
  r = await post('/api/explain', basePayload);
  check('file driver: first call generated', r.status === 200 && r.json.cached === false, r.json);
  const beforeRestart = genCalls().length;
  r = await get('/api/lesson-store');
  check('file driver is reported as durable', r.json.durable && r.json.durable.driver === 'file', r.json.durable);
  app.kill();
  await new Promise((res) => setTimeout(res, 400));

  app = startApp({ LESSON_STORE_DRIVER: 'file', LESSON_STORE_FILE: storeFile });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);
  r = await post('/api/explain', basePayload);
  check('after a restart the lesson is still stored', r.status === 200 && r.json.cached === true, r.json);
  check('after a restart no model call was made', genCalls().length === beforeRestart, genCalls().length);
  r = await get('/api/lesson-store');
  check('durable hit is counted', r.json.stats && r.json.stats.durableHits >= 1, r.json.stats);
  app.kill();
  await new Promise((res) => setTimeout(res, 400));

  /* -------- F: a broken database falls back to memory -------- */
  mock.calls = [];
  app = startApp({
    LESSON_STORE_DRIVER: 'postgres',
    DATABASE_URL: 'postgres://user:secret@127.0.0.1:59999/nothing',
  });
  await waitUp(`http://127.0.0.1:${APP_PORT}/api/health`);
  r = await post('/api/explain', basePayload);
  check('unreachable database still answers', r.status === 200 && typeof r.json.markdown === 'string', r.json);
  const beforeBroken = genCalls().length;
  r = await post('/api/explain', basePayload);
  check('memory layer still serves after a database failure', r.json.cached === true, r.json);
  check('no extra model call when the database is down', genCalls().length === beforeBroken, genCalls().length);
  r = await get('/api/lesson-store');
  check('driver reports itself unhealthy', r.json.durable && r.json.durable.driver === 'postgres' && r.json.stats.durableErrors >= 1, r.json.durable);
  app.kill();
  await new Promise((res) => setTimeout(res, 400));

  server.close();
  console.log(failures === 0 ? '\nALL PASSED' : `\n${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
