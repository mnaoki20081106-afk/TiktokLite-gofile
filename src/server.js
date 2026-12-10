import express from 'express';
import { pageHtml } from './layout.js';
import { managerTemplate, fileViewTemplate } from './templates.js';
import { escapeHtml, icon } from './util.js';
import { getContents, listFiles, streamDownload } from './gofile.js';
import { warmup } from './wt-loader.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');

// -------- Mirror: proxy gofile.io's static assets (CSS, fonts, js, images).
const MIRROR_ALLOW = /^\/(assets|js|dist)\//;
app.get('/mirror/*', async (req, res) => {
  const rel = '/' + req.params[0];
  if (!MIRROR_ALLOW.test(rel)) return res.status(404).end();
  try {
    const upstream = await fetch(`https://gofile.io${rel}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    res.status(upstream.status);
    const ct = upstream.headers.get('content-type');
    if (ct) res.setHeader('content-type', ct);
    res.setHeader('cache-control', 'public, max-age=3600');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (e) {
    res.status(502).end('upstream error');
  }
});

// -------- Home: paste a gofile code / URL.
app.get('/', (req, res) => {
  const body = `
    <div class="mx-auto flex max-w-xl flex-col items-center py-10 text-center sm:py-16">
      <div class="mb-5 flex size-16 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-400 ring-1 ring-brand-500/25">
        ${icon('cloud-download', 'size-7')}
      </div>
      <h1 class="text-xl font-bold text-white">Open a Gofile share</h1>
      <p class="mt-3 text-sm leading-relaxed text-slate-400">Paste a gofile.io share link or code to view it here.</p>
      <form action="/go" method="get" class="mx-auto mt-5 flex w-full max-w-md flex-col gap-2">
        <input name="q" required autocomplete="off" placeholder="https://gofile.io/d/…  or  code"
               class="input" />
        <button type="submit" class="btn-primary">${icon('arrow-right', 'size-4')} Open</button>
      </form>
    </div>`;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.send(pageHtml({ title: 'Gofile — Cloud Storage Made Simple', body, activePath: '/' }));
});

// Accepts either a bare code or a gofile.io URL; redirects to /d/:code.
app.get('/go', (req, res) => {
  const q = String(req.query.q || '').trim();
  const m = q.match(/[A-Za-z0-9-]{6,}/);
  if (!m) return res.redirect('/');
  res.redirect(`/d/${m[0]}`);
});

// -------- Download proxy.
app.get('/dl/:code/:fileId/:name', async (req, res) => {
  try {
    const { code, fileId } = req.params;
    const { data } = await getContents(code);
    const files = listFiles(data);
    const file = files.find((f) => f.id === fileId);
    if (!file || !file.link) return res.status(404).end('file not found');
    await streamDownload(file.link, req, res);
  } catch (e) {
    console.error('[dl]', e);
    if (!res.headersSent) res.status(502).end('download failed');
  }
});

// -------- Thumbnail proxy (for images referenced via gofile CDN).
app.get('/thumb', async (req, res) => {
  const u = String(req.query.u || '');
  if (!/^https:\/\/[^/]+\.gofile\.io\//.test(u)) return res.status(400).end('bad url');
  try {
    const up = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    res.status(up.status);
    const ct = up.headers.get('content-type');
    if (ct) res.setHeader('content-type', ct);
    res.setHeader('cache-control', 'public, max-age=3600');
    res.send(Buffer.from(await up.arrayBuffer()));
  } catch { res.status(502).end(); }
});

// -------- Main share page: /d/:code  (mirrors gofile.io's SPA markup).
app.get('/d/:code', async (req, res) => {
  const { code } = req.params;
  const password = req.query.p ? String(req.query.p) : undefined;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  try {
    const { data } = await getContents(code, { password });

    // Rewrite file links/thumbnails to go through our proxy.
    const buildDownload = (f) => `/dl/${encodeURIComponent(code)}/${encodeURIComponent(f.id)}/${encodeURIComponent(f.name)}`;
    const rewriteThumb = (u) => u ? `/thumb?u=${encodeURIComponent(u)}` : '';

    if (data.type === 'file') {
      const f = { ...data, thumbnail: rewriteThumb(data.thumbnail) };
      const body = fileViewTemplate(f, { buildDownload });
      return res.send(pageHtml({ title: data.name || 'Files', description: `Download ${data.name} on Gofile.`, body, activePath: '/myfiles' }));
    }

    const items = listFiles(data).map((it) => ({ ...it, thumbnail: it.type === 'file' ? rewriteThumb(it.thumbnail) : it.thumbnail }));
    const body = managerTemplate(data, items, { buildDownload });
    res.send(pageHtml({ title: data.name || 'Files', description: 'Browse, upload, organize and share Gofile content.', body, activePath: '/myfiles' }));
  } catch (e) {
    const code2 = e.code || 'unknown';
    const gates = {
      'error-notFound': { title: 'This content does not exist', body: 'The content you are looking for could not be found. It may have been removed after a period of inactivity, deleted by its owner, or the link may be incorrect.' },
      'error-notPublic': { title: 'This content is not publicly accessible', body: 'To make this content publicly accessible, its owner must change its visibility settings.' },
      'error-password': { title: 'This content is password protected', body: 'Enter the password shared by the owner to continue.' },
    };
    const g = gates[code2] || { title: 'Could not load this folder', body: `An unexpected error occurred (${escapeHtml(code2)}).` };
    const body = `
      <div class="mx-auto flex max-w-lg flex-col items-center py-10 text-center sm:py-16">
        <div class="mb-5 flex size-16 items-center justify-center rounded-2xl bg-red-500/10 text-red-400 ring-1 ring-red-500/25">
          ${icon('folder-search', 'size-7')}
        </div>
        <h1 class="text-xl font-bold text-white">${escapeHtml(g.title)}</h1>
        <p class="mt-3 text-sm leading-relaxed text-slate-400">${escapeHtml(g.body)}</p>
        <a href="/" class="btn-ghost mt-6">${icon('arrow-left', 'size-4')} Back to home</a>
      </div>`;
    res.status(code2 === 'error-notFound' ? 404 : 500).send(pageHtml({ title: g.title, body, activePath: '/' }));
  }
});

app.listen(PORT, async () => {
  console.log(`[tiktoklite-gofile] listening on :${PORT}`);
  try { await warmup(); console.log('[wt] loaded'); }
  catch (e) { console.error('[wt] warmup failed:', e.message); }
});
