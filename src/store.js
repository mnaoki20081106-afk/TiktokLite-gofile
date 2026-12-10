// Postgres-backed store for published sites. Falls back to an in-memory
// store (dev/test) when DATABASE_URL is not set.

import pg from 'pg';
import crypto from 'node:crypto';

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL || '';
const hasDb = !!DATABASE_URL;

const pool = hasDb
  ? new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } })
  : null;

let ready = false;
async function init() {
  if (!hasDb || ready) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      redirect_url TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL
    )
  `);
  ready = true;
}

const mem = [];

function rowToSite(r) {
  return { id: r.id, code: r.code, redirectUrl: r.redirect_url, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) };
}

export function parseGofileCode(input) {
  const s = String(input || '').trim();
  const url = s.match(/gofile\.io\/d\/([A-Za-z0-9-]{4,})/i);
  if (url) return url[1];
  const bare = s.match(/^([A-Za-z0-9-]{4,})$/);
  return bare ? bare[1] : '';
}

export async function listSites() {
  if (!hasDb) return mem.slice().sort((a, b) => b.createdAt - a.createdAt);
  await init();
  const { rows } = await pool.query('SELECT * FROM sites ORDER BY created_at DESC');
  return rows.map(rowToSite);
}

export async function getSite(id) {
  if (!hasDb) return mem.find((s) => s.id === id) || null;
  await init();
  const { rows } = await pool.query('SELECT * FROM sites WHERE id = $1', [id]);
  return rows[0] ? rowToSite(rows[0]) : null;
}

export async function createSite({ code, redirectUrl }) {
  const id = crypto.randomBytes(5).toString('base64url');
  const now = Date.now();
  if (!hasDb) {
    const site = { id, code, redirectUrl, createdAt: now, updatedAt: now };
    mem.push(site);
    return site;
  }
  await init();
  await pool.query(
    'INSERT INTO sites (id, code, redirect_url, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)',
    [id, code, redirectUrl, now],
  );
  return { id, code, redirectUrl, createdAt: now, updatedAt: now };
}

export async function updateSite(id, { code, redirectUrl }) {
  const now = Date.now();
  if (!hasDb) {
    const s = mem.find((x) => x.id === id);
    if (!s) return null;
    if (code != null) s.code = code;
    if (redirectUrl != null) s.redirectUrl = redirectUrl;
    s.updatedAt = now;
    return s;
  }
  await init();
  const { rows } = await pool.query(
    'UPDATE sites SET code = COALESCE($2, code), redirect_url = COALESCE($3, redirect_url), updated_at = $4 WHERE id = $1 RETURNING *',
    [id, code ?? null, redirectUrl ?? null, now],
  );
  return rows[0] ? rowToSite(rows[0]) : null;
}

export async function deleteSite(id) {
  if (!hasDb) {
    const i = mem.findIndex((s) => s.id === id);
    if (i < 0) return false;
    mem.splice(i, 1);
    return true;
  }
  await init();
  const { rowCount } = await pool.query('DELETE FROM sites WHERE id = $1', [id]);
  return rowCount > 0;
}
