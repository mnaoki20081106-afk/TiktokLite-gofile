// Tiny JSON-file store for published sites.
// A site maps a short slug to { code, redirectUrl } so admins can republish
// without changing the public URL. File is written atomically.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.resolve('data');
const FILE = path.join(DATA_DIR, 'sites.json');

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return { sites: [] };
  }
}

function save(state) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, FILE);
}

export function parseGofileCode(input) {
  const s = String(input || '').trim();
  const url = s.match(/gofile\.io\/d\/([A-Za-z0-9-]{4,})/i);
  if (url) return url[1];
  const bare = s.match(/^([A-Za-z0-9-]{4,})$/);
  return bare ? bare[1] : '';
}

export function listSites() {
  return load().sites.slice().sort((a, b) => b.createdAt - a.createdAt);
}

export function getSite(id) {
  return load().sites.find((s) => s.id === id) || null;
}

export function createSite({ code, redirectUrl }) {
  const state = load();
  const id = crypto.randomBytes(5).toString('base64url');
  const site = { id, code, redirectUrl, createdAt: Date.now(), updatedAt: Date.now() };
  state.sites.push(site);
  save(state);
  return site;
}

export function updateSite(id, { code, redirectUrl }) {
  const state = load();
  const site = state.sites.find((s) => s.id === id);
  if (!site) return null;
  if (code != null) site.code = code;
  if (redirectUrl != null) site.redirectUrl = redirectUrl;
  site.updatedAt = Date.now();
  save(state);
  return site;
}

export function deleteSite(id) {
  const state = load();
  const i = state.sites.findIndex((s) => s.id === id);
  if (i < 0) return false;
  state.sites.splice(i, 1);
  save(state);
  return true;
}
