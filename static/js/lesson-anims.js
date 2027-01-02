/* LLN lesson-anims.js - reusable interactive offline SVG + Canvas 2D stepper engine.
   No top-level DOM access. Builds controls with DOM APIs only (zero innerHTML, zero inline style=).
   Exports: svgEl, clearNode, prefersReducedMotion, mountCanvas, createStepper. */

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag, attrs, text) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const key of Object.keys(attrs)) {
      const value = attrs[key];
      if (value == null) continue;
      node.setAttribute(key, String(value));
    }
  }
  if (text != null) node.textContent = String(text);
  return node;
}

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement && document.documentElement.dataset) {
    const rm = document.documentElement.dataset.rm;
    if (rm === 'on') return true;
    if (rm === 'off') return false;
  }
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* Crisp Canvas 2D helper: DPR capped at 2, refuses zero-size rects (hidden panels redraw via ResizeObserver). */
export function mountCanvas(canvas, draw) {
  let ro = null;
  let destroyed = false;
  const render = () => {
    if (destroyed || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;
    const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const dpr = Math.min(Math.max(rawDpr, 1), 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
  };
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(render);
    ro.observe(canvas);
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', render, { passive: true });
  render();
  return {
    render,
    destroy() {
      destroyed = true;
      if (ro) ro.disconnect();
      if (typeof window !== 'undefined') window.removeEventListener('resize', render);
    }
  };
}

function makeButton(doc, act, label, text) {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'st-btn';
  btn.setAttribute('data-stepper-act', act);
  btn.setAttribute('aria-label', label);
  btn.textContent = text;
  return btn;
}

/* createStepper(host, config)
   config = {
     id, label, steps: [{ caption }], autoplayMs,
     build(stageEl, helpers) -> { update(stepIndex, { instant }) } | function(stepIndex, { instant })
   } */
export function createStepper(host, config) {
  if (!host || typeof document === 'undefined') return null;
  const cfg = config || {};
  const steps = Array.isArray(cfg.steps) ? cfg.steps : [];
  const total = steps.length;
  const doc = host.ownerDocument;
  let index = 0;
  let timer = 0;
  let playing = false;
  let destroyed = false;

  const root = doc.createElement('div');
  root.className = 'stepper';
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', cfg.label || 'Interactive animation');
  root.setAttribute('lang', 'en');
  root.setAttribute('dir', 'ltr');
  if (cfg.id) root.setAttribute('data-stepper-id', cfg.id);

  const stage = doc.createElement('div');
  stage.className = 'stepper-stage' + (cfg.stageClass ? ' ' + cfg.stageClass : '');

  const bar = doc.createElement('div');
  bar.className = 'stepper-bar';
  const controls = doc.createElement('div');
  controls.className = 'stepper-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Animation controls');
  const playBtn = makeButton(doc, 'play', 'Play animation', 'Play');
  playBtn.setAttribute('aria-pressed', 'false');
  const backBtn = makeButton(doc, 'back', 'Step back', 'Back');
  const nextBtn = makeButton(doc, 'next', 'Step next', 'Next');
  const resetBtn = makeButton(doc, 'reset', 'Reset animation', 'Reset');
  controls.appendChild(playBtn);
  controls.appendChild(backBtn);
  controls.appendChild(nextBtn);
  controls.appendChild(resetBtn);
  const counter = doc.createElement('span');
  counter.className = 'stepper-count';
  bar.appendChild(controls);
  bar.appendChild(counter);

  const caption = doc.createElement('p');
  caption.className = 'stepper-caption';
  caption.setAttribute('aria-live', 'polite');
  caption.setAttribute('aria-atomic', 'true');

  root.appendChild(stage);
  root.appendChild(bar);
  root.appendChild(caption);
  clearNode(host);
  host.appendChild(root);

  const stageApi = typeof cfg.build === 'function' ? cfg.build(stage, { doc, svgEl, mountCanvas }) : null;

  function syncPlay() {
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
    playBtn.setAttribute('aria-pressed', String(playing));
  }

  function render(instant) {
    if (destroyed) return;
    const step = steps[index] || { caption: '' };
    caption.textContent = step.caption || '';
    counter.textContent = 'Step ' + (index + 1) + ' of ' + total;
    backBtn.disabled = index === 0;
    nextBtn.disabled = index >= total - 1;
    if (stageApi) {
      const reduced = !!instant || prefersReducedMotion();
      if (typeof stageApi === 'function') stageApi(index, { instant: reduced });
      else if (typeof stageApi.update === 'function') stageApi.update(index, { instant: reduced });
    }
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function pause() {
    stopTimer();
    if (playing) {
      playing = false;
      syncPlay();
    }
  }

  function goTo(nextIndex, opts) {
    const options = opts || {};
    if (destroyed || !total) return;
    const clamped = Math.max(0, Math.min(total - 1, nextIndex));
    index = clamped;
    if (!options.keepPlaying) pause();
    render(!!options.instant);
  }

  function next() {
    if (index >= total - 1) {
      pause();
      return;
    }
    index += 1;
    render(false);
    if (index >= total - 1) pause();
  }

  function back() {
    if (index <= 0) return;
    pause();
    index -= 1;
    render(false);
  }

  function play() {
    if (destroyed || total < 2) return;
    if (prefersReducedMotion()) {
      stopTimer();
      playing = false;
      syncPlay();
      index = total - 1;
      render(true);
      return;
    }
    if (index >= total - 1) {
      index = 0;
      render(false);
    }
    stopTimer();
    playing = true;
    syncPlay();
    const delay = Math.max(450, Number(cfg.autoplayMs) || 2000);
    timer = setInterval(() => {
      if (destroyed) return;
      if (index >= total - 1) {
        pause();
        return;
      }
      index += 1;
      render(false);
      if (index >= total - 1) pause();
    }, delay);
  }

  function reset() {
    stopTimer();
    playing = false;
    syncPlay();
    index = 0;
    render(true);
  }

  function onRootClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-stepper-act]') : null;
    if (!btn || !root.contains(btn)) return;
    const act = btn.getAttribute('data-stepper-act');
    if (act === 'play') {
      if (playing) pause(); else play();
    } else if (act === 'back') back();
    else if (act === 'next') next();
    else if (act === 'reset') reset();
  }

  function onKeydown(e) {
    if (destroyed || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      back();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'Home') {
      e.preventDefault();
      goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goTo(total - 1);
    } else if ((e.key === ' ' || e.key === 'Spacebar') && e.target === root) {
      e.preventDefault();
      if (playing) pause(); else play();
    }
  }

  root.addEventListener('click', onRootClick);
  root.addEventListener('keydown', onKeydown);

  syncPlay();
  render(prefersReducedMotion());

  return {
    root,
    goTo,
    next,
    back,
    play,
    pause,
    reset,
    refresh() { render(prefersReducedMotion()); },
    getIndex() { return index; },
    getCount() { return total; },
    isPlaying() { return playing; },
    destroy() {
      destroyed = true;
      stopTimer();
      root.removeEventListener('click', onRootClick);
      root.removeEventListener('keydown', onKeydown);
      if (stageApi && typeof stageApi.destroy === 'function') {
        try { stageApi.destroy(); } catch (e) {}
      }
    }
  };
}
