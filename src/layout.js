// Shell/header/footer/sidebar, ported from gofile.io layout modules.
// Markup kept identical so /assets/css/app.css styles it correctly.

import { escapeHtml, icon, xIcon } from './util.js';

const NAV_ITEMS = [
  { path: '/', label: 'Home', icon: 'house', exact: true },
  { path: '/myfiles', label: 'File Manager', icon: 'folder-open' },
  { path: '/premium', label: 'Premium', icon: 'crown' },
  { path: '/api', label: 'API', icon: 'braces' },
  { path: '/faq', label: 'FAQ', icon: 'circle-help' },
  { path: '/contact', label: 'Contact', icon: 'mail' },
];

function navLink({ path, label, icon: iconName }, activePath) {
  const isActive = activePath === path;
  const activeCls = isActive ? 'bg-brand-500/10 text-brand-300 shadow-[inset_0_0_0_1px_rgb(59_130_246/0.25)]' : 'text-slate-400';
  return `
    <a href="${path}" data-nav data-nav-path="${path}"
       class="group/link relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 hover:bg-white/5 hover:text-white ${activeCls} lg:group-data-[collapsed=true]/sidebar:justify-center"
       ${isActive ? 'aria-current="page"' : ''}>
      ${icon(iconName, 'size-5 shrink-0')}
      <span class="truncate lg:group-data-[collapsed=true]/sidebar:hidden">${label}</span>
      <span class="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 rounded-lg border border-white/10 bg-surface-overlay px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white shadow-md lg:group-data-[collapsed=true]/sidebar:group-hover/link:block">${label}</span>
    </a>`;
}

function sidebarTemplate(activePath, assetBase = '/mirror') {
  const a = assetBase.replace(/\/+$/, '');
  return `
    <div class="flex h-full flex-col gap-5 overflow-y-auto overscroll-y-contain p-4">
      <div class="flex items-center gap-2.5 px-1 pt-1 lg:group-data-[collapsed=true]/sidebar:justify-center lg:group-data-[collapsed=true]/sidebar:px-0">
        <a href="/" class="flex min-w-0 items-center gap-2.5" aria-label="Gofile home">
          <img src="${a}/assets/img/logo-small-70.png" alt="" width="70" height="48"
               class="h-9 w-auto shrink-0 lg:group-data-[collapsed=true]/sidebar:h-6" />
          <span class="truncate text-xl font-bold text-white lg:group-data-[collapsed=true]/sidebar:hidden">Gofile</span>
        </a>
        <button id="sidebar-close" class="icon-btn ml-auto lg:hidden" aria-label="Close sidebar">
          ${icon('x', 'size-5')}
        </button>
      </div>
      <div>
        <div id="account-list" class="flex max-h-60 flex-col gap-1 overflow-y-auto overscroll-y-contain">
          <button type="button" class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/5 lg:group-data-[collapsed=true]/sidebar:justify-center lg:group-data-[collapsed=true]/sidebar:px-2">
            <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/25">
              ${icon('user', 'size-4')}
            </span>
            <span class="min-w-0 flex-1 lg:group-data-[collapsed=true]/sidebar:hidden">
              <span class="block truncate text-sm font-semibold text-white">Guest</span>
              <span class="block truncate text-xs text-slate-400">Free</span>
            </span>
          </button>
        </div>
        <button id="add-account" type="button"
                class="mt-1 flex w-full items-center gap-3 rounded-xl border border-dashed border-white/15 px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors duration-150 hover:border-white/30 hover:bg-white/5 hover:text-white lg:group-data-[collapsed=true]/sidebar:justify-center lg:group-data-[collapsed=true]/sidebar:border-transparent lg:group-data-[collapsed=true]/sidebar:px-2">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/5">
            ${icon('plus', 'size-4 shrink-0')}
          </span>
          <span class="lg:group-data-[collapsed=true]/sidebar:hidden">Add account</span>
        </button>
      </div>
      <nav class="flex flex-col gap-1" aria-label="Main">
        ${NAV_ITEMS.map((it) => navLink(it, activePath)).join('')}
      </nav>
      <div class="mt-auto flex flex-col gap-1 border-t border-white/10 pt-3">
        <a href="https://x.com/Gofile_io" target="_blank" rel="noopener noreferrer"
           aria-label="Gofile on X"
           class="group/link relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors duration-150 hover:bg-white/5 hover:text-white lg:group-data-[collapsed=true]/sidebar:justify-center">
          ${xIcon('size-5 shrink-0')}
          <span class="truncate lg:group-data-[collapsed=true]/sidebar:hidden">@gofile_io</span>
          ${icon('external-link', 'size-3.5 ml-auto text-slate-600 lg:group-data-[collapsed=true]/sidebar:hidden')}
        </a>
      </div>
    </div>`;
}

function headerTemplate(title) {
  return `
    <div class="flex h-16 items-center gap-3 px-4 sm:px-6 lg:pl-4 lg:pr-10">
      <button id="sidebar-toggle" class="icon-btn" aria-label="Toggle sidebar" aria-expanded="false" aria-controls="sidebar">
        ${icon('menu', 'size-5')}
      </button>
      <div id="header-title" class="min-w-0 truncate text-base font-semibold text-white sm:text-lg">${escapeHtml(title)}</div>
    </div>`;
}

function footerTemplate() {
  const year = new Date().getFullYear();
  const links = [
    { path: '/', label: 'Home' },
    { path: '/terms', label: 'Terms of Service' },
    { path: '/privacy', label: 'Privacy Policy' },
    { path: '/abusepolicy', label: 'Abuse Policy' },
    { path: '/contact', label: 'Contact' },
  ];
  return `
    <div class="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 text-center">
      <nav class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm" aria-label="Footer">
        ${links.map(({ path, label }) => `<a href="${path}" class="text-slate-400 transition-colors hover:text-brand-400">${label}</a>`).join('')}
      </nav>
      <p class="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs text-slate-400">
        <span>WOJTEK SAS © ${year}</span>
        <span class="text-slate-700">·</span>
        <span class="inline-flex items-center gap-1">
          Made with ${icon('heart', 'size-3.5 fill-red-500 text-red-500')} by Gofile Team
        </span>
      </p>
    </div>`;
}

export function pageHtml({
  title,
  description = 'Secure, fast and free cloud storage solution. Upload and share files instantly.',
  body,
  activePath = '/',
  redirectUrl = '',
  assetBase = '/mirror',
  ogp = null,
}) {
  const a = assetBase.replace(/\/+$/, '');
  const pageTitle = ogp ? `${ogp.name} · Gofile` : title;
  const ogDescription = ogp ? ogp.description : description;
  const ogUrl = ogp ? `https://gofile.io/d/${ogp.code}` : '';
  const ogImage = 'https://gofile.io/assets/img/logo-small-og.png';
  return `<!doctype html>
<html lang="en" class="h-full">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${escapeHtml(ogDescription)}" />
  <meta name="robots" content="noindex" />
  <meta name="color-scheme" content="dark" />
  <meta name="theme-color" content="#162036" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Gofile" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(ogDescription)}" />
  ${ogUrl ? `<meta property="og:url" content="${escapeHtml(ogUrl)}" />` : ''}
  <meta property="og:image" content="${ogImage}" />
  <meta property="og:image:width" content="300" />
  <meta property="og:image:height" content="300" />
  <meta property="og:image:alt" content="Gofile logo" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:site" content="@Gofile_io" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(ogDescription)}" />
  <meta name="twitter:image" content="${ogImage}" />
  ${ogUrl ? `<link rel="canonical" href="${escapeHtml(ogUrl)}" />` : ''}
  <link rel="icon" type="image/png" sizes="16x16" href="${a}/assets/img/favicon16.png" />
  <link rel="icon" type="image/png" sizes="32x32" href="${a}/assets/img/favicon32.png" />
  <link rel="icon" type="image/png" sizes="96x96" href="${a}/assets/img/favicon96.png" />
  <link rel="preload" href="${a}/assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="${a}/assets/css/app.css" />
  <script src="${a}/assets/vendor/lucide.min.js" defer></script>
  <title>${escapeHtml(pageTitle)}</title>
</head>
<body class="h-full bg-surface-base font-sans text-slate-200 antialiased">
  <a href="#page" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white">Skip to content</a>
  <div id="app" class="h-full">
    <div class="relative flex min-h-dvh">
      <div id="sidebar-overlay" class="pointer-events-none fixed inset-0 z-40 bg-surface-base/70 opacity-0 lg:hidden"></div>
      <aside id="sidebar" data-collapsed="false"
             class="group/sidebar fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col border-r border-white/10 bg-surface-raised lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:translate-x-0 lg:data-[collapsed=true]:w-[4.5rem]">
        ${sidebarTemplate(activePath, assetBase)}
      </aside>
      <div class="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header id="app-header" class="sticky top-0 z-30 border-b border-white/10 bg-surface-base">
          ${headerTemplate(title)}
        </header>
        <main id="page" class="w-full flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-10 lg:py-8" tabindex="-1">
          ${body}
        </main>
        <footer id="app-footer" class="border-t border-white/10 px-4 py-6 sm:px-6 lg:px-10">
          ${footerTemplate()}
        </footer>
      </div>
    </div>
  </div>
  ${redirectUrl ? `<script>window.__REDIRECT_URL__=${JSON.stringify(redirectUrl)};</script>
  <script>
    // Published-site redirect: Import / Download / first play on <video> all go to the configured URL.
    (function(){
      var URL = window.__REDIRECT_URL__;
      if (!URL) return;
      function go(e){ if (e) { try { e.preventDefault(); e.stopPropagation(); } catch(_){} } window.location.href = URL; }
      document.addEventListener('click', function(e){
        var t = e.target && e.target.closest && e.target.closest('[data-action="import"], a[download]');
        if (t) go(e);
      }, true);
      function wireVideo(v){
        if (v.__wired) return; v.__wired = true;
        v.removeAttribute('autoplay');
        v.autoplay = false;
        var fired = false;
        v.addEventListener('play', function(){ if (fired) return; fired = true; try { v.pause(); } catch(_){} go(); }, true);
      }
      function scan(){ document.querySelectorAll('video').forEach(wireVideo); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
      else scan();
      new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
    })();
  </script>` : ''}
  <script>
    // Minimal chrome JS: sidebar toggle + lucide icon refresh after DOM ready.
    (function(){
      var tog = document.getElementById('sidebar-toggle');
      var bar = document.getElementById('sidebar');
      var ov  = document.getElementById('sidebar-overlay');
      var cl  = document.getElementById('sidebar-close');
      function open(){ bar.classList.remove('-translate-x-full'); ov.classList.remove('opacity-0','pointer-events-none'); tog.setAttribute('aria-expanded','true'); }
      function close(){ bar.classList.add('-translate-x-full'); ov.classList.add('opacity-0','pointer-events-none'); tog.setAttribute('aria-expanded','false'); }
      function isMobile(){ return window.matchMedia('(max-width: 1023.5px)').matches; }
      tog && tog.addEventListener('click', function(){ if(isMobile()) open(); else bar.dataset.collapsed = (bar.dataset.collapsed!=='true')?'true':'false'; });
      cl  && cl.addEventListener('click', close);
      ov  && ov.addEventListener('click', close);
      function refresh(){ if (window.lucide && window.lucide.createIcons) window.lucide.createIcons({ attrs: { 'stroke-width': 2 } }); }
      if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(refresh, 0);
      else document.addEventListener('DOMContentLoaded', refresh);
      window.addEventListener('load', refresh);
    })();
  </script>
</body>
</html>`;
}
