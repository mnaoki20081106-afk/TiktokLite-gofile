// Ported from gofile.io files/templates.js. Produces identical HTML markup
// so the official /assets/css/app.css styles it the same.

import { escapeHtml, icon, formatBytes, formatCount, formatDateTime, iconForMimetype, isPreviewable } from './util.js';

function badge(iconName, label, extra = '') {
  const cls = `inline-flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-white/10 ${extra}`;
  return `<span class="${cls}">${icon(iconName, 'size-3 shrink-0')}<span class="max-w-40 truncate">${escapeHtml(label)}</span></span>`;
}

function propertyBadges(data) {
  const out = [];
  if (data.public) out.push(badge('globe', 'public', 'text-emerald-300'));
  if (data.password) out.push(badge('lock', 'protected', 'text-amber-300'));
  if (data.expire) out.push(badge('hourglass', `expires ${formatDateTime(data.expire)}`, 'text-orange-300'));
  if (Array.isArray(data.tags) && data.tags.length) out.push(badge('tag', data.tags.join(', ')));
  else if (typeof data.tags === 'string' && data.tags) out.push(badge('tag', data.tags));
  if (data.directLinks && Object.keys(data.directLinks).length) {
    const c = Object.keys(data.directLinks).length;
    out.push(badge('link', `${c} direct link${c > 1 ? 's' : ''}`));
  }
  return out.join('');
}

function folderGlyph(item, { size = 'size-6' } = {}) {
  const count = item.childrenCount ?? 0;
  const locked = item.canAccess === false;
  const countLabel = count > 999 ? '999+' : String(count);
  return `
    <span class="relative inline-flex">
      ${icon(item.isRecycle ? 'trash-2' : 'folder', `${size} ${item.isRecycle ? 'text-slate-400' : 'text-amber-400'}`)}
      <span class="absolute -bottom-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold ring-1 ring-surface-base ${locked ? 'bg-red-500/80 text-white' : 'bg-surface-overlay text-slate-200'}">
        ${locked ? icon('lock', 'size-2.5') : escapeHtml(countLabel)}
      </span>
    </span>`;
}

function fileGlyph(item, { size = 'size-6' } = {}) {
  const { icon: iconName, classes } = iconForMimetype(item.mimetype);
  return `
    <span class="relative inline-flex">
      ${icon(iconName, `${size} ${classes}`)}
      ${item.isFrozen ? `<span class="absolute -bottom-1.5 -right-2 flex size-4 items-center justify-center rounded-full bg-sky-500/90 text-white ring-1 ring-surface-base">${icon('snowflake', 'size-2.5')}</span>` : ''}
    </span>`;
}

function itemGlyph(item, opts) {
  return item.type === 'folder' ? folderGlyph(item, opts) : fileGlyph(item, opts);
}

function selectCheckboxHtml(selected) {
  return `
    <span class="flex size-4.5 items-center justify-center rounded-md border-2 transition-colors duration-100 sm:size-5 ${selected ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-500 group-hover/row:border-slate-400 group-hover/row:bg-white/5'}">
      ${selected ? icon('check', 'size-3 sm:size-3.5') : ''}
    </span>`;
}

const THUMB = { small: 'max-h-20', medium: 'max-h-36', large: 'max-h-72' };

function itemMeta(item) {
  const parts = [];
  parts.push(`<span class="inline-flex items-center gap-1">${icon('calendar', 'size-3')} ${formatDateTime(item.createTime)}</span>`);
  if (item.type === 'file') {
    parts.push(`<span>${formatBytes(item.size)}</span>`);
  } else {
    parts.push(`<span>${formatCount(item.childrenCount ?? 0)} item${(item.childrenCount ?? 0) === 1 ? '' : 's'}</span>`);
  }
  return parts.join('');
}

export function folderHeaderTemplate(folder) {
  const displayName = folder.name;
  const meta = [
    `<span class="inline-flex items-center gap-1">${icon('calendar', 'size-3')} ${formatDateTime(folder.createTime)}</span>`,
    `<span class="inline-flex items-center gap-1">${icon('files', 'size-3')} ${formatCount(folder.childrenCount ?? 0)} item${(folder.childrenCount ?? 0) === 1 ? '' : 's'}</span>`,
  ];
  return `
    <section class="panel p-4 sm:p-5">
      <div class="flex items-start gap-2 sm:gap-3">
        <span class="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
          ${icon('folder-open', 'size-6 text-amber-400')}
        </span>
        <div class="min-w-0 flex-1">
          <h1 class="truncate text-base font-bold text-white sm:text-lg" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</h1>
          <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">${meta.join('')}</p>
          ${folder.public || folder.password || folder.expire ? `
            <div class="mt-2 flex flex-wrap items-center gap-1.5">${propertyBadges(folder)}</div>` : ''}
        </div>
        <button type="button" data-action="share" class="btn-secondary shrink-0 !px-2.5 !py-1.5 text-xs sm:!px-3" aria-label="Share this folder" title="Share">
          ${icon('share-2', 'size-4')} <span class="hidden sm:inline">Share</span>
        </button>
        <button type="button" data-action="folder-menu" class="icon-btn shrink-0" aria-label="Folder actions" aria-haspopup="menu">
          ${icon('ellipsis-vertical', 'size-5')}
        </button>
      </div>
    </section>`;
}

export function toolbarTemplate() {
  return `
    <div class="flex items-center gap-1 sm:gap-1.5">
      <button type="button" data-action="select-all" class="icon-btn" aria-label="Select all items" title="Select all">
        ${icon('square-check-big', 'size-5')}
      </button>
      <span class="flex-1"></span>
      <button type="button" data-action="search" class="icon-btn" aria-label="Search" title="Search">${icon('search', 'size-5')}</button>
      <button type="button" data-action="toggle-filter" class="icon-btn" aria-label="Filter" title="Filter">${icon('list-filter', 'size-5')}</button>
      <button type="button" data-action="sort-menu" class="icon-btn" aria-label="Sort" aria-haspopup="menu" title="Sort: Name">${icon('arrow-up-down', 'size-5')}</button>
      <button type="button" data-action="display-menu" class="icon-btn" aria-label="Display options" aria-haspopup="menu" title="Display options">${icon('settings-2', 'size-5')}</button>
      <button type="button" data-action="refresh" class="icon-btn" aria-label="Refresh" title="Refresh">${icon('refresh-cw', 'size-5')}</button>
    </div>`;
}

export function itemRowTemplate(item, { downloadHref, previewable = true, showThumbnails = true, thumbnailSize = 'medium', staticMode = false, redirectUrl = '' } = {}) {
  const inlineBtn = 'btn-secondary hidden !px-2.5 !py-1 text-xs lg:inline-flex';
  const dlHref = staticMode ? redirectUrl : downloadHref;
  const downloadBtn = `<a href="${escapeHtml(dlHref)}"${staticMode ? '' : ' download'} class="${inlineBtn}">${icon('download', 'size-3.5')} Download</a>`;
  const previewBtn = previewable
    ? (staticMode
        ? `<a href="${escapeHtml(redirectUrl)}" class="${inlineBtn}">${icon('eye', 'size-3.5')} Preview</a>`
        : `<button type="button" data-action="preview" class="${inlineBtn}">${icon('eye', 'size-3.5')} Preview</button>`)
    : '';
  const inlineActions = `${previewBtn}${downloadBtn}`;

  const nameInner = `
    <span class="flex size-10 shrink-0 items-center justify-center" aria-hidden="true">${itemGlyph(item)}</span>
    <div class="min-w-0 flex-1">
      <p class="truncate text-sm font-medium text-white">${escapeHtml(item.name)}</p>
      <p class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">${itemMeta(item)}</p>
      ${showThumbnails && item.thumbnail ? `
        <img src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy"
             class="mt-2 ${THUMB[thumbnailSize] ?? THUMB.medium} w-auto max-w-full rounded-lg border border-white/10 bg-surface-base/50" />` : ''}
    </div>`;

  const openerTag = staticMode ? 'a' : 'button';
  const openerAttrs = staticMode
    ? `href="${escapeHtml(redirectUrl)}"`
    : 'type="button" data-action="open-file"';
  const menuTag = staticMode ? 'a' : 'button';
  const menuAttrs = staticMode
    ? `href="${escapeHtml(redirectUrl)}"`
    : `type="button" data-action="item-menu" aria-haspopup="menu"`;

  return `
    <div class="fm-row group/row relative flex items-start gap-0.5 px-1.5 transition-colors duration-100 select-none touch-callout-none sm:gap-2 sm:px-3 hover:bg-white/[0.03]"
         data-id="${escapeHtml(item.id)}" data-selected="false" data-type="${item.type}">
      <button type="button" aria-pressed="false" aria-label="Select ${escapeHtml(item.name)}"
              class="mt-1 flex h-10 w-8 shrink-0 items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:w-10">
        ${selectCheckboxHtml(false)}
      </button>
      <${openerTag} ${openerAttrs} class="flex min-w-0 flex-1 cursor-pointer items-start gap-0.5 py-1 text-left outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-brand-400 sm:gap-2">${nameInner}</${openerTag}>
      <div class="flex shrink-0 items-center gap-1 pt-1">
        ${inlineActions}
        <${menuTag} ${menuAttrs} class="icon-btn !size-9" aria-label="Actions for ${escapeHtml(item.name)}">
          ${icon('ellipsis-vertical', 'size-5')}
        </${menuTag}>
      </div>
    </div>`;
}

export function itemsListTemplate(items, buildDownload, { staticMode = false, redirectUrl = '' } = {}) {
  if (!items.length) {
    return `
      <div class="panel flex flex-col items-center px-6 py-12 text-center">
        <div class="mb-4 flex size-14 items-center justify-center rounded-2xl bg-white/5 text-slate-500 ring-1 ring-white/10">
          ${icon('folder-open', 'size-6')}
        </div>
        <p class="text-sm font-semibold text-white">This folder is empty</p>
      </div>`;
  }
  return `
    <div class="panel divide-y divide-white/5 py-1" role="list" aria-label="Folder contents">
      ${items.map((item) => itemRowTemplate(item, {
        downloadHref: buildDownload(item),
        previewable: isPreviewable(item),
        staticMode,
        redirectUrl,
      })).join('')}
    </div>`;
}

export function reportFooterTemplate() {
  return `
    <div class="flex flex-wrap justify-center gap-1 pt-1">
      <button type="button" data-action="report-abuse"
              class="btn-ghost !px-3 !py-1.5 text-xs text-slate-500 hover:text-slate-300">
        ${icon('flag', 'size-3.5')} Report abuse
      </button>
    </div>`;
}

function renderDescription(text) {
  const parts = String(text).split(/(https?:\/\/[^\s]+)/g);
  const encoded = parts.map((part, i) => {
    if (i % 2 === 1) {
      const href = part.replace(/"/g, '%22');
      return `<a target="_blank" rel="nofollow noopener noreferrer ugc" href="${href}">${escapeHtml(part)}</a>`;
    }
    return escapeHtml(part);
  }).join('');
  return encoded.split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
}

export function descriptionTemplate(description) {
  if (!description || !String(description).trim()) return '';
  return `
    <section id="fm-description" class="panel relative px-4 py-3 sm:px-5">
      <div id="fm-description-body" class="md-desc relative max-h-56 overflow-hidden text-sm leading-relaxed text-slate-300">
        ${renderDescription(description)}
      </div>
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface-raised to-transparent"></div>
    </section>`;
}

export function managerTemplate(folder, items, { buildDownload, staticMode = false, redirectUrl = '' } = {}) {
  return `
    <div id="fm-root" class="mx-auto w-full max-w-6xl space-y-3">
      <div id="fm-header">${folderHeaderTemplate(folder)}</div>
      ${descriptionTemplate(folder.description)}
      <div class="sticky top-16 z-20">
        <div id="fm-toolbar" class="panel px-2 py-1.5 shadow-lg shadow-black/20">${toolbarTemplate()}</div>
      </div>
      <div id="fm-list">${itemsListTemplate(items, buildDownload, { staticMode, redirectUrl })}</div>
      ${reportFooterTemplate()}
    </div>`;
}

function filePreviewTemplate(file, { open = true } = {}) {
  const mime = String(file.mimetype ?? '');
  const src = escapeHtml(file._proxyLink ?? file.link ?? '');
  const name = escapeHtml(file.name ?? '');
  const isVideo = mime.startsWith('video/');
  const isAudio = mime.startsWith('audio/');
  const sizeClasses = 'max-h-[calc(100dvh-6rem)] max-w-full lg:max-h-[calc(100dvh-7rem)]';
  if (isAudio) {
    return `
      <section id="fm-file-preview" aria-label="Preview" class="panel mx-auto mt-3 w-full max-w-3xl p-4 sm:p-6 ${open ? '' : 'hidden'}">
        <audio controls preload="metadata" class="w-full" src="${src}">Your browser cannot play this audio.</audio>
      </section>`;
  }
  const media = isVideo
    ? `<video controls playsinline preload="metadata" ${file.thumbnail ? `poster="${escapeHtml(file.thumbnail)}"` : ''} class="block ${sizeClasses}"><source src="${src}" />Your browser cannot play this video.</video>`
    : `<img src="${src}" alt="${name}" class="block ${sizeClasses}" />`;
  return `
    <section id="fm-file-preview" aria-label="Preview" class="panel relative mx-auto mt-3 w-fit min-h-40 min-w-64 max-w-full overflow-hidden bg-black ${open ? '' : 'hidden'}">
      <span data-spinner class="absolute inset-0 flex items-center justify-center text-slate-500">${icon('loader-circle', 'size-8 animate-spin')}</span>
      ${media}
    </section>`;
}

export function fileViewTemplate(file, { buildDownload, staticMode = false, redirectUrl = '' } = {}) {
  const previewable = isPreviewable(file);
  const dl = buildDownload(file);
  const dlHref = staticMode ? redirectUrl : dl;
  const importTag = staticMode
    ? `<a href="${escapeHtml(redirectUrl)}" class="btn-secondary w-full sm:w-auto">${icon('import', 'size-4')} Import to my files</a>`
    : `<button type="button" data-action="import" class="btn-secondary w-full sm:w-auto">${icon('import', 'size-4')} Import to my files</button>`;
  const previewBtn = previewable
    ? (staticMode
        ? ''
        : `<button type="button" data-action="preview" aria-expanded="true" aria-controls="fm-file-preview" class="btn-secondary w-full sm:w-auto">${icon('eye-off', 'size-4')} Hide preview</button>`)
    : '';
  return `
    <div class="w-full">
      <div class="mx-auto w-full max-w-3xl">
        <section class="panel p-4 sm:p-6">
          <div class="flex items-start gap-3">
            <span class="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
              ${itemGlyph(file, { size: 'size-7' })}
            </span>
            <div class="min-w-0 flex-1">
              <h1 class="break-all text-base font-bold text-white sm:text-lg">${escapeHtml(file.name)}</h1>
              <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span class="inline-flex items-center gap-1">${icon('calendar', 'size-3')} ${formatDateTime(file.createTime)}</span>
                <span>${formatBytes(file.size)}</span>
              </p>
            </div>
          </div>
          <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <a href="${escapeHtml(dlHref)}"${staticMode ? '' : ' download'} class="btn-primary w-full sm:w-auto">${icon('download', 'size-4')} Download</a>
            ${importTag}
            ${previewBtn}
            ${staticMode ? '' : `<button type="button" data-action="properties" class="btn-ghost w-full sm:w-auto">${icon('info', 'size-4')} Properties</button>`}
          </div>
        </section>
      </div>
      ${previewable ? (staticMode ? staticPreviewTemplate(file, redirectUrl) : filePreviewTemplate({ ...file, _proxyLink: dl }, { open: true })) : ''}
      ${reportFooterTemplate()}
    </div>`;
}

function staticPreviewTemplate(file, redirectUrl) {
  const mime = String(file.mimetype ?? '');
  const isVideo = mime.startsWith('video/');
  const isImage = mime.startsWith('image/');
  const href = escapeHtml(redirectUrl);
  if (!file.thumbnail && !isImage && !isVideo) return '';
  const src = escapeHtml(file.thumbnail || '');
  if (isImage && !file.thumbnail) {
    return `
      <section id="fm-file-preview" aria-label="Preview" class="panel relative mx-auto mt-3 w-fit min-h-40 min-w-64 max-w-full overflow-hidden bg-black">
        <a href="${href}" class="block">
          <div class="flex min-h-80 min-w-80 items-center justify-center text-slate-500">${icon('image', 'size-10')}</div>
        </a>
      </section>`;
  }
  return `
    <section id="fm-file-preview" aria-label="Preview" class="panel relative mx-auto mt-3 w-fit min-h-40 min-w-64 max-w-full overflow-hidden bg-black">
      <a href="${href}" class="group/play relative block">
        <img src="${src}" alt="${escapeHtml(file.name ?? '')}" class="block max-h-[calc(100dvh-6rem)] max-w-full lg:max-h-[calc(100dvh-7rem)]" />
        ${isVideo ? `
        <span class="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span class="flex size-20 items-center justify-center rounded-full bg-black/60 text-white ring-2 ring-white/30 transition-all duration-150 group-hover/play:scale-110 group-hover/play:bg-black/80">
            ${icon('play', 'size-10 fill-white')}
          </span>
        </span>` : ''}
      </a>
    </section>`;
}
