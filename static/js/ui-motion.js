window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;

/* ui-motion.js - zero-dependency micro-interactions for the Probability Simulator suite. */
(() => {
  'use strict';

  const root = document.documentElement;
  const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
  const FINE_QUERY = '(pointer: fine)';
  const HOVER_FINE_QUERY = '(hover: hover) and (pointer: fine)';
  const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, [role="tab"], [role="button"], .lg-chip, .dist-row, #resultsBody tr[data-id]';
  const MAGNETIC_SELECTOR = '.cta-btn, #spinBtn, #mcRunBtn, #makeQuestionBtn';
  const TILT_SELECTOR = '.wrap > .grid > .card, .wrap > .footer-cta, .wrap > .privacy-card';
  const REVEAL_SELECTOR = '.wrap > .grid > .card, .wrap > .footer-cta, .wrap > .privacy-card';

  const reduceMq = window.matchMedia ? window.matchMedia(REDUCE_QUERY) : null;
  const fineMq = window.matchMedia ? window.matchMedia(FINE_QUERY) : null;
  const hoverFineMq = window.matchMedia ? window.matchMedia(HOVER_FINE_QUERY) : null;

  const BACK_TO_TOP = { en: 'Back to top', es: 'Volver arriba', fr: 'Retour en haut', de: 'Zurück nach oben', pt: 'Voltar ao topo', nl: 'Terug naar boven', zh: '返回顶部', pl: 'Wróć na górę', ru: 'Наверх', hi: 'ऊपर जाएं', ur: 'اوپر جائیں', syl: 'উপরে যাও', ar: 'العودة للأعلى', id: 'Kembali ke atas', tr: 'Başa dön', el: 'Επιστροφή στην κορυφή', it: 'Torna su', si: 'ඉහළට යන්න', ga: 'Ar ais go barr', cy: "Yn ôl i'r brig" };

  const isFinePointer = () => !!(fineMq && fineMq.matches);
  function motionOn() {
    const rm = root.dataset.rm;
    if (rm === 'on') return false;
    if (rm === 'off') return true;
    return !(reduceMq && reduceMq.matches);
  }
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  let magneticButtons = [];
  let tiltCards = [];
  let spotlightCards = [];
  let cursorEl = null;
  let cursorRaf = 0;
  let cursorX = 0;
  let cursorY = 0;
  let revealObserver = null;
  let revealEls = [];
  let backToTopBtn = null;
  let topbarEls = [];
  const dropdownControllers = [];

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
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg><span data-i18n="common.backToTop">' + fallback + '</span>';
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
          if (hoverOpened) { hoverOpened = false; return; } /* first click pins a hover-opened menu */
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
        else if (e.key === 'ArrowUp') next = idx < 0 ? list.length - 1 : (idx - 1 + list.length) % list.length;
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

  /* ================= MAGNETIC PRIMARY BUTTONS ================= */
  function resetMagnetic(btn, smooth) {
    if (!btn) return;
    btn.style.setProperty('--mag-x', '0px');
    btn.style.setProperty('--mag-y', '0px');
    if (smooth && motionOn() && isFinePointer()) {
      btn.classList.add('is-mag-reset');
      window.setTimeout(() => btn.classList.remove('is-mag-reset'), 320);
    } else {
      btn.classList.remove('is-mag-reset');
    }
  }

  function initMagnetic() {
    if (!isFinePointer()) return;
    magneticButtons = Array.from(document.querySelectorAll(MAGNETIC_SELECTOR));
    magneticButtons.forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || !isFinePointer() || !motionOn()) return;
        if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') { resetMagnetic(btn, false); return; }
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        const mx = clamp((dx / (rect.width / 2)) * 3.5, -3.5, 3.5);
        const my = clamp((dy / (rect.height / 2)) * 3.5, -3.5, 3.5);
        btn.classList.remove('is-mag-reset');
        btn.style.setProperty('--mag-x', mx.toFixed(2) + 'px');
        btn.style.setProperty('--mag-y', my.toFixed(2) + 'px');
      }, { passive: true });
      const leave = () => resetMagnetic(btn, true);
      btn.addEventListener('pointerleave', leave);
      btn.addEventListener('pointercancel', leave);
    });
  }

  /* ================= 3D TILT CARDS (HUB + GUIDES ONLY) ================= */
  function resetTilt(card) {
    if (!card) return;
    card.classList.remove('is-tilting');
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
  }

  function initTilt() {
    if (!isFinePointer() || root.dataset.motion !== 'hub') return;
    tiltCards = Array.from(document.querySelectorAll(TILT_SELECTOR)).filter((card) => !card.querySelector('canvas, input, select, textarea, form'));
    tiltCards.forEach((card) => {
      card.classList.add('tilt-card');
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || !isFinePointer() || !motionOn()) return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.classList.add('is-tilting');
        card.style.setProperty('--tilt-x', clamp(-py * 6, -3, 3).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-y', clamp(px * 6, -3, 3).toFixed(2) + 'deg');
      }, { passive: true });
      const leave = () => resetTilt(card);
      card.addEventListener('pointerleave', leave);
      card.addEventListener('pointercancel', leave);
    });
  }

  /* ================= CARD SPOTLIGHT (NON-CANVAS CARDS) ================= */
  function initSpotlight() {
    if (!isFinePointer()) return;
    spotlightCards = Array.from(document.querySelectorAll('.card')).filter((card) => !card.querySelector('canvas'));
    spotlightCards.forEach((card) => {
      card.classList.add('spotlight-card');
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || !isFinePointer() || !motionOn()) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left).toFixed(1) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top).toFixed(1) + 'px');
      }, { passive: true });
      const leave = () => {
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      };
      card.addEventListener('pointerleave', leave);
      card.addEventListener('pointercancel', leave);
    });
  }

  /* ================= CUSTOM CURSOR ================= */
  function hideCursor() {
    if (cursorRaf) { window.cancelAnimationFrame(cursorRaf); cursorRaf = 0; }
    if (!cursorEl) return;
    cursorEl.classList.add('is-hidden');
    cursorEl.classList.remove('is-visible', 'is-interactive');
  }

  function cursorEnabled() {
    return root.dataset.cursor !== 'off';
  }

  function initCursor() {
    if (!isFinePointer()) return;
    const el = document.createElement('div');
    el.className = 'custom-cursor';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    cursorEl = el;

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !isFinePointer() || !motionOn() || !cursorEnabled()) { hideCursor(); return; }
      cursorX = e.clientX;
      cursorY = e.clientY;
      if (!cursorRaf) {
        cursorRaf = window.requestAnimationFrame(() => {
          cursorRaf = 0;
          if (!cursorEl) return;
          cursorEl.style.setProperty('--cx', cursorX + 'px');
          cursorEl.style.setProperty('--cy', cursorY + 'px');
        });
      }
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest('canvas')) {
        cursorEl.classList.add('is-hidden');
        cursorEl.classList.remove('is-visible', 'is-interactive');
        return;
      }
      cursorEl.classList.remove('is-hidden');
      cursorEl.classList.add('is-visible');
      cursorEl.classList.toggle('is-interactive', !!(target && target.closest(INTERACTIVE_SELECTOR)));
    }, { passive: true });

    document.addEventListener('mouseleave', hideCursor);
    document.documentElement.addEventListener('mouseleave', hideCursor);
    window.addEventListener('blur', hideCursor);
    document.addEventListener('visibilitychange', () => { if (document.hidden) hideCursor(); });
  }

  /* ================= SCROLL REVEAL ================= */
  function applyReveal() {
    if (!revealEls.length) return;
    if (!motionOn()) {
      if (revealObserver) { revealObserver.disconnect(); revealObserver = null; }
      revealEls.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    if (!('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries, obs) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          obs.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -24px 0px', threshold: 0.08 });
    }
    for (const el of revealEls) {
      if (el.classList.contains('is-revealed')) continue;
      el.classList.add('scroll-reveal');
      revealObserver.observe(el);
    }
  }

  function initReveal() {
    if (root.dataset.motion !== 'hub' && root.dataset.motion !== 'doc') return;
    const nodes = document.querySelectorAll(REVEAL_SELECTOR);
    revealEls = Array.from(new Set(nodes)).filter((el) => !el.closest('.hero'));
    applyReveal();
  }

  /* ================= REDUCED MOTION SYNC ================= */
  function syncMotionState() {
    if (!motionOn()) {
      magneticButtons.forEach((btn) => resetMagnetic(btn, false));
      tiltCards.forEach((card) => resetTilt(card));
      spotlightCards.forEach((card) => {
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      });
      hideCursor();
      if (revealObserver) { revealObserver.disconnect(); revealObserver = null; }
      revealEls.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    applyReveal();
  }

  function watchPreferences() {
    const onChange = () => syncMotionState();
    if (reduceMq) {
      if (reduceMq.addEventListener) reduceMq.addEventListener('change', onChange);
      else if (reduceMq.addListener) reduceMq.addListener(onChange);
    }
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver((records) => {
        if (records.some((r) => r.attributeName === 'data-rm')) syncMotionState();
        if (records.some((r) => r.attributeName === 'data-cursor') && !cursorEnabled()) hideCursor();
      }).observe(root, { attributes: true, attributeFilter: ['data-rm', 'data-cursor'] });
    }
    window.addEventListener('lln:langchange', syncBackToTopLabel);
  }

  function init() {
    initDropdowns();
    initTopbar();
    initAnchors();
    if (isFinePointer()) {
      initMagnetic();
      initTilt();
      initSpotlight();
      initCursor();
    }
    initReveal();
    watchPreferences();
    syncBackToTopLabel();
    syncMotionState();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
