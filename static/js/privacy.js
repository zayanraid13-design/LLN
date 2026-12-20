window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;

import { t, applyTranslations } from './i18n.js';
import { Settings } from './settings.js';
import { decorateMathDom } from './dyscalculia-dom.js';

/* privacy.html: clears functional browser storage on request, keeps the
   status line and document title in sync with the active language, and
   supports the shared 'y' shortcut back to Home. */

const CLEAR_BTN_ID = 'clearBrowserDataBtn';
const CLEAR_STATUS_ID = 'clearBrowserDataStatus';

function updateDocumentTitle(){
  document.title = t('privacy.documentTitle');
}

function handleLanguageChange(){
  applyTranslations(document);
  updateDocumentTitle();
  const status = document.getElementById(CLEAR_STATUS_ID);
  if (status && !status.hidden) status.textContent = t('privacy.clearSuccess');
  decorateMathDom(document);
}

function handleA11yChange(){
  decorateMathDom(document);
}

function clearSavedData(){
  try { localStorage.clear(); } catch (_) {}
  try { sessionStorage.clear(); } catch (_) {}
  Settings.syncUi();
  const message = t('privacy.clearSuccess');
  const status = document.getElementById(CLEAR_STATUS_ID);
  if (status){
    status.hidden = false;
    status.textContent = message;
  }
  Settings.toast(message, { type: 'success' });
}

function boot(){
  document.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target;
    if (target && (target.isContentEditable || (target.closest && target.closest('input,textarea,select')))) return;
    const settings = document.getElementById('settingsModal');
    if (settings && !settings.hidden) return;
    const help = document.getElementById('helpModal');
    if (help && !help.hidden) return;
    if (e.key.toLowerCase() === 'y') location.href = './index.html';
  });

  const btn = document.getElementById(CLEAR_BTN_ID);
  if (btn) btn.addEventListener('click', clearSavedData);

  window.addEventListener('lln:langchange', handleLanguageChange);
  window.addEventListener('lln:a11ychange', handleA11yChange);
  updateDocumentTitle();
  decorateMathDom(document);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
