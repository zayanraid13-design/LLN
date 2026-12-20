/* LLN util.js - shared constants, DOM/format helpers and canvas/colour helpers. */
import { t } from './i18n.js';
/* ================= UTILITIES ================= */
export const TAU = Math.PI * 2, HALF = Math.PI / 2;
export const DICE_TILT = -0.12;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NUMBER_LANGS = ['en', 'es', 'fr', 'tr', 'el', 'it', 'de', 'pt', 'nl', 'zh', 'pl', 'ru', 'hi', 'ur', 'syl', 'ar', 'id', 'si', 'ga', 'cy'];
function readStoredLang() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem('lln_lang') || localStorage.getItem('lln-lang');
    return NUMBER_LANGS.includes(saved) ? saved : null;
  } catch (_) { return null; }
}
const initialLang = readStoredLang() || 'en';
let activeLang = initialLang;
export function getNumberLang() { return readStoredLang() || activeLang || 'en'; }
export function isDyscalculia() { return typeof document !== 'undefined' && document.documentElement?.dataset?.dyscalculia === 'on'; }
export function nfFor(lang, options) {
  const opts = { useGrouping: true, notation: 'standard', ...(options || {}) };
  const code = NUMBER_LANGS.includes(lang) ? lang : 'en';
  try { return new Intl.NumberFormat(code, opts); }
  catch (_) {
    try { return new Intl.NumberFormat('en', opts); }
    catch (__) { return new Intl.NumberFormat('en'); }
  }
}
export let nf = nfFor(initialLang);
function syncNf(lang) {
  const code = NUMBER_LANGS.includes(lang) ? lang : 'en';
  activeLang = code;
  try { nf = nfFor(code); } catch (_) { try { nf = new Intl.NumberFormat('en'); } catch (__) { } }
}
if (typeof window !== 'undefined') {
  window.addEventListener('lln:langchange', e => { syncNf(e.detail?.lang || 'en'); });
}
function localizedLessThan(lang, value, frac, suffix = '') {
  const formatter = nfFor(lang, { minimumFractionDigits: frac, maximumFractionDigits: frac });
  const text = '< ' + formatter.format(Math.abs(value)) + suffix;
  if (value < 0) {
    let sign = '-';
    try {
      const parts = formatter.formatToParts(-1);
      let prefix = '';
      for (const part of parts) {
        if (part.type === 'integer' || part.type === 'decimal' || part.type === 'fraction' || part.type === 'group') break;
        prefix += part.value;
      }
      if (prefix) sign = prefix;
    } catch (_) { }
    return sign + text;
  }
  return text;
}
export function fmtNum(value, maxFrac = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return nfFor(getNumberLang(), { maximumFractionDigits: maxFrac, minimumFractionDigits: 0 }).format(n);
}
export function fmtDec(value, maxFrac = 4) {
  const raw = Number(value);
  if (!Number.isFinite(raw)) return String(value);
  const n = raw === 0 ? 0 : raw;
  const lang = getNumberLang();
  if (isDyscalculia() && n !== 0 && Math.abs(n) < 0.001) return localizedLessThan(lang, n < 0 ? -0.001 : 0.001, 3);
  let out = nfFor(lang, { maximumFractionDigits: maxFrac, minimumFractionDigits: 0, notation: 'standard' }).format(n);
  if (/e/i.test(out)) out = n.toFixed(Math.min(20, Math.max(0, maxFrac)));
  return out;
}
function plainPct(pct, maxFrac = 2) {
  const raw = Number(pct);
  if (!Number.isFinite(raw)) return String(pct) + '%';
  const n = raw === 0 ? 0 : raw;
  const lang = getNumberLang();
  if (isDyscalculia() && n !== 0 && Math.abs(n) < 0.1) return localizedLessThan(lang, n < 0 ? -0.1 : 0.1, 1, '%');
  let num = nfFor(lang, { maximumFractionDigits: maxFrac, minimumFractionDigits: 0 }).format(n);
  if (/e/i.test(num)) num = n.toFixed(Math.min(20, Math.max(0, maxFrac)));
  return num + '%';
}
export function fmtPct(pct, maxFrac = 2, options = {}) {
  if (options && options.natural) return fmtNaturalPct(pct, maxFrac);
  return plainPct(pct, maxFrac);
}
export function fmtPctNum(pct, maxFrac = 2) {
  const raw = Number(pct);
  if (!Number.isFinite(raw)) return String(pct);
  const n = raw === 0 ? 0 : raw;
  const lang = getNumberLang();
  if (isDyscalculia() && Math.abs(n) > 0 && Math.abs(n) < 0.1) return localizedLessThan(lang, n < 0 ? -0.1 : 0.1, 1);
  return nfFor(lang, { maximumFractionDigits: maxFrac, minimumFractionDigits: 0 }).format(n);
}
export function fmtCountOutOf(count, total, maxFrac = 0) {
  if (isDyscalculia()) return t('dys.freq.countOutOf', { count: fmtNum(count, maxFrac), total: fmtNum(total, maxFrac) });
  return fmtNum(count, maxFrac) + '/' + fmtNum(total, maxFrac);
}
function naturalFreq(pct, maxFrac) {
  const n = Number(pct);
  if (!Number.isFinite(n) || n === 0 || n === 100) return null;
  if (n > 0 && n < 1) {
    const lang = getNumberLang();
    const pctText = n < 0.1 ? localizedLessThan(lang, 0.1, 1, '%') : plainPct(n, maxFrac);
    return { key: 'dys.freq.under1OutOf100', pct: pctText };
  }
  if (n >= 1 && n < 100) {
    return { key: 'dys.freq.outOf100', pct: plainPct(n, maxFrac), n: fmtNum(clamp(Math.round(n), 1, 99)) };
  }
  return null;
}
export function fmtNaturalPct(pct, maxFrac = 2) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return plainPct(pct, maxFrac);
  if (!isDyscalculia()) return plainPct(n, maxFrac);
  const info = naturalFreq(n, maxFrac);
  if (!info) return plainPct(n, maxFrac);
  return t(info.key, info.key === 'dys.freq.outOf100' ? { pct: info.pct, n: info.n } : { pct: info.pct });
}
export function naturalPctParts(pct, maxFrac = 2) {
  const main = plainPct(pct, maxFrac);
  if (!isDyscalculia()) return { main, nat: '' };
  const info = naturalFreq(pct, maxFrac);
  if (!info) return { main, nat: '' };
  const nat = (info.key === 'dys.freq.outOf100'
    ? t(info.key, { pct: '', n: info.n })
    : t(info.key, { pct: '' })).trim();
  return { main, nat };
}
function plainDecText(value, maxFrac) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return nfFor(getNumberLang(), { maximumFractionDigits: maxFrac, minimumFractionDigits: 0 }).format(n === 0 ? 0 : n);
}
export function fmtNaturalProb(prob, maxFrac = 4) {
  const p = Number(prob);
  if (!isDyscalculia() || !Number.isFinite(p) || p < 0 || p > 1) return fmtDec(prob, maxFrac);
  if (p === 0) return fmtNaturalPct(0, maxFrac);
  if (p === 1) return fmtNaturalPct(100, maxFrac);
  if (p < 0.001) {
    const digits = Math.max(maxFrac, Math.min(12, Math.ceil(-Math.log10(p)) + 1));
    return t('dys.freq.under1InN', { dec: plainDecText(p, digits), denom: fmtNum(1000) });
  }
  const recip = 1 / p;
  const denom = Math.round(recip);
  if (denom < 2) {
    const info = naturalFreq(p * 100, maxFrac);
    if (info && info.key === 'dys.freq.outOf100') return t(info.key, { pct: info.pct, n: info.n });
    return fmtDec(p, maxFrac);
  }
  if (Math.abs(recip - denom) < 1e-9 * Math.max(1, recip)) return fmtCountOutOf(1, denom);
  return t('dys.freq.oneInN', { dec: fmtDec(p, maxFrac), denom: fmtNum(denom) });
}
export function isoText(text) { return '\u2066' + String(text) + '\u2069'; }
export function numIso(html) { return '<span class="num-iso" dir="ltr">' + String(html) + '</span>'; }
const rmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
function computeReduced(){ if (typeof document !== 'undefined'){ const rm = document.documentElement.dataset.rm; if (rm === 'on') return true; if (rm === 'off') return false; } return !!(rmQuery && rmQuery.matches); }
export let reduced = computeReduced();
function refreshReduced(){ reduced = computeReduced(); }
if (rmQuery && typeof rmQuery.addEventListener === 'function') rmQuery.addEventListener('change', refreshReduced);
else if (rmQuery && typeof rmQuery.addListener === 'function') rmQuery.addListener(refreshReduced);
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') new MutationObserver(refreshReduced).observe(document.documentElement, { attributes: true, attributeFilter: ['data-rm'] });
export const DISPLAY = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "JetBrains Mono", "Cascadia Code", monospace';
export const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k,v); return true; } catch(e){ return false; } }
};
export const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const r4 = x => Math.round(x * 1e4) / 1e4;
export const MAX_VARS = 10000, MAX_CUSTOM = 100000, RENDER_CAP = 200; /* DOM rows capped; state/sim stay full-size */

export function parseColor(h){
  if (h[0] === '#'){ const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = String(h).match(/(\d+)[, ]+(\d+)[, ]+(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
}
export function mix(h1, h2, t){ const a = parseColor(h1), b = parseColor(h2); return 'rgb(' + a.map((c,i) => Math.round(c + (b[i] - c) * t)).join(',') + ')'; }
export function rgba(h, al){ const c = parseColor(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + al + ')'; }
export function labelOn(h){ const c = parseColor(h); return (0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]) > 110 ? '#221a3f' : '#ffffff'; }
export function rr(ctx, x, y, w, h, r){
  r = Math.min(r, h/2, w/2);
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
}
