/* LLN modals.js - Help + Settings modal shell (focus trap, inert background, focus restore). Page-agnostic: no state.js import, so it also loads on the guide (index.html). Settings content and wiring live in settings.js. */

/* #helpModal / #settingsModal sit after the entrypoint in the DOM, so elements are looked up lazily (at call time), never at load */
const MODAL_IDS = { help: ['helpModal', 'helpBtn', 'helpClose'], settings: ['settingsModal', 'settingsBtn', 'settingsClose'] };
const modalEl = (key, i) => document.getElementById(MODAL_IDS[key][i]);

/* ================= MODULE: Modals (Help + Settings: focus trap, inert background, focus restore) ================= */
export const Modals = (() => {
  let lastFocus = null;
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const openKey = () => Object.keys(MODAL_IDS).find(k => { const m = modalEl(k, 0); return m && !m.hidden; }) || null;
  const focusables = () => {
    const k = openKey(), m = k && modalEl(k, 0), card = m && m.querySelector('.modal-card');
    return card ? Array.from(card.querySelectorAll(FOCUSABLE)).filter(el => !el.hidden && !el.closest('[hidden]')) : [];
  };
  function setInert(on){
    [document.querySelector('header'), document.querySelector('main')].forEach(el => { if (el) el.toggleAttribute('inert', on); });
  }
  function toggle(key, forceOpen){
    const modal = modalEl(key, 0), btn = modalEl(key, 1);
    if (!modal) return;
    const open = typeof forceOpen === 'boolean' ? forceOpen : modal.hidden;
    const prev = openKey();
    if (open && !prev) lastFocus = document.activeElement; /* remember where focus was before opening */
    if (open){
      /* opening one closes the other */
      Object.keys(MODAL_IDS).forEach(k => {
        const m = modalEl(k, 0), b = modalEl(k, 1);
        if (k !== key && m && !m.hidden){ m.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); }
      });
    }
    modal.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', String(open));
    setInert(!!openKey());
    if (open){
      const c = modalEl(key, 2); if (c) c.focus();
    } else if (prev === key){
      const back = lastFocus && lastFocus.isConnected && typeof lastFocus.focus === 'function' ? lastFocus : btn;
      lastFocus = null;
      if (back) back.focus();
    }
  }
  /* Tab / Shift+Tab cycle inside the open .modal-card; Escape also closes from a focused field inside it */
  document.addEventListener('keydown', e => {
    const k = openKey();
    if (!k) return;
    if (e.key === 'Escape' && e.target && e.target.closest && e.target.closest('input,select,textarea') && modalEl(k, 0).contains(e.target)){
      e.preventDefault();
      toggle(k, false);
      return;
    }
    if (e.key !== 'Tab') return;
    const f = focusables();
    if (!f.length){ e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!modalEl(k, 0).contains(a)){ e.preventDefault(); first.focus(); }
    else if (e.shiftKey && a === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last){ e.preventDefault(); first.focus(); }
  });
  return { toggle, openKey };
})();
export function toggleHelpModal(forceOpen){ Modals.toggle('help', forceOpen); }
export function toggleSettingsModal(forceOpen){ Modals.toggle('settings', forceOpen); }

/* Help modal wiring (#helpBtn / #helpClose / backdrop), shared across pages. Settings controls are wired once, by settings.js. */
export function initModals(){
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#helpBtn')){ toggleHelpModal(); return; }
    if (t.closest('#helpClose') || t === modalEl('help', 0)) toggleHelpModal(false);
  });
}
