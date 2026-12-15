'use strict';

// Lesson artifact store.
//
// The explanation and the quiz for a lesson depend only on the lesson text and
// on a few request fields (grade, subject, language, unit). They do not depend
// on the file name, the page range or the student. So the key is a hash of the
// cleaned lesson text plus those fields: two students opening the same lesson
// from the same book get the same key and the second one reads what the first
// one generated instead of paying for the same tokens again.
//
// Two layers:
//   L1  an in-memory Map, always on, always the answer when a durable store is
//       missing, misconfigured or down;
//   L2  an optional durable driver (Postgres, or a JSON file for self-hosting)
//       that survives restarts, sleeps and redeploys.
//
// Reads are read-through (L1, then L2) and writes are write-through (L1 at once,
// L2 in the background). Any driver error is swallowed and opens a circuit
// breaker, so a dead database can only cost a cache miss, never a request.
//
// PROMPT_VERSION is part of every key: bump it whenever lib/prompts.js changes
// in a way that should invalidate what is already stored.

const crypto = require('crypto');
const { normalize } = require('./text');
const drivers = require('./store-drivers');

const PROMPT_VERSION = '2026-12-15.2';
const MAX_ENTRIES = Number(process.env.LESSON_STORE_MAX) || 400;
const TTL_MS = (Number(process.env.LESSON_STORE_TTL_MIN) || 60 * 24 * 30) * 60 * 1000;
const READ_TIMEOUT_MS = Number(process.env.LESSON_STORE_READ_TIMEOUT_MS) || 1500;

// key -> { key, kind, value, engine, createdAt, usedAt, hits }
const memory = new Map();
const stats = { hits: 0, misses: 0, writes: 0, evictions: 0, purges: 0, durableHits: 0, durableWrites: 0, durableErrors: 0 };

const driver = drivers.create({ ttlMs: TTL_MS });
const breaker = { failures: 0, openUntil: 0 };

function driverUsable() {
  return Boolean(driver) && Date.now() >= breaker.openUntil;
}

function driverFailed(err) {
  stats.durableErrors += 1;
  breaker.failures += 1;
  if (breaker.failures >= 3) {
    breaker.openUntil = Date.now() + 60 * 1000;
    breaker.failures = 0;
    console.error('lesson store: durable driver paused for 60s:', err && err.message);
  }
}

function driverOk() {
  breaker.failures = 0;
}

async function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}: timeout`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function lessonKey({ text, grade, subject, lang, unit, kind }) {
  const h = crypto.createHash('sha256');
  for (const part of [PROMPT_VERSION, kind, lang, grade, subject, unit]) {
    h.update(String(part || ''));
    h.update('\u0000');
  }
  h.update(normalize(text));
  return h.digest('hex');
}

function fresh(entry) {
  return entry && Date.now() - entry.createdAt <= TTL_MS;
}

function remember(key, entry) {
  memory.delete(key);
  memory.set(key, entry);
  while (memory.size > MAX_ENTRIES) {
    memory.delete(memory.keys().next().value);
    stats.evictions += 1;
  }
}

async function get(key) {
  const entry = memory.get(key);
  if (entry) {
    if (!fresh(entry)) {
      memory.delete(key);
      stats.evictions += 1;
    } else {
      memory.delete(key);
      entry.usedAt = Date.now();
      entry.hits += 1;
      memory.set(key, entry);
      stats.hits += 1;
      return entry;
    }
  }

  if (driverUsable()) {
    try {
      const stored = await withTimeout(driver.get(key), READ_TIMEOUT_MS, 'lesson store');
      driverOk();
      if (stored && fresh(stored)) {
        stats.durableHits += 1;
        stats.hits += 1;
        const warmed = { ...stored, hits: (stored.hits || 0) + 1, usedAt: Date.now() };
        remember(key, warmed);
        return warmed;
      }
    } catch (err) {
      driverFailed(err);
    }
  }

  stats.misses += 1;
  return null;
}

function set(key, { kind, value, engine }) {
  const now = Date.now();
  const entry = { key, kind, value, engine: engine || null, createdAt: now, usedAt: now, hits: 0 };
  remember(key, entry);
  stats.writes += 1;
  if (driverUsable()) {
    stats.durableWrites += 1;
    Promise.resolve()
      .then(() => driver.set(key, entry))
      .then(driverOk)
      .catch(driverFailed);
  }
}

async function purge(key) {
  const had = memory.delete(key);
  if (had) stats.purges += 1;
  if (driverUsable()) {
    try {
      const removed = await withTimeout(driver.purge(key), READ_TIMEOUT_MS, 'lesson store');
      driverOk();
      return Boolean(had || removed);
    } catch (err) {
      driverFailed(err);
    }
  }
  return had;
}

async function purgeAll() {
  const n = memory.size;
  memory.clear();
  stats.purges += n;
  if (driverUsable()) {
    try {
      const removed = await withTimeout(driver.purgeAll(), READ_TIMEOUT_MS, 'lesson store');
      driverOk();
      return Math.max(n, removed || 0);
    } catch (err) {
      driverFailed(err);
    }
  }
  return n;
}

function sweep() {
  const now = Date.now();
  let n = 0;
  for (const [key, entry] of memory) {
    if (now - entry.createdAt > TTL_MS) {
      memory.delete(key);
      n += 1;
    }
  }
  stats.evictions += n;
  return n;
}

function info() {
  const kinds = {};
  for (const entry of memory.values()) kinds[entry.kind] = (kinds[entry.kind] || 0) + 1;
  return {
    enabled: true,
    promptVersion: PROMPT_VERSION,
    entries: memory.size,
    maxEntries: MAX_ENTRIES,
    ttlMinutes: Math.round(TTL_MS / 60000),
    kinds,
    durable: {
      driver: driver ? driver.name : 'memory',
      healthy: driverUsable(),
      pausedUntil: breaker.openUntil || null,
      detail: driver ? driver.info() : null,
    },
    stats: { ...stats },
  };
}

setInterval(sweep, 10 * 60 * 1000).unref();

module.exports = { lessonKey, get, set, purge, purgeAll, sweep, info, PROMPT_VERSION };
