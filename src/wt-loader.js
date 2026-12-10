// Loads gofile.io's /js/wt.obf.js in a VM context and exposes generateWT.
// The obfuscated script defines globalThis.generateWT; this module reloads
// it periodically so the client keeps using a fresh secret.

import vm from 'node:vm';

const WT_URL = 'https://gofile.io/js/wt.obf.js';
const MAX_APP_AGE_MS = 5 * 60 * 60 * 1000; // under gofile's 6h cutoff
const RELOAD_EVERY_MS = 60 * 60 * 1000; // hourly refresh

let cached = null; // { generate: fn, loadedAt: number, source: string }
let loading = null;

async function fetchWtSource() {
  const res = await fetch(WT_URL, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`wt.obf.js ${res.status}`);
  return await res.text();
}

function buildContext(source) {
  const perf = { now: () => (Date.now() - startedAt) };
  const startedAt = Date.now();
  const ctx = {
    globalThis: null,
    window: null,
    document: {
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: () => ({ appendChild: () => {}, setAttribute: () => {}, style: {}, remove: () => {} }),
      body: { appendChild: () => {}, removeChild: () => {} },
      head: { appendChild: () => {}, removeChild: () => {} },
      readyState: 'complete',
    },
    navigator: { userAgent: 'Mozilla/5.0', language: 'en-US', platform: 'Linux' },
    location: { hostname: 'gofile.io', href: 'https://gofile.io/', protocol: 'https:' },
    performance: perf,
    __gfBoot: Date.now(),
    Date,
    Math,
    JSON,
    Array,
    Object,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    TypeError,
    URL,
    URLSearchParams,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    TextEncoder,
    TextDecoder,
    crypto: globalThis.crypto,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  new vm.Script(source, { filename: 'wt.obf.js' }).runInContext(ctx);
  if (typeof ctx.generateWT !== 'function') throw new Error('generateWT not defined after loading wt.obf.js');
  return { ctx, generate: (token) => ctx.generateWT(token), startedAt };
}

async function load() {
  const source = await fetchWtSource();
  const { generate, startedAt } = buildContext(source);
  cached = { generate, loadedAt: startedAt, source };
  return cached;
}

export async function generateWT(accountToken) {
  if (!cached || Date.now() - cached.loadedAt > Math.min(MAX_APP_AGE_MS, RELOAD_EVERY_MS)) {
    loading ??= load().finally(() => { loading = null; });
    await loading;
  }
  const result = cached.generate(accountToken);
  // The real generateWT returns a string (possibly via Promise).
  return typeof result?.then === 'function' ? await result : result;
}

export async function warmup() {
  if (!cached) await load();
}
