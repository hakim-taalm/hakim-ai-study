'use strict';

// Durable backends for lib/store.js.
//
// create() returns null (memory only), a JSON-file driver (self-hosting, and the
// way the restart test exercises this code without a database) or a Postgres
// driver (Neon, Supabase, Render Postgres: anything that speaks Postgres).
//
// Every driver is best-effort: the caller swallows errors and falls back to
// memory, so nothing here may throw on import or at startup.

const fs = require('fs');
const path = require('path');

const TABLE_RE = /^[a-z_][a-z0-9_]*$/;

/* ---------------------------------- file ---------------------------------- */

function fileDriver(file, ttlMs) {
  const target = path.resolve(file);
  let data = {};
  try {
    const raw = fs.readFileSync(target, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') data = parsed;
  } catch (e) {
    data = {};
  }
  let writing = null;
  let pending = false;

  function flush() {
    pending = false;
    const tmp = `${target}.tmp`;
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(tmp, JSON.stringify(data));
      fs.renameSync(tmp, target);
    } catch (e) {
      console.error('lesson store file write failed:', e.message);
    }
  }

  return {
    name: 'file',
    async get(key) {
      const entry = data[key];
      return entry && entry.createdAt && Date.now() - entry.createdAt <= ttlMs ? entry : null;
    },
    async set(key, entry) {
      data[key] = entry;
      if (!pending) {
        pending = true;
        writing = setImmediate(flush);
      }
      return true;
    },
    async purge(key) {
      const had = Boolean(data[key]);
      delete data[key];
      flush();
      return had;
    },
    async purgeAll() {
      const n = Object.keys(data).length;
      data = {};
      flush();
      return n;
    },
    info() {
      return { file: target, entries: Object.keys(data).length, pendingWrite: Boolean(writing && pending) };
    },
  };
}

/* -------------------------------- postgres -------------------------------- */

function pgDriver(connectionString, ttlMs) {
  let pg;
  try {
    pg = require('pg');
  } catch (e) {
    console.error('lesson store: pg is not installed, staying in memory');
    return null;
  }
  const table = TABLE_RE.test(String(process.env.LESSON_STORE_TABLE || ''))
    ? process.env.LESSON_STORE_TABLE
    : 'lesson_artifacts';
  const local = /(^|@)(localhost|127\.0\.0\.1)/.test(connectionString);
  const pool = new pg.Pool({
    connectionString,
    max: Number(process.env.LESSON_STORE_POOL_MAX) || 2,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    statement_timeout: 5000,
    query_timeout: 5000,
    ssl: local ? false : process.env.PGSSL_NO_VERIFY === '1' ? { rejectUnauthorized: false } : true,
  });
  pool.on('error', (err) => console.error('lesson store pg pool error:', err.message));

  let schemaReady = null;
  function ensureSchema() {
    if (!schemaReady) {
      schemaReady = (async () => {
        await pool.query(
          `CREATE TABLE IF NOT EXISTS ${table} (
             key text PRIMARY KEY,
             kind text NOT NULL,
             engine text,
             value jsonb NOT NULL,
             created_at timestamptz NOT NULL DEFAULT now(),
             used_at timestamptz NOT NULL DEFAULT now(),
             hits integer NOT NULL DEFAULT 0
           )`
        );
        await pool.query(`CREATE INDEX IF NOT EXISTS ${table}_created_idx ON ${table} (created_at)`);
        await pool.query(`DELETE FROM ${table} WHERE created_at < $1`, [new Date(Date.now() - ttlMs)]);
        return true;
      })().catch((err) => {
        schemaReady = null;
        throw err;
      });
    }
    return schemaReady;
  }

  return {
    name: 'postgres',
    async get(key) {
      await ensureSchema();
      const { rows } = await pool.query(
        `SELECT kind, engine, value, created_at, used_at, hits FROM ${table} WHERE key = $1 AND created_at > $2`,
        [key, new Date(Date.now() - ttlMs)]
      );
      if (!rows.length) return null;
      const row = rows[0];
      return {
        key,
        kind: row.kind,
        engine: row.engine,
        value: row.value,
        createdAt: new Date(row.created_at).getTime(),
        usedAt: new Date(row.used_at).getTime(),
        hits: Number(row.hits) || 0,
      };
    },
    async set(key, entry) {
      await ensureSchema();
      await pool.query(
        `INSERT INTO ${table} (key, kind, engine, value, created_at, used_at, hits)
         VALUES ($1, $2, $3, $4::jsonb, to_timestamp($5 / 1000.0), to_timestamp($6 / 1000.0), $7)
         ON CONFLICT (key) DO UPDATE SET
           kind = EXCLUDED.kind,
           engine = EXCLUDED.engine,
           value = EXCLUDED.value,
           created_at = EXCLUDED.created_at,
           used_at = EXCLUDED.used_at,
           hits = 0`,
        [key, entry.kind, entry.engine, JSON.stringify(entry.value), entry.createdAt, entry.usedAt, entry.hits || 0]
      );
      return true;
    },
    async purge(key) {
      await ensureSchema();
      const res = await pool.query(`DELETE FROM ${table} WHERE key = $1`, [key]);
      return res.rowCount > 0;
    },
    async purgeAll() {
      await ensureSchema();
      const res = await pool.query(`DELETE FROM ${table}`);
      return res.rowCount || 0;
    },
    async close() {
      await pool.end().catch(() => {});
    },
    info() {
      return { driver: 'postgres', table };
    },
  };
}

/* --------------------------------- create --------------------------------- */

function create({ ttlMs }) {
  const mode = String(process.env.LESSON_STORE_DRIVER || 'auto').toLowerCase();
  try {
    if (mode === 'memory' || mode === 'none' || mode === 'off') return null;
    if (mode === 'file') return process.env.LESSON_STORE_FILE ? fileDriver(process.env.LESSON_STORE_FILE, ttlMs) : null;
    if (mode === 'postgres' || mode === 'pg') {
      return process.env.DATABASE_URL ? pgDriver(process.env.DATABASE_URL, ttlMs) : null;
    }
    // auto
    if (process.env.DATABASE_URL) return pgDriver(process.env.DATABASE_URL, ttlMs);
    if (process.env.LESSON_STORE_FILE) return fileDriver(process.env.LESSON_STORE_FILE, ttlMs);
    return null;
  } catch (err) {
    console.error('lesson store: durable driver disabled:', err.message);
    return null;
  }
}

module.exports = { create };
