window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;

/* ui-motion.js - precision-instrument DOM enhancer and lightweight navigation helpers.
   No decorative motion: dropdowns, topbar state, back-to-top, editorial split rows,
   Tufte 95% band range bars, i18n inline-style sanitising, numeric input ergonomics. */
(() => {
  'use strict';

  const root = document.documentElement;
  const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
  const HOVER_FINE_QUERY = '(hover: hover) and (pointer: fine)';
  const reduceMq = window.matchMedia ? window.matchMedia(REDUCE_QUERY) : null;
  const hoverFineMq = window.matchMedia ? window.matchMedia(HOVER_FINE_QUERY) : null;

  const BACK_TO_TOP = { en: 'Back to top', es: 'Volver arriba', fr: 'Retour en haut', de: 'Zurück nach oben', pt: 'Voltar ao topo', nl: 'Terug naar boven', zh: '返回顶部', pl: 'Wróć na górę', ru: 'Наверх', hi: 'ऊपर जाएं', ur: 'اوپر جائیں', syl: 'উপরে যাও', ar: 'العودة للأعلى', id: 'Kembali ke atas', tr: 'Başa dön', el: 'Επιστροφή στην κορυφή', it: 'Torna su', si: 'ඉහළට යන්න', ga: 'Ar ais go barr', cy: "Yn ôl i'r brig" };

  function motionOn() {
    const rm = root.dataset.rm;
    if (rm === 'on') return false;
    if (rm === 'off') return true;
    return !(reduceMq && reduceMq.matches);
  }

  let backToTopBtn = null;
  let topbarEls = [];
  const dropdownControllers = [];
  const observedI18n = new WeakSet();

  /* ================= STICKY TOPBAR + BACK TO TOP ================= */
  function updateScrollState() {
    const y = window.scrollY || window.pageYOffset || 0;
    for (const bar of topbarEls) bar.classList.toggle('is-scrolled', y > 8);
    if (backToTopBtn) backToTopBtn.hidden = y <= 400;
  }

  function syncBackToTopLabel() {
    if (!backToTopBtn) return;
    const span = backToTopBtn.querySelector('[data-i18n]');
    if (!span) return;
    const lang = root.lang || 'en';
    const current = span.textContent.trim();
    if (BACK_TO_TOP[lang] && (!current || current === 'common.backToTop')) span.textContent = BACK_TO_TOP[lang];
    const label = span.textContent.trim();
    if (label) {
      backToTopBtn.setAttribute('aria-label', label);
      backToTopBtn.title = label;
    }
  }

  function mountBackToTop() {
    const existing = document.getElementById('backToTopBtn');
    if (existing) { backToTopBtn = existing; return; }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'backToTopBtn';
    btn.hidden = true;
    const lang = root.lang || 'en';
    const fallback = BACK_TO_TOP[lang] || BACK_TO_TOP.en;
    btn.setAttribute('aria-label', fallback);
    btn.setAttribute('data-i18n-aria', 'common.backToTop');
    btn.setAttribute('title', fallback);
    btn.setAttribute('data-i18n-title', 'common.backToTop');
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg><span data-i18n="common.backToTop">' + fallback + '</span>';
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: motionOn() ? 'smooth' : 'auto' });
    });
    document.body.appendChild(btn);
    backToTopBtn = btn;
  }

  function syncTopbarHeight() {
    let max = 0;
    for (const bar of topbarEls) max = Math.max(max, bar.getBoundingClientRect().height);
    if (max > 0) root.style.setProperty('--topbar-h', Math.round(max) + 'px');
  }

  function initTopbar() {
    topbarEls = Array.from(document.querySelectorAll('.topbar'));
    mountBackToTop();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', syncTopbarHeight, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncTopbarHeight);
      for (const bar of topbarEls) ro.observe(bar);
    }
    updateScrollState();
    syncTopbarHeight();
  }

  /* ================= SMOOTH IN-PAGE ANCHORS ================= */
  function initAnchors() {
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const link = target && target.closest('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (href.length < 2 || href.startsWith('#cfg=')) return;
      let id = href.slice(1);
      try { id = decodeURIComponent(id); } catch (_) {}
      const dest = id ? document.getElementById(id) : null;
      if (!dest) return;
      e.preventDefault();
      dest.scrollIntoView({ behavior: motionOn() ? 'smooth' : 'auto', block: 'start' });
      if (dest.matches('a[href], button, input, select, textarea, [tabindex]')) {
        try { dest.focus({ preventScroll: true }); } catch (_) { try { dest.focus(); } catch (_) {} }
      }
      try { history.replaceState(null, '', '#' + encodeURIComponent(id)); } catch (_) {}
    });
  }

  /* ================= ACCESSIBLE DROPDOWN MENUS ================= */
  function initDropdowns() {
    const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));
    if (!dropdowns.length) return;
    const closeAll = (except) => {
      for (const c of dropdownControllers) if (c.dd !== except) c.close(false);
    };

    dropdowns.forEach((dd) => {
      const trigger = dd.querySelector('.nav-dropdown-trigger');
      const menu = dd.querySelector('.nav-dropdown-menu');
      if (!trigger || !menu) return;
      let closeTimer = 0;
      let hoverOpened = false;

      const items = () => Array.from(menu.querySelectorAll('a[href], button:not(:disabled), [role="menuitem"]'));
      const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';

      const open = (focusWhich) => {
        window.clearTimeout(closeTimer);
        closeAll(dd);
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        dd.classList.add('is-open');
        if (focusWhich) {
          const list = items();
          const item = focusWhich === 'last' ? list[list.length - 1] : list[0];
          if (item) item.focus();
        }
      };

      const close = (restoreFocus) => {
        window.clearTimeout(closeTimer);
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        dd.classList.remove('is-open');
        hoverOpened = false;
        if (restoreFocus) trigger.focus();
      };

      dropdownControllers.push({ dd, close });

      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        if (isOpen()) {
          if (hoverOpened) { hoverOpened = false; return; }
          close(false);
        } else {
          hoverOpened = false;
          open(null);
        }
      });

      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isOpen()) open(null);
          const list = items();
          if (list.length) (e.key === 'ArrowDown' ? list[0] : list[list.length - 1]).focus();
        } else if (e.key === 'Escape' && isOpen()) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        }
      });

      menu.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close(true);
          return;
        }
        if (e.key === 'Tab') { close(false); return; }
        const list = items().filter((el) => !el.hidden);
        if (!list.length) return;
        const idx = list.indexOf(document.activeElement);
        let next = -1;
        if (e.key === 'ArrowDown') next = idx < 0 ? 0 : (idx + 1) % list.length;
        else if (e.key === 'ArrowUp') next = idx < 0 ? list.length - 1 : (idx - 1) % list.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = list.length - 1;
        if (next >= 0) { e.preventDefault(); list[next].focus(); }
      });

      dd.addEventListener('focusout', () => {
        window.setTimeout(() => {
          if (!dd.contains(document.activeElement)) close(false);
        }, 0);
      });

      const canHover = () => !!(hoverFineMq && hoverFineMq.matches);
      dd.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch' || !canHover()) return;
        window.clearTimeout(closeTimer);
        if (!isOpen()) { open(null); hoverOpened = true; }
      });
      dd.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch' || !canHover()) return;
        window.clearTimeout(closeTimer);
        closeTimer = window.setTimeout(() => {
          if (!dd.matches(':hover') && !dd.contains(document.activeElement)) close(false);
        }, 160);
      });

      document.addEventListener('click', (e) => {
        const t = e.target instanceof Node ? e.target : null;
        if (isOpen() && t && !dd.contains(t)) close(false);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      for (const c of dropdownControllers) {
        const trigger = c.dd.querySelector('.nav-dropdown-trigger');
        if (trigger && trigger.getAttribute('aria-expanded') === 'true') c.close(true);
      }
    });
  }

  /* ================= EDITORIAL SPLIT ROWS + BAND RANGE BARS ================= */
  const COMPANION_SELECTOR = '.compare-table-wrap, .compare-table, table, .math-block, .formula, .svg-diagram, figure, .callout, .steps, .math-cases, .mc-custom-panel, pre, .dys-callout, .hub-actions, .chart-note, .mc-integrand-desc';
  const HEADING_SELECTOR = 'h2, h3, h4';
  const BANDS = [[20, 80], [40.2, 59.8], [46.9, 53.1], [49.0, 51.0]];

  function sanitizeI18nStyles(scope) {
    const hosts = [];
    if (scope instanceof Element && scope.matches('[data-i18n-html]')) hosts.push(scope);
    if (scope && scope.querySelectorAll) hosts.push(...scope.querySelectorAll('[data-i18n-html]'));
    for (const host of hosts) {
      const styled = [];
      if (host.hasAttribute('style')) styled.push(host);
      host.querySelectorAll('[style]').forEach((el) => styled.push(el));
      for (const el of styled) {
        const css = (el.getAttribute('style') || '').toLowerCase();
        if (css.includes('--success') || css.includes('success') || css.includes('#16a34a')) el.classList.add('tone-good');
        if (css.includes('--warning') || css.includes('warning') || css.includes('#d97706')) el.classList.add('tone-warn');
        el.removeAttribute('style');
      }
    }
  }

  function enhanceBandTable(table) {
    if (!table || table.dataset.bandBars === '1') return;
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    if (rows.length !== 4) return;
    const headRow = table.querySelector('thead tr');
    if (headRow && !headRow.querySelector('.band-col')) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.className = 'band-col';
      th.setAttribute('aria-hidden', 'true');
      headRow.appendChild(th);
    }
    rows.forEach((tr, i) => {
      if (tr.querySelector('.band-col')) return;
      const bandCell = tr.children[1];
      if (bandCell) bandCell.classList.add('band-text');
      tr.classList.add('band-r' + (i + 1));
      const td = document.createElement('td');
      td.className = 'band-col band-cell';
      td.setAttribute('aria-hidden', 'true');
      td.dataset.lo = String(BANDS[i][0]);
      td.dataset.hi = String(BANDS[i][1]);
      td.innerHTML = '<span class="band-track"><span class="band-fill"></span><span class="band-tick"></span></span>';
      tr.appendChild(td);
    });
    table.dataset.bandBars = '1';
  }

  function unwrapSplit(card) {
    const wrappers = Array.from(card.children).filter((el) => el.matches('.split-copy, .split-companion'));
    for (const wrap of wrappers) {
      while (wrap.firstChild) card.insertBefore(wrap.firstChild, wrap);
      wrap.remove();
    }
    card.classList.remove('editorial-split', 'split-single', 'split-heading-only');
  }

  function enhanceCard(card) {
    const nodes = Array.from(card.children);
    if (!nodes.length) return;
    const copyWrap = nodes.length === 1 && nodes[0].matches('.split-copy') ? nodes[0] : null;
    const compWrap = nodes.length === 2 && nodes[1].matches('.split-companion') ? nodes[1] : null;
    const already = card.classList.contains('editorial-split') && (
      (copyWrap && nodes.length === 1 && card.classList.contains('split-single')) ||
      (copyWrap && compWrap && nodes.length === 2)
    );
    if (already) return;
    if (nodes.some((el) => el.matches('.split-copy, .split-companion'))) unwrapSplit(card);
    const source = Array.from(card.children);
    if (!source.length) return;
    const copyNodes = [];
    const compNodes = [];
    for (const el of source) {
      if (el.matches(COMPANION_SELECTOR)) compNodes.push(el);
      else copyNodes.push(el);
    }
    if (!copyNodes.length) { compNodes.forEach((el) => copyNodes.push(el)); compNodes.length = 0; }
    const copy = document.createElement('div');
    copy.className = 'split-copy';
    for (const el of copyNodes) copy.appendChild(el);
    card.appendChild(copy);
    card.classList.add('editorial-split');
    if (compNodes.length) {
      const comp = document.createElement('div');
      comp.className = 'split-companion';
      for (const el of compNodes) comp.appendChild(el);
      card.appendChild(comp);
      const proseCount = copyNodes.filter((el) => !el.matches(HEADING_SELECTOR)).length;
      if (proseCount === 0) card.classList.add('split-heading-only');
    } else {
      card.classList.add('split-single');
    }
  }

  function enhanceAll(scope = document) {
    sanitizeI18nStyles(scope);
    const grids = [];
    if (scope instanceof Element && scope.matches('.grid')) grids.push(scope);
    if (scope && scope.querySelectorAll) grids.push(...scope.querySelectorAll('.grid'));
    for (const grid of grids) {
      for (const card of Array.from(grid.children)) {
        if (card.matches('.card')) enhanceCard(card);
      }
    }
    document.querySelectorAll('[data-i18n-html="lln.plain.card3"] table.compare-table').forEach(enhanceBandTable);
  }

  let enhanceRaf = 0;
  function scheduleEnhance() {
    if (enhanceRaf) return;
    enhanceRaf = requestAnimationFrame(() => {
      enhanceRaf = 0;
      enhanceAll(document);
    });
  }

  function initEnhance() {
    enhanceAll(document);
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(scheduleEnhance);
      document.querySelectorAll('[data-i18n-html]').forEach((el) => {
        if (observedI18n.has(el)) return;
        observedI18n.add(el);
        observer.observe(el, { childList: true });
      });
    }
    window.addEventListener('lln:langchange', () => {
      syncBackToTopLabel();
      scheduleEnhance();
      window.setTimeout(scheduleEnhance, 0);
    });
  }

  /* ================= NUMERIC INPUT + RESET ERGONOMICS ================= */
  function initInputErgonomics() {
    document.addEventListener('focusin', (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement)) return;
      if (!el.matches('input[type="number"], input[inputmode="numeric"], input[inputmode="decimal"]')) return;
      if (el.disabled || el.readOnly) return;
      el.dataset.selectAt = String(window.performance ? Math.round(window.performance.now()) : Date.now());
      try { el.select(); } catch (_) {}
    });
    document.addEventListener('mouseup', (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || !el.dataset.selectAt) return;
      const now = window.performance ? window.performance.now() : Date.now();
      if (now - Number(el.dataset.selectAt) < 180) e.preventDefault();
      delete el.dataset.selectAt;
    });
    document.addEventListener('click', (e) => {
      const el = e.target instanceof Element ? e.target.closest('#resetBtn, #mcResetBtn') : null;
      if (el) el.classList.remove('is-modified');
    });
  }

  function init() {
    initDropdowns();
    initTopbar();
    initAnchors();
    initEnhance();
    initInputErgonomics();
    syncBackToTopLabel();
    root.classList.remove('lln-i18n-pending');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
