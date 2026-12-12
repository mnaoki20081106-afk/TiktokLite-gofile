import express from 'express';
import { pageHtml } from './layout.js';
import { managerTemplate, fileViewTemplate } from './templates.js';
import { escapeHtml, icon, formatDateTime } from './util.js';
import { getContents, listFiles, streamDownload } from './gofile.js';
import { warmup } from './wt-loader.js';
import { listSites, getSite, createSite, updateSite, deleteSite, parseGofileCode } from './store.js';
import { writeStaticSite, deleteStaticSite } from './static-site.js';
import { publishToPages, deleteFromPages, pagesUrl, isConfigured as pagesConfigured } from './publisher.js';
import path from 'node:path';

async function publishSite(site) {
  try {
    const { html } = await writeStaticSite(site);
    try { await publishToPages(site.id, html); }
    catch (e) { console.error('[pages-push]', e.message); }
  } catch (e) { console.error('[publish]', e); }
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.urlencoded({ extended: false }));
app.use('/sites', express.static(path.resolve('public/sites'), { extensions: ['html'], fallthrough: true }));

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
      <a href="/admin" class="btn-ghost mt-6 text-xs">${icon('settings', 'size-4')} Admin</a>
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

// -------- Shared renderer for a gofile code; optional redirect URL for published sites.
async function renderGofile(req, res, code, { password, redirectUrl = '' } = {}) {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  try {
    const { data } = await getContents(code, { password });
    const buildDownload = (f) => `/dl/${encodeURIComponent(code)}/${encodeURIComponent(f.id)}/${encodeURIComponent(f.name)}`;
    const rewriteThumb = (u) => u ? `/thumb?u=${encodeURIComponent(u)}` : '';

    const name = data.name || (data.type === 'file' ? 'File' : 'Files');
    const n = Number(data.childrenCount ?? 0);
    const ogp = {
      name,
      description: data.type === 'file' ? `1 file shared with Gofile` : `${n} file${n === 1 ? '' : 's'} shared with Gofile`,
      code,
    };
    if (data.type === 'file') {
      const f = { ...data, thumbnail: rewriteThumb(data.thumbnail) };
      const body = fileViewTemplate(f, { buildDownload });
      return res.send(pageHtml({ title: name, body, activePath: '/myfiles', redirectUrl, ogp }));
    }

    const items = listFiles(data).map((it) => ({ ...it, thumbnail: it.type === 'file' ? rewriteThumb(it.thumbnail) : it.thumbnail }));
    const body = managerTemplate(data, items, { buildDownload });
    res.send(pageHtml({ title: name, body, activePath: '/myfiles', redirectUrl, ogp }));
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
}

// -------- Main share page: /d/:code (mirrors gofile.io's SPA markup).
app.get('/d/:code', async (req, res) => {
  const password = req.query.p ? String(req.query.p) : undefined;
  await renderGofile(req, res, req.params.code, { password });
});

// -------- Published site: /s/:id — same renderer, with configured redirect URL wired in.
app.get('/s/:id', async (req, res) => {
  const site = await getSite(req.params.id);
  if (!site) return res.status(404).send('Not found');
  const password = req.query.p ? String(req.query.p) : undefined;
  await renderGofile(req, res, site.code, { password, redirectUrl: site.redirectUrl || '' });
});

// -------- Admin: list / create / edit / delete published sites.
function adminLayout(body, title = 'Admin') {
  return pageHtml({ title, body, activePath: '/admin' });
}

function siteForm({ action, site = {}, submit }) {
  return `
    <form action="${action}" method="post" class="space-y-4">
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-300">Gofile URL or code</label>
        <input name="source" required autocomplete="off"
               value="${escapeHtml(site.code ? `https://gofile.io/d/${site.code}` : '')}"
               placeholder="https://gofile.io/d/AwE8J4Yr"
               class="input w-full" />
        <p class="mt-1 text-[11px] text-slate-500">Paste a gofile.io share link or a bare code. The code is extracted and used to fetch videos/thumbnails.</p>
      </div>
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-300">Redirect URL <span class="text-slate-500">(*)</span></label>
        <input name="redirectUrl" type="url" required autocomplete="off"
               value="${escapeHtml(site.redirectUrl || '')}"
               placeholder="https://example.com/offer"
               class="input w-full" />
        <p class="mt-1 text-[11px] text-slate-500">Fires on Import, Download, or the first play (▶) in the preview. Autoplay is disabled.</p>
      </div>
      <div class="flex gap-2">
        <button type="submit" class="btn-primary">${icon('check', 'size-4')} ${submit}</button>
        <a href="/admin" class="btn-ghost">Cancel</a>
      </div>
    </form>`;
}

app.get('/admin', async (req, res) => {
  const sites = await listSites();
  const pagesOk = pagesConfigured();
  const rows = sites.length ? sites.map((s) => {
    const liveUrl = pagesOk ? pagesUrl(s.id) : `/sites/${s.id}/`;
    const ssrUrl = `/s/${s.id}`;
    return `
      <div class="fm-row flex items-start gap-3 px-3 py-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">${icon('link', 'size-5 text-brand-300')}</span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-white">
            <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener" class="hover:text-brand-300">${escapeHtml(liveUrl)}</a>
          </p>
          <p class="mt-0.5 truncate text-xs text-slate-400">code: <span class="text-slate-300">${escapeHtml(s.code)}</span> · → <a href="${escapeHtml(s.redirectUrl)}" class="text-slate-300 hover:text-brand-300" target="_blank" rel="noopener">${escapeHtml(s.redirectUrl)}</a></p>
          <p class="mt-0.5 text-[11px] text-slate-500">updated ${formatDateTime(Math.floor(s.updatedAt / 1000))} · <a href="/sites/${encodeURIComponent(s.id)}/" target="_blank" rel="noopener" class="text-slate-500 hover:text-slate-300">local</a> · <a href="${escapeHtml(ssrUrl)}" target="_blank" rel="noopener" class="text-slate-500 hover:text-slate-300">SSR</a></p>
        </div>
        <div class="flex shrink-0 items-center gap-1 pt-1">
          <form action="/admin/${encodeURIComponent(s.id)}/republish" method="post" class="inline">
            <button type="submit" class="btn-ghost !px-2.5 !py-1 text-xs" title="Regenerate static">${icon('refresh-cw', 'size-3.5')}</button>
          </form>
          <a href="/admin/${encodeURIComponent(s.id)}/edit" class="btn-secondary !px-2.5 !py-1 text-xs">${icon('pencil', 'size-3.5')} Edit</a>
          <form action="/admin/${encodeURIComponent(s.id)}/delete" method="post" onsubmit="return confirm('Delete this site?');" class="inline">
            <button type="submit" class="btn-ghost !px-2.5 !py-1 text-xs text-red-300 hover:text-red-200">${icon('trash-2', 'size-3.5')} Delete</button>
          </form>
        </div>
      </div>`;
  }).join('') : `
      <div class="panel flex flex-col items-center px-6 py-12 text-center">
        <div class="mb-4 flex size-14 items-center justify-center rounded-2xl bg-white/5 text-slate-500 ring-1 ring-white/10">${icon('inbox', 'size-6')}</div>
        <p class="text-sm font-semibold text-white">No sites yet</p>
        <p class="mt-1 text-xs text-slate-400">Paste a Gofile URL to publish your first mirror.</p>
      </div>`;

  const banner = pagesOk
    ? `<div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">Public hosting: GitHub Pages (no sleep, instant).</div>`
    : `<div class="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">GITHUB_TOKEN not set — sites are served locally and will cold-start when idle. Set the env var on Render to push to GitHub Pages.</div>`;
  const body = `
    <div class="mx-auto w-full max-w-4xl space-y-4">
      <div class="flex items-center justify-between">
        <h1 class="text-xl font-bold text-white">Published sites</h1>
        <a href="/admin/new" class="btn-primary">${icon('plus', 'size-4')} New site</a>
      </div>
      ${banner}
      <div class="panel divide-y divide-white/5 py-1">${rows}</div>
    </div>`;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.send(adminLayout(body, 'Admin — Sites'));
});

app.get('/admin/new', (req, res) => {
  const body = `
    <div class="mx-auto w-full max-w-xl space-y-4">
      <h1 class="text-xl font-bold text-white">New site</h1>
      <div class="panel p-5">${siteForm({ action: '/admin', site: { redirectUrl: '' }, submit: 'Publish' })}</div>
    </div>`;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.send(adminLayout(body, 'Admin — New site'));
});

app.post('/admin', async (req, res) => {
  const code = parseGofileCode(req.body.source);
  const redirectUrl = String(req.body.redirectUrl || '').trim();
  if (!code || !redirectUrl) return res.redirect('/admin/new');
  const site = await createSite({ code, redirectUrl });
  await publishSite(site);
  res.redirect(`/admin#${site.id}`);
});

app.get('/admin/:id/edit', async (req, res) => {
  const site = await getSite(req.params.id);
  if (!site) return res.status(404).send('Not found');
  const body = `
    <div class="mx-auto w-full max-w-xl space-y-4">
      <div class="flex items-center gap-2">
        <h1 class="text-xl font-bold text-white">Edit site</h1>
        <a href="/s/${encodeURIComponent(site.id)}" target="_blank" rel="noopener" class="btn-ghost !px-2 !py-1 text-xs">${icon('external-link', 'size-3.5')} /s/${escapeHtml(site.id)}</a>
      </div>
      <div class="panel p-5">${siteForm({ action: `/admin/${encodeURIComponent(site.id)}`, site, submit: 'Save' })}</div>
    </div>`;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.send(adminLayout(body, 'Admin — Edit'));
});

app.post('/admin/:id', async (req, res) => {
  const code = parseGofileCode(req.body.source);
  const redirectUrl = String(req.body.redirectUrl || '').trim();
  if (!code || !redirectUrl) return res.redirect(`/admin/${encodeURIComponent(req.params.id)}/edit`);
  const site = await updateSite(req.params.id, { code, redirectUrl });
  if (site) await publishSite(site);
  res.redirect('/admin');
});

app.post('/admin/:id/republish', async (req, res) => {
  const site = await getSite(req.params.id);
  if (site) await publishSite(site);
  res.redirect('/admin');
});

app.post('/admin/:id/delete', async (req, res) => {
  await deleteSite(req.params.id);
  try { await deleteStaticSite(req.params.id); } catch {}
  try { await deleteFromPages(req.params.id); } catch (e) { console.error('[pages-delete]', e.message); }
  res.redirect('/admin');
});

app.listen(PORT, async () => {
  console.log(`[tiktoklite-gofile] listening on :${PORT}`);
  try { await warmup(); console.log('[wt] loaded'); }
  catch (e) { console.error('[wt] warmup failed:', e.message); }
});
