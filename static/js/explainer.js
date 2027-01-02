window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;

import { applyTranslations, t } from './i18n.js';
import { renderFormulaCallouts, decorateMathDom } from './dyscalculia-dom.js';
import { initLessonsPanel } from './lln-lessons.js';
import { initQuizPanel } from './quiz-bank-lln.js';

/* ============================================================================
   explainer.js - LLN Explain page
   Self-contained: no libraries, no build step. Load with a plain <script src>
   at the end of <body> (after the page markup).

   WHAT IT DOES
   - Theme, SFX and ambience controls live in the Settings modal (#settingsBtn),
     wired by static/js/settings.js (an ES module); this script no longer
     touches the theme.
   - 5-tab switcher: #tabPlain/#panelPlain, #tabLearn/#panelLearn,
     #tabMaths/#panelMaths, #tabExamples/#panelExamples,
     #tabTeachers/#panelTeachers. Adds ARIA tab/tabpanel
     attributes and supports click plus ArrowRight / ArrowLeft / Home / End.
     A tab or panel that is missing is skipped.
   - Key-stage sub-tabs inside #panelTeachers (KS3 / GCSE / A-Level), wired by
     initSubTabs() with the same ARIA and keyboard behaviour.
   - Playground navigation: #goPlaygroundBtn, #goPlaygroundBtnBottom,
     #topPlaygroundBtn and any [data-go-playground] element mark the intro as
     seen (localStorage 'lln-seen-intro') and go to playground.html. An <a> with
     an href (e.g. ./playground.html?preset=coin&spin=1) keeps its own href and
     query string; buttons without an href go to ./playground.html.
   ========================================================================== */
(() => {
  'use strict';

  const TABS = [
    ['tabPlain', 'panelPlain'],
    ['tabLearn', 'panelLearn'],
    ['tabMaths', 'panelMaths'],
    ['tabExamples', 'panelExamples'],
    ['tabTeachers', 'panelTeachers'],
    ['tabLessons', 'panelLessons'],
    ['tabTest', 'panelTest']
  ];
  const SUBTABS = [
    ['subtabKs3', 'subpanelKs3'],
    ['subtabGcse', 'subpanelGcse'],
    ['subtabAlevel', 'subpanelAlevel']
  ];
  const GCSE_TABS = [
    ['gcseTabFoundation', 'gcsePanelFoundation'],
    ['gcseTabHigher', 'gcsePanelHigher']
  ];

  const doc = document;

  function wireTabs(list){
    const pairs = list.map(ids => ({ tab: doc.getElementById(ids[0]), panel: doc.getElementById(ids[1]) })).filter(x => x.tab && x.panel);
    if (!pairs.length) return;
    pairs.forEach(x => {
      x.tab.setAttribute('role', 'tab');
      x.tab.setAttribute('aria-controls', x.panel.id);
      x.panel.setAttribute('role', 'tabpanel');
      x.panel.setAttribute('aria-labelledby', x.tab.id);
    });
    function setMode(index, focus){
      pairs.forEach((x, j) => {
        const on = j === index;
        x.tab.setAttribute('aria-selected', String(on));
        x.tab.setAttribute('tabindex', on ? '0' : '-1');
        x.panel.hidden = !on;
      });
      if (focus) pairs[index].tab.focus();
    }
    pairs.forEach((x, i) => {
      x.tab.addEventListener('click', () => setMode(i, false));
      x.tab.addEventListener('keydown', e => {
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        let next = -1;
        if (e.key === 'ArrowRight') next = (i + 1) % pairs.length;
        else if (e.key === 'ArrowLeft') next = (i - 1 + pairs.length) % pairs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = pairs.length - 1;
        if (next < 0) return;
        e.preventDefault();
        setMode(next, true);
      });
    });
    let start = pairs.findIndex(x => x.tab.getAttribute('aria-selected') === 'true');
    if (start < 0) start = 0;
    setMode(start, false);
  }
  function initTabs(){ wireTabs(TABS); }
  function initSubTabs(){ wireTabs(SUBTABS); }
  function initGcseTabs(){ wireTabs(GCSE_TABS); }

  function spotlightTargetForLink(el, href){
    let params = null;
    try { params = new URL(href || '', location.href).searchParams; } catch (e) {}
    if (!params) return '#spinBtn';
    const text = (el && el.textContent ? el.textContent : '').toLowerCase();
    if (params.has('batch')) return '#batchRun';
    if (params.has('until')) return '#untilBtn';
    if (params.get('stream') === '1'){
      if (params.has('scale') && text.includes('log')) return '#convScaleBtn';
      return '#streamBtn';
    }
    if (params.has('spin')){
      if (params.has('scale') && text.includes('log')) return '#convScaleBtn';
      const n = parseInt(params.get('spin'), 10);
      if ([1, 10, 100, 1000].includes(n)) return '[data-quick="' + n + '"]';
      return '#spinBtn';
    }
    if (params.get('overlay') === '1') return '#convAllBtn';
    if (params.get('mode') === 'gap') return '#convModeBtn';
    if (params.has('mean')) return '#convMeanBtn';
    if (params.has('scale')) return '#convScaleBtn';
    if (params.has('varhide')) return '#varToggle';
    if (params.has('preset')){
      const pk = params.get('preset');
      if (pk && /^[a-z]+$/.test(pk)) return '#presetGrid [data-preset="' + pk + '"]';
      return '#presetsCard';
    }
    return '#spinBtn';
  }
  function goToPlayground(targetUrl, targetSelector){
    try { localStorage.setItem('lln-seen-intro', '1'); } catch (e) {}
    if (targetSelector){
      try { sessionStorage.setItem('lln:tryit-target', JSON.stringify({ selector: targetSelector, ts: Date.now() })); } catch (e) {}
    }
    location.href = (typeof targetUrl === 'string' && targetUrl) ? targetUrl : './playground.html';
  }
  function initButtons(){
    doc.addEventListener('click', e => {
      const el = e.target && e.target.closest ? e.target.closest('[data-go-playground]') : null;
      if (!el) return;
      e.preventDefault();
      const href = el.tagName === 'A' ? el.getAttribute('href') : null;
      goToPlayground(href || undefined, spotlightTargetForLink(el, href));
    });
  }

  function updateDocumentTitle(){ doc.title = t('lln.documentTitle'); }
  function refreshDyscalculiaDom(){
    renderFormulaCallouts(doc);
    decorateMathDom(doc);
  }
  function handleLanguageChange(){
    applyTranslations(doc);
    updateDocumentTitle();
    refreshDyscalculiaDom();
  }
  function handleA11yChange(){
    refreshDyscalculiaDom();
  }

  function boot(){
    doc.addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target && (target.isContentEditable || (target.closest && target.closest('input,textarea,select')))) return;
      const settings = doc.getElementById('settingsModal');
      if (settings && !settings.hidden) return;
      const help = document.getElementById('helpModal');
      if (help && !help.hidden) return;
      const k = e.key.toLowerCase();
      if (k === 't') location.href = './questions.html';
      else if (k === 'm') goToPlayground();
      else if (k === 'i' && !location.pathname.endsWith('/lln.html')) location.href = './lln.html';
       else if (k === 'y') location.href = './index.html';
    });
    initTabs();
    initSubTabs();
    initGcseTabs();
    initButtons();
    initLessonsPanel();
    initQuizPanel();
    handleLanguageChange();
    window.addEventListener('lln:langchange', handleLanguageChange);
    window.addEventListener('lln:a11ychange', handleA11yChange);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
