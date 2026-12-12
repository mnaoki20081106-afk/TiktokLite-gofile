// Generate a standalone static HTML page for a published site.
// The output is a single index.html that links to gofile.io's own CSS/fonts/icons
// and to gofile CDN thumbnails directly, with all interactive controls
// (Download / Import / Preview / play) pointing at the admin-configured
// redirect URL.

import fs from 'node:fs/promises';
import path from 'node:path';
import { pageHtml } from './layout.js';
import { managerTemplate, fileViewTemplate } from './templates.js';
import { getContents, listFiles } from './gofile.js';

const ASSET_BASE = 'https://gofile.io';
const SITES_DIR = path.resolve('public/sites');

export async function buildStaticSite(site) {
  const { data } = await getContents(site.code);
  const buildDownload = () => site.redirectUrl;
  const opts = { buildDownload, staticMode: true, redirectUrl: site.redirectUrl };

  let body;
  const name = data.name || (data.type === 'file' ? 'File' : 'Files');
  const n = Number(data.childrenCount ?? 0);
  const description = data.type === 'file'
    ? `1 file shared with Gofile`
    : `${n} file${n === 1 ? '' : 's'} shared with Gofile`;
  if (data.type === 'file') {
    body = fileViewTemplate(data, opts);
  } else {
    const items = listFiles(data);
    body = managerTemplate(data, items, opts);
  }

  return pageHtml({
    title: name,
    body,
    activePath: '/myfiles',
    assetBase: ASSET_BASE,
    ogp: { name, description, code: site.code },
  });
}

export async function writeStaticSite(site) {
  const html = await buildStaticSite(site);
  const dir = path.join(SITES_DIR, site.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), html, 'utf8');
  return { dir, publicPath: `/sites/${site.id}/`, html };
}

export async function deleteStaticSite(id) {
  const dir = path.join(SITES_DIR, id);
  await fs.rm(dir, { recursive: true, force: true });
}
