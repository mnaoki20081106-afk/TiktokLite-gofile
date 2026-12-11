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
  let title;
  if (data.type === 'file') {
    title = data.name || 'File';
    body = fileViewTemplate(data, opts);
  } else {
    title = data.name || 'Files';
    const items = listFiles(data);
    body = managerTemplate(data, items, opts);
  }

  return pageHtml({
    title,
    description: `${title} on Gofile.`,
    body,
    activePath: '/myfiles',
    assetBase: ASSET_BASE,
  });
}

export async function writeStaticSite(site) {
  const html = await buildStaticSite(site);
  const dir = path.join(SITES_DIR, site.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), html, 'utf8');
  return { dir, publicPath: `/sites/${site.id}/` };
}

export async function deleteStaticSite(id) {
  const dir = path.join(SITES_DIR, id);
  await fs.rm(dir, { recursive: true, force: true });
}
