// Gofile API client: guest token, wt-signed contents lookup, file download.

import { generateWT } from './wt-loader.js';

const API_BASE = 'https://api.gofile.io';

let guestToken = null;
let guestTokenPromise = null;

async function getGuestToken() {
  if (guestToken) return guestToken;
  if (!guestTokenPromise) {
    guestTokenPromise = (async () => {
      const res = await fetch(`${API_BASE}/accounts`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      if (!res.ok) throw new Error(`accounts ${res.status}`);
      const json = await res.json();
      if (json.status !== 'ok') throw new Error(`accounts status ${json.status}`);
      guestToken = json.data.token;
      return guestToken;
    })().finally(() => { guestTokenPromise = null; });
  }
  return await guestTokenPromise;
}

export async function getContents(contentId, { password, page = 1, pageSize = 1000 } = {}) {
  const token = await getGuestToken();
  const wt = await generateWT(token);
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    sortField: 'name',
    sortDirection: '1',
  });
  if (password) qs.set('password', password);
  const res = await fetch(`${API_BASE}/contents/${encodeURIComponent(contentId)}?${qs}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Website-Token': wt,
      'X-BL': 'en-US',
      'User-Agent': 'Mozilla/5.0',
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.status !== 'ok') {
    const err = new Error(json?.status || `http ${res.status}`);
    err.code = json?.status || `http_${res.status}`;
    throw err;
  }
  return { data: json.data, metadata: json.metadata ?? {}, token };
}

// Flatten file children (top-level only, matching the page's listing scope).
export function listFiles(contents) {
  if (!contents) return [];
  if (contents.type === 'file') return [contents];
  const children = contents.children ?? {};
  return Object.values(children);
}

export async function streamDownload(fileLink, req, res) {
  const token = await getGuestToken();
  const headers = {
    Cookie: `accountToken=${token}`,
    'User-Agent': 'Mozilla/5.0',
  };
  if (req.headers.range) headers.Range = req.headers.range;

  const upstream = await fetch(fileLink, { headers, redirect: 'follow' });
  res.status(upstream.status);
  const passthrough = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'content-disposition', 'last-modified', 'etag', 'cache-control'];
  for (const h of passthrough) {
    const v = upstream.headers.get(h);
    if (v) res.setHeader(h, v);
  }
  if (!upstream.body) { res.end(); return; }
  const reader = upstream.body.getReader();
  req.on('close', () => reader.cancel().catch(() => {}));
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!res.write(Buffer.from(value))) {
      await new Promise((r) => res.once('drain', r));
    }
  }
  res.end();
}
