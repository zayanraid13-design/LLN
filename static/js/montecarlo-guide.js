import { applyTranslations } from './i18n.js';
import { renderFormulaCallouts, decorateMathDom } from './dyscalculia-dom.js';
window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;
(() => {
  const pairs = [['tabDart','panelDart'],['tabIntegral','panelIntegral'],['tabBuffon','panelBuffon'],['tabBudget','panelBudget']].map(([a,b]) => ({ tab: document.getElementById(a), panel: document.getElementById(b) }));
  const set = (i, focus = false) => pairs.forEach((p,j) => { p.tab.setAttribute('aria-selected', String(i === j)); p.tab.tabIndex = i === j ? 0 : -1; p.panel.hidden = i !== j; if (focus && i === j) p.tab.focus(); });
  pairs.forEach((p,i) => { p.tab.addEventListener('click', () => set(i)); p.tab.addEventListener('keydown', e => { let j = i; if (e.key === 'ArrowRight') j = (i + 1) % pairs.length; else if (e.key === 'ArrowLeft') j = (i + pairs.length - 1) % pairs.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = pairs.length - 1; else return; e.preventDefault(); set(j, true); }); });
  set(0);
  document.addEventListener('click', e => {
    const link = e.target && e.target.closest ? e.target.closest('[data-go-mc]') : null;
    if (link) { try { localStorage.setItem('lln-seen-intro', '1'); } catch (_) {} }
  });
  document.addEventListener('keydown', e => {
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
    const t=e.target;
    if(t&&(t.isContentEditable||(t.closest&&t.closest('input,textarea,select'))))return;
    const settings=document.getElementById('settingsModal');
    const help=document.getElementById('helpModal');
    if((settings&&!settings.hidden)||(help&&!help.hidden))return;
    const k=e.key.toLowerCase();
    if(k==='m'){
      try{localStorage.setItem('lln-seen-intro','1')}catch(_){}
      location.href='./montecarlo.html';
    }else if(k==='t')location.href='./questions.html';
    else if(k==='y')location.href='./index.html';
  });
  function refresh(){
    applyTranslations(document);
    renderFormulaCallouts(document);
    decorateMathDom(document);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, { once: true });
  else refresh();
  window.addEventListener('lln:langchange', refresh);
  window.addEventListener('lln:a11ychange', refresh);
})();
