'use strict';

// AI router.
//
// Primary path: the n8n workflow "Hakim AI Study" (webhook -> Gemini -> JSON),
// which is where the spec puts content analysis and generation.
// Fallback: a direct server-side call to the same model when n8n is asleep or
// slow (the free n8n instance sleeps ~20:00-08:00 Cairo and cold-starts in
// about a minute). Both paths keep the API key server-side; the browser never
// sees it. The response tells the UI which path answered.

const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || '';
const N8N_SECRET = process.env.N8N_SECRET || '';
const N8N_HEALTH_URL = process.env.N8N_HEALTH_URL || '';

const stats = { n8n: 0, direct: 0, errors: 0, lastEngine: null };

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

async function callGemini(args, { timeoutMs = 60000 } = {}) {
  if (!GEMINI_KEY) throw new Error('مفتاح الذكاء الاصطناعي غير مضبوط على الخادم');
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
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
        const msg = (payload.error && payload.error.message) || `HTTP ${res.status}`;
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await sleep(1500);
          lastErr = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }
      return readGeminiText(payload);
    } catch (err) {
      lastErr = err;
      if (attempt === 0 && /مهلة|fetch failed|network/i.test(err.message)) {
        await sleep(800);
        continue;
      }
      throw err;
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
  };
}

module.exports = { generate, parseJson, engineInfo, GEMINI_MODEL };
