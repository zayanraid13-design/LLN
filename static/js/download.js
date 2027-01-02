/* download.js: loads the same-origin SHA-256 checksum for LLN-Offline.zip on the hosted HTTPS
   site and shows a fallback link to the GitHub release asset when it cannot load (including
   local HTTP previews and the extracted offline bundle, which does not contain the checksum).
   Safe to import in Node: browser globals are only touched inside guards. */
import { t, applyTranslations } from './i18n.js';

export const CHECKSUM_PATH = './static/LLN-Offline.zip.sha256';
export const DOWNLOAD_ZIP_URL = 'https://github.com/zayanraid13-design/LLN/releases/latest/download/LLN-Offline.zip';
export const RELEASES_PAGE_URL = 'https://github.com/zayanraid13-design/LLN/releases/latest';
export const FALLBACK_CHECKSUM_URL = 'https://github.com/zayanraid13-design/LLN/releases/latest/download/LLN-Offline.zip.sha256';

const CHECKSUM_RE = /^[0-9a-fA-F]{64}$/;
let lastResult = null;

export function isValidChecksum(value) {
  return typeof value === 'string' && CHECKSUM_RE.test(value.trim());
}

export async function loadChecksum(fetchImpl = globalThis.fetch, url = CHECKSUM_PATH) {
  if (typeof fetchImpl !== 'function') return { ok: false, reason: 'fetch' };
  let response;
  try {
    response = await fetchImpl(url, { cache: 'no-store' });
  } catch (_) {
    return { ok: false, reason: 'network' };
  }
  if (!response || !response.ok) return { ok: false, reason: 'http' };
  let text;
  try {
    text = await response.text();
  } catch (_) {
    return { ok: false, reason: 'fetch' };
  }
  if (!isValidChecksum(text)) return { ok: false, reason: 'validation' };
  return { ok: true, hash: text.trim() };
}

export async function initChecksum(doc = document, fetchImpl = globalThis.fetch) {
  const byId = id => (doc && typeof doc.getElementById === 'function' ? doc.getElementById(id) : null);
  const valueEl = byId('checksumValue');
  const fallbackEl = byId('checksumFallback');
  const fallbackLink = byId('checksumFallbackLink');
  const statusEl = byId('checksumStatus');

  // The checksum file ships with the hosted HTTPS site only (never inside the ZIP).
  // HTTP previews and the extracted offline bundle use the GitHub fallback link, so they make zero failing requests.
  const loc = doc && doc.defaultView && doc.defaultView.location;
  const result = (loc && loc.protocol && loc.protocol !== 'https:')
    ? { ok: false, reason: 'offline' }
    : await loadChecksum(fetchImpl);
  lastResult = result;
  if (result.ok) {
    if (valueEl) {
      valueEl.textContent = result.hash;
      valueEl.hidden = false;
    }
    if (fallbackEl) fallbackEl.hidden = true;
    if (statusEl) statusEl.textContent = t('download.checksum.verified');
  } else {
    if (valueEl) {
      valueEl.textContent = '';
      valueEl.hidden = true;
    }
    if (fallbackEl) fallbackEl.hidden = false;
    if (fallbackLink) fallbackLink.href = FALLBACK_CHECKSUM_URL;
    if (statusEl) statusEl.textContent = t('download.checksum.unavailable');
  }
  return result;
}

function updateTitle() {
  document.title = t('download.documentTitle');
}

function refreshStatus() {
  if (!lastResult) return;
  const statusEl = document.getElementById('checksumStatus');
  if (statusEl) statusEl.textContent = t(lastResult.ok ? 'download.checksum.verified' : 'download.checksum.unavailable');
}

function handleLanguageChange() {
  applyTranslations(document);
  updateTitle();
  refreshStatus();
}

function boot() {
  updateTitle();
  applyTranslations(document);
  initChecksum(document).then(result => {
    lastResult = result;
    refreshStatus();
  }).catch(() => {
    lastResult = { ok: false, reason: 'network' };
    refreshStatus();
  });
  if (typeof window !== 'undefined') window.addEventListener('lln:langchange', handleLanguageChange);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
