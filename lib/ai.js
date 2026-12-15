'use strict';

// AI router.
//
// Primary path: the n8n workflow "Hakim AI Study" (webhook -> Gemini -> JSON),
// which is where the spec puts content analysis and generation.
// Fallback: a direct server-side call to the same model when n8n is asleep or
// slow (the free n8n instance sleeps ~20:00-08:00 Cairo and cold-starts in
// about a minute). Both paths keep the API key server-side; the browser never
// sees it. The response tells the UI which path answered.

const crypto = require('crypto');

const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
// Fallbacks used when the preferred model is overloaded (Gemini returns 503
// "high demand" often enough on the free tier that it must be handled).
//
// Order comes from a measured pass on the free tier (Arabic lesson explanation
// and a 5-question quiz JSON schema, on a real lecture): the models below
// answered in 2-4 s with valid JSON, Arabic that follows the lesson, and page
// citations. The "thinking" models (3.5/3.6/3.7-flash, gemini-flash-latest,
// 3.8-flash) are deliberately absent: on the free tier they spend the whole
// output budget on internal reasoning, return empty or truncated text, and
// take 40-60 s, and they reject thinkingBudget:0. gemma-4-31b-it returns 503.
// Every model here accepts the same request body, so nothing else changes.
const GEMINI_FALLBACKS = (
  process.env.GEMINI_FALLBACKS ||
  'gemini-3.1-flash-lite,gemini-3.1-flash-lite-preview,gemini-flash-lite-latest'
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
// Overridable so the test suite can point the router at a local mock server.
const GEMINI_BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta';
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || '';
const N8N_SECRET = process.env.N8N_SECRET || '';
const N8N_HEALTH_URL = process.env.N8N_HEALTH_URL || '';

const stats = {
  n8n: 0,
  direct: 0,
  errors: 0,
  lastEngine: null,
  // Token accounting from usageMetadata, so the running cost of the app can be
  // read from /api/health without a separate billing console.
  tokens: { prompt: 0, candidates: 0, thoughts: 0, cached: 0 },
};

// Explicit context caching for the part of a prompt that never changes for a
// lesson (the system instruction + the lesson text). Off unless GEMINI_CACHE=1:
// the app already generates a lesson's explanation and quiz once and stores
// them (lib/store.js), so the cache only pays when the same lesson is generated
// again inside the cache lifetime. Every failure path falls back to a normal
// call, so a broken or expired cache can never take a request down.
const CACHE_ENABLED = /^(1|true|yes|on)$/i.test(String(process.env.GEMINI_CACHE || ''));
const CACHE_TTL_S = Math.max(60, Number(process.env.GEMINI_CACHE_TTL_S) || 3600);
const cacheState = new Map(); // lesson key -> { name, model, expiresAt, blockedUntil }
const cacheStats = { created: 0, reused: 0, expired: 0, failures: 0, skipped: 0, fallbacks: 0 };

let n8nState = { up: null, checkedAt: 0 };
const N8N_PROBE_TTL_MS = 90 * 1000;
const N8N_DOWN_TTL_MS = 3 * 60 * 1000;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withTimeout(promiseFactory, ms, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await promiseFactory(controller.signal);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(`${label}: انتهت مهلة الانتظار`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------- Gemini -------------------------------- */

function geminiBody({ system, user, schema, maxTokens, temperature }) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      temperature: typeof temperature === 'number' ? temperature : 0.35,
      maxOutputTokens: maxTokens || 2048,
    },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (schema) {
    body.generationConfig.responseMimeType = 'application/json';
    body.generationConfig.responseSchema = schema;
  }
  return body;
}

function readUsage(payload) {
  const u = (payload && payload.usageMetadata) || {};
  return {
    prompt: Number(u.promptTokenCount) || 0,
    candidates: Number(u.candidatesTokenCount) || 0,
    thoughts: Number(u.thoughtsTokenCount) || 0,
    cached: Number(u.cachedContentTokenCount) || 0,
  };
}

function addUsage(usage) {
  if (!usage) return;
  stats.tokens.prompt += usage.prompt || 0;
  stats.tokens.candidates += usage.candidates || 0;
  stats.tokens.thoughts += usage.thoughts || 0;
  stats.tokens.cached += usage.cached || 0;
}

function readGeminiText(payload) {
  const candidates = payload && payload.candidates;
  if (!candidates || !candidates.length) {
    const reason = payload && payload.promptFeedback && payload.promptFeedback.blockReason;
    throw new Error(reason ? `رفض النموذج الطلب (${reason})` : 'لم يرجع النموذج أي نتيجة');
  }
  const cand = candidates[0];
  const parts = (cand.content && cand.content.parts) || [];
  const text = parts
    .filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) {
    const finish = cand.finishReason || 'UNKNOWN';
    throw new Error(`لم يرجع النموذج نصًا (${finish})`);
  }
  return text;
}

async function callGeminiOnce(model, args, timeoutMs) {
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`;
  const res = await withTimeout(
    (signal) =>
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
        body: JSON.stringify(geminiBody(args)),
        signal,
      }),
    timeoutMs,
    'Gemini'
  );
  const text = await res.text();
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch (e) {
    throw new Error('رد غير مفهوم من نموذج الذكاء الاصطناعي');
  }
  if (!res.ok) {
    const detail = (payload.error && payload.error.message) || `HTTP ${res.status}`;
    const err = new Error(detail);
    err.status = res.status;
    err.retryable = res.status === 429 || res.status >= 500;
    throw err;
  }
  addUsage(readUsage(payload));
  return readGeminiText(payload);
}

/* ---------------------------- explicit caching ---------------------------- */

async function createCache(model, { system, text }) {
  const body = {
    model: `models/${model}`,
    contents: [{ role: 'user', parts: [{ text }] }],
    ttl: `${CACHE_TTL_S}s`,
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const res = await withTimeout(
    (signal) =>
      fetch(`${GEMINI_BASE}/cachedContents`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
        body: JSON.stringify(body),
        signal,
      }),
    20000,
    'Gemini cache'
  );
  const raw = await res.text();
  let payload = null;
  try {
    payload = JSON.parse(raw);
  } catch (e) {}
  if (!res.ok || !payload || !payload.name) {
    const detail = (payload && payload.error && payload.error.message) || `HTTP ${res.status}`;
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return payload.name;
}

// Returns a cache name, or null when caching is not usable for this lesson.
async function ensureCache(model, parts) {
  const now = Date.now();
  const state = cacheState.get(parts.key);
  if (state) {
    if (state.name && state.expiresAt > now + 30000) {
      cacheStats.reused += 1;
      return state.name;
    }
    if (state.name) cacheStats.expired += 1;
    if (state.blockedUntil > now) {
      cacheStats.skipped += 1;
      return null;
    }
  }
  try {
    const name = await createCache(model, parts);
    cacheStats.created += 1;
    cacheState.set(parts.key, { name, model, expiresAt: now + CACHE_TTL_S * 1000, blockedUntil: 0 });
    return name;
  } catch (err) {
    // Too small, unsupported, quota, network: stop trying for this lesson for a
    // while and answer normally.
    cacheStats.failures += 1;
    cacheState.set(parts.key, { name: null, model, expiresAt: 0, blockedUntil: now + 30 * 60 * 1000 });
    console.error('gemini cache create failed:', err.message);
    return null;
  }
}

function dropCache(key) {
  const state = cacheState.get(key);
  if (!state) return;
  cacheState.set(key, { ...state, name: null, expiresAt: 0 });
  cacheStats.fallbacks += 1;
}

async function callCachedOnce(model, args, cacheName, timeoutMs) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: args.user }] }],
    generationConfig: {
      temperature: typeof args.temperature === 'number' ? args.temperature : 0.35,
      maxOutputTokens: args.maxTokens || 2048,
    },
    cachedContent: cacheName,
  };
  if (args.schema) {
    body.generationConfig.responseMimeType = 'application/json';
    body.generationConfig.responseSchema = args.schema;
  }
  const res = await withTimeout(
    (signal) =>
      fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
        body: JSON.stringify(body),
        signal,
      }),
    timeoutMs,
    'Gemini'
  );
  const text = await res.text();
  let payload = null;
  try {
    payload = JSON.parse(text);
  } catch (e) {
    throw new Error('رد غير مفهوم من نموذج الذكاء الاصطناعي');
  }
  if (!res.ok) {
    const detail = (payload.error && payload.error.message) || `HTTP ${res.status}`;
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  addUsage(readUsage(payload));
  return readGeminiText(payload);
}

async function callGemini(args, { timeoutMs = 60000 } = {}) {
  if (!GEMINI_KEY) throw new Error('مفتاح الذكاء الاصطناعي غير مضبوط على الخادم');
  const models = [GEMINI_MODEL, ...GEMINI_FALLBACKS].filter((m, i, all) => m && all.indexOf(m) === i);
  let lastErr;
  for (const model of models) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await callGeminiOnce(model, args, timeoutMs);
      } catch (err) {
        lastErr = err;
        const transient = err.retryable || /مهلة|fetch failed|network|high demand|overloaded/i.test(err.message);
        if (!transient) throw err;
        if (attempt < 2) await sleep(1200 * (attempt + 1));
      }
    }
  }
  throw lastErr || new Error('فشل الاتصال بالنموذج');
}

/* --------------------------------- n8n --------------------------------- */

async function probeN8n() {
  if (!N8N_WEBHOOK_URL) return false;
  const now = Date.now();
  if (n8nState.up !== null && now - n8nState.checkedAt < N8N_PROBE_TTL_MS) return n8nState.up;
  if (!N8N_HEALTH_URL) {
    n8nState = { up: true, checkedAt: now };
    return true;
  }
  try {
    const res = await withTimeout((signal) => fetch(N8N_HEALTH_URL, { signal }), 4000, 'n8n');
    n8nState = { up: res.ok, checkedAt: now };
    return res.ok;
  } catch (err) {
    n8nState = { up: false, checkedAt: now };
    return false;
  }
}

function warmN8n() {
  if (!N8N_HEALTH_URL) return;
  // Fire and forget: a sleeping free instance takes ~1 minute to wake.
  fetch(N8N_HEALTH_URL).then(
    () => {
      n8nState = { up: true, checkedAt: Date.now() };
    },
    () => {}
  );
}

async function callN8n(args, action, { timeoutMs = 90000 } = {}) {
  if (!N8N_WEBHOOK_URL) throw new Error('n8n غير مضبوط');
  const res = await withTimeout(
    (signal) =>
      fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-hakim-secret': N8N_SECRET },
        body: JSON.stringify({ action, model: GEMINI_MODEL, ...args }),
        signal,
      }),
    timeoutMs,
    'n8n'
  );
  const raw = await res.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (e) {
    throw new Error('رد غير مفهوم من n8n');
  }
  if (!res.ok || !payload.ok) {
    throw new Error((payload && payload.error) || `n8n HTTP ${res.status}`);
  }
  if (!payload.text) throw new Error('n8n لم يرجع نصًا');
  return payload.text;
}

/* ------------------------------- Router -------------------------------- */

async function generate(action, args) {
  const wantsN8n = Boolean(N8N_WEBHOOK_URL);
  if (wantsN8n) {
    const up = await probeN8n();
    if (up) {
      try {
        const text = await callN8n(args, action);
        stats.n8n += 1;
        stats.lastEngine = 'n8n';
        return { text, engine: 'n8n' };
      } catch (err) {
        stats.errors += 1;
        n8nState = { up: false, checkedAt: Date.now() + N8N_DOWN_TTL_MS };
      }
    } else {
      warmN8n();
    }
  }
  const text = await callGemini(args);
  stats.direct += 1;
  stats.lastEngine = 'direct';
  return { text, engine: 'direct' };
}

// Generate with the lesson's fixed part served from an explicit Gemini cache.
// `parts` = { key, system, text (cached body), head (the instruction that stays
// in the request) }. Anything unexpected falls back to the normal router.
async function generateWithCache(action, args, parts) {
  if (!CACHE_ENABLED || !parts || !parts.key || !parts.text || !GEMINI_KEY) {
    return generate(action, args);
  }
  // The cache is keyed on the cached content itself, not on the artifact: the
  // explanation and the quiz of one lesson share the exact same system
  // instruction and lesson text, so the second one reads the first one's cache.
  const cacheKey = crypto
    .createHash('sha256')
    .update(String(parts.system || ''))
    .update('\u0000')
    .update(String(parts.text || ''))
    .digest('hex');
  const name = await ensureCache(GEMINI_MODEL, { ...parts, key: cacheKey });
  if (!name) return generate(action, args);
  try {
    const text = await callCachedOnce(GEMINI_MODEL, { ...args, user: parts.head }, name, 60000);
    stats.direct += 1;
    stats.lastEngine = 'direct-cached';
    return { text, engine: 'direct', cached: true };
  } catch (err) {
    dropCache(cacheKey);
    console.error('cached generateContent failed, falling back:', err.message);
    return generate(action, args);
  }
}

function cacheInfo() {
  return { enabled: CACHE_ENABLED, ttlSeconds: CACHE_TTL_S, lessons: cacheState.size, stats: { ...cacheStats } };
}

function parseJson(text) {
  if (!text) throw new Error('رد فارغ');
  let s = String(text).trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.search(/[[{]/);
  if (start > 0) s = s.slice(start);
  const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  if (end !== -1) s = s.slice(0, end + 1);
  return JSON.parse(s);
}

function engineInfo() {
  return {
    n8nConfigured: Boolean(N8N_WEBHOOK_URL),
    n8nAwake: n8nState.up,
    model: GEMINI_MODEL,
    stats,
    cache: cacheInfo(),
  };
}

module.exports = { generate, generateWithCache, parseJson, engineInfo, cacheInfo, GEMINI_MODEL };
