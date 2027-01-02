/* LLN montecarlo-lesson-anims.js - offline Canvas 2D stages for the 4 Monte Carlo lessons (5 levels).
   Uses the shared mountCanvas helper (DPR <= 2, setTransform reset, rect > 0 guard, ResizeObserver).
   All data comes from the deterministic seeded stream so Back/Next reproduce exactly. Zero innerHTML. */

import { mountCanvas, clearNode } from './lesson-anims.js';
import {
  MC_PI, MC_P_QUARTER, MC_SEED, mcDartStream, mcRunSeries, mcLimitStats,
  fmtFixed, sePiProp, sePiEst, ciPi, errorFactor
} from './montecarlo-lesson-math.js';

function palette() {
  const fallback = {
    ink: '#e7e9ee', muted: '#9aa3b2', border: '#3a4150', success: '#3fa97a',
    warning: '#e0a23c', info: '#6fa8dc', field: '#11141c', surface: '#171b24'
  };
  if (typeof document === 'undefined' || !document.documentElement) return fallback;
  try {
    const cs = getComputedStyle(document.documentElement);
    const get = (name, fb) => {
      const value = cs.getPropertyValue(name);
      return value && value.trim() ? value.trim() : fb;
    };
    return {
      ink: get('--ink', fallback.ink),
      muted: get('--muted', fallback.muted),
      border: get('--border2', fallback.border),
      success: get('--success', fallback.success),
      warning: get('--warning', fallback.warning),
      info: get('--info', fallback.info),
      field: get('--field', fallback.field),
      surface: get('--surface', fallback.surface)
    };
  } catch (e) { return fallback; }
}

function makeShell(doc, label) {
  const wrap = doc.createElement('div');
  wrap.className = 'mc-anim-wrap';
  const canvas = doc.createElement('canvas');
  canvas.className = 'fig-canvas mc-anim-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  canvas.setAttribute('dir', 'ltr');
  const readout = doc.createElement('p');
  readout.className = 'mc-anim-readout';
  readout.setAttribute('dir', 'ltr');
  readout.setAttribute('lang', 'en');
  wrap.appendChild(canvas);
  wrap.appendChild(readout);
  return { wrap, canvas, readout };
}

function makeTween() {
  let raf = 0;
  return {
    cancel() { if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    run(ms, from, to, onFrame, onDone) {
      this.cancel();
      if (!(ms > 0)) { onFrame(to); if (onDone) onDone(); return; }
      const start = performance.now();
      const tick = now => {
        const p = Math.max(0, Math.min(1, (now - start) / ms));
        onFrame(from + (to - from) * p);
        if (p < 1) raf = requestAnimationFrame(tick);
        else { raf = 0; if (onDone) onDone(); }
      };
      raf = requestAnimationFrame(tick);
    }
  };
}

function drawPoint(ctx, sx, sy, hit, pal, r) {
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = hit ? pal.success : pal.warning;
  ctx.globalAlpha = hit ? 0.85 : 0.6;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function unitSquareLayout(w, h, pad) {
  const side = Math.max(40, Math.min(w - pad * 2 - 108, h - pad * 2 - 30));
  const x0 = pad + 8;
  const y0 = h - pad - 18;
  return { side, x0, y0 };
}

function drawSquareFrame(ctx, lay, pal, label) {
  const { side, x0, y0 } = lay;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0, y0 - side, side, side);
  ctx.strokeStyle = pal.info;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x0, y0, side, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.fillStyle = pal.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('0', x0 - 4, y0 + 15);
  ctx.textAlign = 'center';
  ctx.fillText('1', x0 + side, y0 + 15);
  if (label) {
    ctx.textAlign = 'left';
    ctx.fillText(label, x0, 16);
  }
}

function drawLegend(ctx, w, pal, rows) {
  const x = Math.max(12, w - 104);
  let y = 18;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const row of rows) {
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x + 5, y - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.muted;
    ctx.fillText(row.label, x + 16, y);
    y += 18;
  }
}

function drawErrorStage(ctx, w, h, pal, step, level) {
  const stats = mcDartStream().stats;
  const rows = [
    { n: 100, err: stats[100].error, half: ciPi(100).half },
    { n: 400, err: stats[400].error, half: ciPi(400).half },
    { n: 1600, err: stats[1600].error, half: ciPi(1600).half }
  ];
  const padL = Math.min(96, Math.max(64, w * 0.2));
  const padR = 16;
  const narrow = w < 560;
  const top = narrow ? 44 : 26;
  const rowH = Math.max(34, (h - top - 34) / 3);
  const span = Math.max(40, w - padL - padR);
  const maxErr = 0.4;
  const xOf = value => padL + Math.min(maxErr, Math.max(0, value)) / maxErr * span;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'center';
  const ticks = [0, 0.1, 0.2, 0.3, 0.4];
  for (const tick of ticks) {
    const x = xOf(tick);
    ctx.strokeStyle = pal.border;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(x, top - 8);
    ctx.lineTo(x, top + rowH * 3 - 6);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillText(fmtFixed(tick, 1), x, h - 10);
  }
  ctx.textAlign = 'left';
  ctx.fillText(level === 'ks3' ? 'Size of miss on one shared scale' : 'Absolute error on one shared scale', padL, 14);
  if (narrow && step >= 4) ctx.fillText('×4 darts → typical error ÷2 (not ÷4)', padL, 30);
  const visible = step <= 0 ? 0 : Math.min(3, step);
  rows.forEach((row, idx) => {
    if (idx >= visible) return;
    const cy = top + idx * rowH + rowH * 0.45;
    const barH = Math.min(16, rowH * 0.42);
    ctx.fillStyle = pal.ink;
    ctx.font = '12.5px system-ui, sans-serif';
    ctx.fillText(String(row.n), 10, cy + 4);
    ctx.fillStyle = pal.info;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(padL, cy - barH, Math.max(1, xOf(row.half) - padL), barH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.info;
    ctx.lineWidth = 1;
    ctx.strokeRect(padL, cy - barH, Math.max(1, xOf(row.half) - padL), barH);
    const ew = Math.max(1, xOf(row.err) - padL);
    ctx.fillStyle = pal.warning;
    ctx.fillRect(padL, cy + 2, ew, Math.max(4, barH * 0.6));
    ctx.fillStyle = pal.ink;
    ctx.font = '11.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const tx = Math.min(w - 112, xOf(row.err) + 6);
    ctx.fillText('miss ' + fmtFixed(row.err, 3), tx, cy + 2 + Math.max(4, barH * 0.6) - 2);
    ctx.fillStyle = pal.muted;
    ctx.fillText('typical ' + fmtFixed(row.half, 3), padL + 4, cy - barH - 3);
  });
  if (step >= 4 && !narrow) {
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('×4 darts → typical error ÷2 (not ÷4)', w - 14, 14);
  }
}

function drawRunsStage(ctx, w, h, pal, step, level) {
  const data = mcRunSeries();
  const padL = 40, padR = 16, padT = 22, padB = 28;
  const spanX = Math.max(60, w - padL - padR);
  const spanY = Math.max(70, h - padT - padB);
  const yMin = 1.8, yMax = 4.4;
  const nMax = 400;
  const xOf = n => padL + (Math.log10(n + 1) / Math.log10(nMax + 1)) * spanX;
  const yOf = v => padT + (yMax - Math.max(yMin, Math.min(yMax, v))) / (yMax - yMin) * spanY;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = pal.muted;
  ctx.textAlign = 'right';
  for (const tick of [2, 3, 4]) {
    const y = yOf(tick);
    ctx.strokeStyle = pal.border;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + spanX, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillText(String(tick), padL - 6, y + 4);
  }
  ctx.textAlign = 'center';
  for (const n of [20, 100, 400]) ctx.fillText(String(n), xOf(n), h - 10);
  ctx.strokeStyle = pal.warning;
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padL, yOf(MC_PI));
  ctx.lineTo(padL + spanX, yOf(MC_PI));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = pal.warning;
  ctx.textAlign = 'left';
  ctx.fillText('π = ' + fmtFixed(MC_PI, 3), padL + 4, yOf(MC_PI) - 5);

  if (step >= 4) {
    ctx.beginPath();
    const startN = 10;
    for (let n = startN; n <= nMax; n += 10) ctx.lineTo(xOf(n), yOf(MC_PI + ciPi(n).half));
    for (let n = nMax; n >= startN; n -= 10) ctx.lineTo(xOf(n), yOf(MC_PI - ciPi(n).half));
    ctx.closePath();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = pal.info;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const maxN = [0, 20, 100, 400, 400][step] || 0;
  if (maxN > 0) {
    const colors = [pal.info, pal.success, pal.warning, pal.ink, pal.muted];
    data.series.forEach((run, idx) => {
      ctx.beginPath();
      let started = false;
      for (const pt of run.points) {
        if (pt.n > maxN) break;
        const x = xOf(pt.n), y = yOf(pt.estimate);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colors[idx % colors.length];
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = 0.9;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }
  if (level === 'further-stats' && step >= 4) {
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'left';
    ctx.fillText('CLT band: π ± 1.96·SE(π̂)', padL + 4, padT + 12);
  }
}

function drawBiasStage(ctx, w, h, pal, step, level) {
  const stream = mcDartStream();
  const lim = mcLimitStats();
  if (step >= 4) {
    const rows = [
      { label: 'Fair', value: stream.stats[400].estimate, color: pal.success },
      { label: 'Coverage', value: lim.coverage.estimate, color: pal.warning },
      { label: 'Shape', value: lim.wrongShape.estimate, color: pal.info },
      { label: 'Tiny n', value: lim.tiny.estimate, color: pal.muted }
    ];
    const padL = 58, padR = 16, padT = 24, padB = 30;
    const spanX = Math.max(60, w - padL - padR);
    const spanY = Math.max(70, h - padT - padB);
    const maxV = 4.4;
    const xOf = v => padL + (v / maxV) * spanX;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    for (const tick of [0, 1, 2, 3, 4]) {
      const x = xOf(tick);
      ctx.strokeStyle = pal.border;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + spanY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillText(String(tick), x, h - 10);
    }
    const rowH = spanY / rows.length;
    rows.forEach((row, idx) => {
      const cy = padT + idx * rowH + rowH * 0.55;
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'right';
      ctx.fillText(row.label, padL - 6, cy + 4);
      ctx.fillStyle = row.color;
      ctx.fillRect(padL, cy - 7, Math.max(2, xOf(row.value) - padL), 13);
      ctx.fillText(fmtFixed(row.value, 2), Math.min(w - 40, xOf(row.value) + 5), cy + 4);
    });
    const px = xOf(MC_PI);
    ctx.strokeStyle = pal.warning;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, padT - 4);
    ctx.lineTo(px, padT + spanY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.warning;
    ctx.textAlign = 'left';
    ctx.fillText('π', px + 3, padT - 6);
    return;
  }
  const lay = unitSquareLayout(w, h, 16);
  drawSquareFrame(ctx, lay, pal, '');
  const { side, x0, y0 } = lay;
  const mapX = v => x0 + v * side;
  const mapY = v => y0 - v * side;
  if (step === 0) {
    const pts = stream.points.slice(0, 400);
    for (const p of pts) drawPoint(ctx, mapX(p.x), mapY(p.y), p.hit, pal, Math.max(1.4, side / 180));
    drawLegend(ctx, w, pal, [{ label: 'inside', color: pal.success }, { label: 'outside', color: pal.warning }]);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Fair: 400 uniform darts', x0, 16);
  } else if (step === 1) {
    const s = lim.coverage.side;
    ctx.fillStyle = pal.warning;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(x0, y0 - s * side, s * side, s * side);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.warning;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x0, y0 - s * side, s * side, s * side);
    ctx.setLineDash([]);
    for (const p of lim.coverage.points.slice(0, 240)) drawPoint(ctx, mapX(p.x), mapY(p.y), p.hit, pal, Math.max(1.2, side / 200));
    ctx.fillStyle = pal.warning;
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Only this ' + s + ' × ' + s + ' patch is sampled', x0, 16);
  } else if (step === 2) {
    const pts = stream.points.slice(0, lim.tiny.n);
    for (const p of pts) drawPoint(ctx, mapX(p.x), mapY(p.y), p.hit, pal, 5);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Tiny sample: ' + lim.tiny.n + ' darts', x0, 16);
  } else if (step === 3) {
    ctx.strokeStyle = pal.warning;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + side, y0);
    ctx.lineTo(x0, y0 - side);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    for (const p of stream.points.slice(0, 240)) drawPoint(ctx, mapX(p.x), mapY(p.y), p.hit, pal, 1.6);
    ctx.fillStyle = pal.warning;
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Wrong model: triangle instead of quarter circle', x0, 16);
  }
}

function piReadout(level, st) {
  if (!st || !st.n) return 'n = 0 · watch the geometry, then add darts';
  if (level === 'ks3') return 'n = ' + st.n + ' · inside = ' + st.inside + ' · 4 × ' + st.inside + ' ÷ ' + st.n + ' = ' + fmtFixed(st.estimate, 3);
  if (level === 'gcse-f') return 'n = ' + st.n + ' · hits = ' + st.inside + ' · expected ≈ ' + fmtFixed(st.n * MC_P_QUARTER, 1) + ' · π̂ = ' + fmtFixed(st.estimate, 3);
  if (level === 'gcse-h') return 'n = ' + st.n + ' · relative frequency = ' + fmtFixed((st.inside / st.n) * 100, 1) + '% · π̂ = 4 × f = ' + fmtFixed(st.estimate, 3);
  if (level === 'alevel-maths') return 'X ~ B(' + st.n + ', π/4) · E(X) ≈ ' + fmtFixed(st.n * MC_P_QUARTER, 1) + ' · X = ' + st.inside + ' · π̂ = 4X/n = ' + fmtFixed(st.estimate, 3);
  return 'X = ' + st.inside + ', n = ' + st.n + ' · π̂ = 4X/n = ' + fmtFixed(st.estimate, 3) + ' · SE(p̂) ≈ ' + fmtFixed(sePiProp(st.n), 4);
}

function errorReadout(level, step) {
  const S = mcDartStream().stats;
  if (step <= 0) return 'Same error scale for 100, 400 and 1,600 darts';
  if (level === 'ks3') return 'Typical miss: 100 → ' + fmtFixed(ciPi(100).half, 3) + ' · 400 → ' + fmtFixed(ciPi(400).half, 3) + ' · 1,600 → ' + fmtFixed(ciPi(1600).half, 3);
  if (level === 'gcse-f') return '×4 darts (100 → 400) halves the typical margin: ' + fmtFixed(ciPi(100).half, 3) + ' → ' + fmtFixed(ciPi(400).half, 3) + ' · seeded misses ' + fmtFixed(S[100].error, 3) + ', ' + fmtFixed(S[400].error, 3) + ', ' + fmtFixed(S[1600].error, 3);
  if (level === 'gcse-h') return 'Typical error ÷√(n ratio) · 100 → 1,600: ' + fmtFixed(errorFactor(100, 1600), 0) + ' times smaller · margins ' + fmtFixed(ciPi(100).half, 3) + ', ' + fmtFixed(ciPi(400).half, 3) + ', ' + fmtFixed(ciPi(1600).half, 3);
  if (level === 'alevel-maths') return 'Var(X) = np(1 − p), so SD(4X/n) ∝ 1/√n · margins ' + fmtFixed(ciPi(100).half, 3) + ' → ' + fmtFixed(ciPi(400).half, 3) + ' → ' + fmtFixed(ciPi(1600).half, 3);
  return 'SE(π̂) = 4√(p(1 − p)/n) · typical margins ' + fmtFixed(ciPi(100).half, 3) + ' → ' + fmtFixed(ciPi(400).half, 3) + ' → ' + fmtFixed(ciPi(1600).half, 3) + ' · ×10 darts gives ×' + fmtFixed(errorFactor(1, 10), 2) + ' smaller error';
}

function runsReadout(level, step) {
  const at = mcRunSeries().at;
  const parts = [];
  if (step >= 1) parts.push('n = 20: gap ' + fmtFixed(at[20].gap, 2) + ' (' + fmtFixed(at[20].min, 2) + ' to ' + fmtFixed(at[20].max, 2) + ')');
  if (step >= 2) parts.push('n = 100: gap ' + fmtFixed(at[100].gap, 2));
  if (step >= 3) parts.push('n = 400: gap ' + fmtFixed(at[400].gap, 2));
  if (!parts.length) return 'Five seeded runs waiting to start';
  if (step >= 4 && level === 'further-stats') {
    parts.push('SE(p̂) = ' + fmtFixed(sePiProp(400), 4) + ' · SE(π̂) = ' + fmtFixed(sePiEst(400), 4) + ' · 95% band ' + fmtFixed(ciPi(400).lo, 3) + ' to ' + fmtFixed(ciPi(400).hi, 3));
  }
  if (step >= 4 && level === 'alevel-maths') parts.push('X ~ B(n, π/4): Var(4X/n) = 16p(1 − p)/n');
  return parts.join(' · ');
}

function biasReadout(level, step) {
  const S = mcDartStream().stats;
  const lim = mcLimitStats();
  if (step === 0) return 'Fair coverage: 400 uniform darts give π̂ = ' + fmtFixed(S[400].estimate, 3);
  if (step === 1) return 'Poor coverage: patch area ' + fmtFixed(lim.coverage.areaShare, 4) + ', hit share 1, π̂ = ' + fmtFixed(lim.coverage.estimate, 2) + ' (bias ' + fmtFixed(lim.coverage.bias, 3) + ')';
  if (step === 2) return 'Tiny n: ' + lim.tiny.inside + ' of ' + lim.tiny.n + ' inside gives π̂ = ' + fmtFixed(lim.tiny.estimate, 2) + ' — random wobble' + (level === 'further-stats' ? ', variance not bias' : '');
  if (step === 3) return 'Wrong shape model: ×2 gives π̂ = ' + fmtFixed(lim.wrongShape.estimate, 3) + ', heading to π/2 ≈ ' + fmtFixed(lim.wrongShape.limit, 3) + (level === 'further-stats' ? ' (bias ' + fmtFixed(lim.wrongShape.bias, 3) + ')' : '');
  if (level === 'further-stats') return 'Bias vs variance: fair E(π̂) = π, Var(π̂) → 0; biased coverage settles at ' + fmtFixed(lim.coverage.estimate, 2) + '; analytic π is exact';
  return 'Fair coverage + correct model + large n → trustworthy; biased design stays wrong';
}

function attachCanvas(doc, stage, label, drawFn, state) {
  const shell = makeShell(doc, label);
  clearNode(stage);
  stage.appendChild(shell.wrap);
  const api = mountCanvas(shell.canvas, (ctx, w, h) => drawFn(ctx, w, h, palette(), state.step, state.level));
  return { shell, api };
}

export function buildMcLessonStage(lessonId, level, helpers) {
  const stage = helpers && helpers.stage;
  if (!stage || typeof document === 'undefined') return null;
  const doc = stage.ownerDocument;
  const state = { step: 0, level, shown: 0 };
  let canvasApi = null;
  let shell = null;
  let tween = null;
  let drawFn = null;

  function redraw() { if (canvasApi) canvasApi.render(); }
  function setAria(text) { if (shell) shell.canvas.setAttribute('aria-label', text); }
  function setReadout(text) { if (shell) shell.readout.textContent = text; }

  if (lessonId === 'mc1') {
    const stream = mcDartStream();
    const counts = [0, 20, 100, 400, 1600];
    drawFn = (ctx, w, h, pal) => {
      const lay = unitSquareLayout(w, h, 16);
      drawSquareFrame(ctx, lay, pal, '');
      const { side, x0, y0 } = lay;
      const shown = Math.max(0, Math.min(stream.points.length, Math.floor(state.shown)));
      for (let i = 0; i < shown; i++) {
        const p = stream.points[i];
        drawPoint(ctx, x0 + p.x * side, y0 - p.y * side, p.hit, pal, Math.max(1.1, side / 200));
      }
      drawLegend(ctx, w, pal, [{ label: 'inside', color: pal.success }, { label: 'outside', color: pal.warning }]);
      ctx.fillStyle = pal.muted;
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('n = ' + shown + ' · quarter circle area = π/4', x0, 16);
    };
    const built = attachCanvas(doc, stage, 'Monte Carlo dartboard: quarter circle inside a unit square', drawFn, state);
    shell = built.shell; canvasApi = built.api; tween = makeTween();
    const api = {
      update(step, opts) {
        const idx = [0, 1, 2, 3, 4][step] == null ? 0 : step;
        state.step = idx;
        const target = counts[idx] || 0;
        const from = state.shown;
        const stats = idx === 0 ? null : stream.stats[target] || null;
        setReadout(piReadout(level, stats));
        setAria('Seeded quarter-circle dartboard. ' + (stats ? 'n = ' + stats.n + ', ' + stats.inside + ' inside, estimate ' + fmtFixed(stats.estimate, 3) + '.' : 'Geometry view with no darts yet.'));
        if (opts && opts.instant) {
          tween.cancel();
          state.shown = target;
          redraw();
          return;
        }
        if (target === from) { redraw(); return; }
        tween.run(420, from, target, value => { state.shown = value; redraw(); });
      },
      destroy() { if (tween) tween.cancel(); if (canvasApi) canvasApi.destroy(); }
    };
    api.update(0, { instant: true });
    return api;
  }

  if (lessonId === 'mc2') {
    drawFn = drawErrorStage;
    const built = attachCanvas(doc, stage, 'Error comparison for 100, 400 and 1,600 darts on one shared scale', drawFn, state);
    shell = built.shell; canvasApi = built.api;
    const api = {
      update(step, opts) {
        state.step = [0, 1, 2, 3, 4][step] == null ? 0 : step;
        setReadout(errorReadout(level, state.step));
        setAria('Shared error scale: ' + errorReadout(level, state.step));
        redraw();
      },
      destroy() { if (canvasApi) canvasApi.destroy(); }
    };
    api.update(0, { instant: true });
    return api;
  }

  if (lessonId === 'mc3') {
    drawFn = drawRunsStage;
    const built = attachCanvas(doc, stage, 'Five seeded runs of the dartboard estimate tightening around pi', drawFn, state);
    shell = built.shell; canvasApi = built.api;
    const api = {
      update(step, opts) {
        state.step = [0, 1, 2, 3, 4][step] == null ? 0 : step;
        setReadout(runsReadout(level, state.step));
        setAria('Five seeded runs. ' + runsReadout(level, state.step));
        redraw();
      },
      destroy() { if (canvasApi) canvasApi.destroy(); }
    };
    api.update(0, { instant: true });
    return api;
  }

  if (lessonId !== 'mc4') return null;
  drawFn = drawBiasStage;
  const built = attachCanvas(doc, stage, 'Bias and limits: fair darts, poor coverage, tiny sample and wrong shape model', drawFn, state);
  shell = built.shell; canvasApi = built.api;
  const api = {
    update(step, opts) {
      state.step = [0, 1, 2, 3, 4][step] == null ? 0 : step;
      setReadout(biasReadout(level, state.step));
      setAria('Limits of simulation. ' + biasReadout(level, state.step));
      redraw();
    },
    destroy() { if (canvasApi) canvasApi.destroy(); }
  };
  api.update(0, { instant: true });
  return api;
}
