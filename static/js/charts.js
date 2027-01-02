/* LLN charts.js - convergence chart (canvas) and Batch Comparison (Chart.js + local fallback). */
import { TAU, DISPLAY, MONO, nf, clamp, rgba, rr, isDyscalculia, fmtNum, fmtDec, fmtPct, fmtPctNum, isoText } from './util.js';
import { niceStep, shortN, bandBounds, bandMargin, ciBounds } from './stats.js';
import { state, themeColors, series, colorFor, selIdx, varWindow, totalWeight, meanStats, actionMeta, convSize, convCtx, convHover, displayVarName, displayVarColor } from './state.js';
import { getColorblindMode, getPalette } from './settings.js';
import { t } from './i18n.js';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const outcomeName = (raw, idx, multi) => state.mysteryActive ? displayVarName(raw, idx, multi) : (OUTCOME_KEYS[String(raw || '').toLowerCase()] ? t(OUTCOME_KEYS[String(raw || '').toLowerCase()]) : raw);
/* Mystery chart style: neutral monochrome lines with distinct dash patterns per series, so overlapping lines stay distinct without colour clues. */
const MYSTERY_DASHES = [[8, 4], [2, 3], [10, 4, 2, 4], [6, 2, 2, 2], [12, 4], [3, 3], [9, 3, 3, 3], [1, 3]];
const mysteryLine = () => state.theme === 'dark' ? '#e5e7eb' : '#14161a';
const chartColor = i => state.mysteryActive ? mysteryLine() : colorFor(i);
const chartDash = (i, pal, cbMode) => state.mysteryActive ? MYSTERY_DASHES[((i % MYSTERY_DASHES.length) + MYSTERY_DASHES.length) % MYSTERY_DASHES.length] : (cbMode !== 'default' ? pal.dashes[i % pal.dashes.length] : null);
function mysteryPalette(C){
  if (!state.mysteryActive) return C;
  const dark = state.theme === 'dark', line = mysteryLine();
  return { ...C,
    band: dark ? 'rgba(229,231,235,0.14)' : 'rgba(20,22,26,0.10)',
    bandEdge: dark ? 'rgba(229,231,235,0.42)' : 'rgba(20,22,26,0.32)',
    ciBand: dark ? 'rgba(229,231,235,0.16)' : 'rgba(20,22,26,0.12)',
    ciEdge: line,
    theo: line
  };
}
/* ================= CONVERGENCE CHART ================= */
function centerHint(ctx, w, h, title, sub, top){
  const bw = Math.min(w - 30, 340), bh = 48;
  const bx = (w - bw) / 2, by = top != null ? top : (h - bh) / 2; /* optional top y: lets Sample Mean mode park the hint above the dashed target line */
  const C = themeColors();
  rr(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = C.surface; ctx.fill();
  ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink; ctx.font = '600 12.5px ' + DISPLAY; ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, by + 16, bw - 16);
  ctx.fillStyle = C.muted; ctx.font = '500 10.5px ' + DISPLAY;
  ctx.fillText(sub, w / 2, by + 33, bw - 16);
}
function boundedTooltipBox(x, y, rawW, rawH, w, h){
  const boxW=Math.min(rawW,Math.max(1,w-8)),boxH=Math.min(rawH,Math.max(1,h-8));
  return{bx:clamp(x,4,Math.max(4,w-boxW-4)),by:clamp(y,4,Math.max(4,h-boxH-4)),boxW,boxH};
}
function drawDysXTicks(ctx, ticks, X, w, padT, ph, gridCol, C, longLabel, shortLabel){
  ctx.font = '500 10px ' + MONO;
  ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  let prevRight = -Infinity;
  for (const tick of ticks){
    const x = X(tick);
    ctx.strokeStyle = gridCol; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
    const place = txt => {
      const tw = ctx.measureText(txt).width;
      const cx = clamp(x, tw / 2 + 2, Math.max(tw / 2 + 2, w - tw / 2 - 2));
      return { txt, cx, l: cx - tw / 2, r: cx + tw / 2 };
    };
    let picked = place(longLabel(tick));
    if (picked.l < prevRight + 6 && shortLabel){
      const alt = place(shortLabel(tick));
      if (alt.l >= prevRight + 6) picked = alt;
      else continue;
    } else if (picked.l < prevRight + 6) continue;
    ctx.fillStyle = C.muted;
    ctx.fillText(picked.txt, picked.cx, padT + ph + 7);
    prevRight = picked.r;
  }
}
function drawDysBadges(ctx, w, h, padL, padR, padT, padB, C, items){
  if (!items.length) return;
  ctx.save();
  ctx.font = '600 10px ' + MONO;
  const padX = 6, glyphW = 9, gapG = 4, gap = 6, bh = 18;
  const texts = items.map(it => isoText(it.label) + ' ' + isoText(it.value));
  const fullWs = texts.map(txt => Math.ceil(padX * 2 + glyphW + gapG + ctx.measureText(txt).width));
  const left = Math.max(4, padL + 4), right = Math.max(left + 1, w - padR - 4);
  const availW = Math.max(1, right - left);
  const rowW = fullWs.reduce((a, b) => a + b, 0) + gap * (fullWs.length - 1);
  const yTop = Math.min(Math.max(4, padT + 18), Math.max(4, h - bh - 4));
  const stackH = items.length * bh + (items.length - 1) * 4;
  const canStack = yTop + stackH <= Math.min(h - 4, padT + (h - padT - padB) - 2);
  const sideBySide = !canStack || rowW <= availW;
  const rowMaxW = canStack ? availW : Math.max(24, Math.floor((w - 8 - gap * (items.length - 1)) / items.length));
  let rx = canStack ? left : 4;
  items.forEach((it, i) => {
    let bw, bx, by;
    if (sideBySide){
      bw = Math.min(fullWs[i], Math.max(24, rowMaxW), Math.max(24, w - 8));
      bx = rx; by = yTop;
      rx += bw + gap;
    } else {
      bw = Math.min(fullWs[i], Math.max(24, availW), Math.max(24, w - 8));
      bx = left; by = yTop + i * (bh + 4);
    }
    bx = clamp(bx, 4, Math.max(4, w - bw - 4));
    by = clamp(by, 4, Math.max(4, h - bh - 4));
    rr(ctx, bx, by, bw, bh, 5);
    ctx.fillStyle = C.surface; ctx.fill();
    ctx.strokeStyle = rgba(it.color, .8); ctx.lineWidth = 1; ctx.stroke();
    const gy = by + bh / 2, gx = bx + padX + glyphW / 2;
    ctx.fillStyle = it.color;
    if (it.kind === 'diamond'){
      ctx.beginPath(); ctx.moveTo(gx, gy - 4); ctx.lineTo(gx + 4, gy); ctx.lineTo(gx, gy + 4); ctx.lineTo(gx - 4, gy); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(gx, gy, 3.5, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(texts[i], bx + padX + glyphW + gapG, gy, Math.max(0, bw - padX * 2 - glyphW - gapG));
  });
  ctx.restore();
}
export function convYRange(si, from, to, overlay, ps, p, xMax){
  if (state.hideCard){
    /* blind test: range comes only from the observed history, never from theory or the 95% band */
    if (!state.history.length) return { lo: 0, hi: 1 };
    let lo = Infinity, hi = -Infinity;
    const a = overlay ? from : si, b = overlay ? to : si + 1;
    for (const pt of state.history){
      for (let i = a; i < b; i++){ const f = pt.f[i]; if (f < lo) lo = f; if (f > hi) hi = f; }
    }
    if (state.convCi && !overlay && !(state.convMode === 'gap' && !state.hideCard)){
      for (const pt of state.history) if (pt.n > 0){ const ci = ciBounds(pt.f[si], pt.n); lo = Math.min(lo, ci[0]); hi = Math.max(hi, ci[1]); }
    }
    if (!(hi >= lo)) return { lo: 0, hi: 1 };
    if (hi - lo < 0.04){ const m = (hi + lo) / 2; lo = m - 0.02; hi = m + 0.02; }
    const pad = (hi - lo) * 0.16;
    lo = clamp(lo - pad, 0, 1); hi = clamp(hi + pad, 0, 1);
    if (hi - lo < 0.02){ if (lo <= 0) hi = 0.02; else lo = hi - 0.02; }
    return { lo, hi };
  }
  if (state.convMode === 'gap'){
    let hi = 0;
    if (overlay){
      for (const pt of state.history){
        for (let i = from; i < to; i++){ const g = Math.abs(pt.f[i] - ps[i]); if (g > hi) hi = g; }
      }
    } else {
      for (const pt of state.history){ const g = Math.abs(pt.f[si] - p); if (g > hi) hi = g; }
      hi = Math.max(hi, bandMargin(p, xMax));
    }
    hi = clamp(Math.max(hi, 0.04) * 1.16, 0.02, 1);
    return { lo: 0, hi };
  }
  let lo = overlay ? ps[from] : p, hi = lo;
  if (overlay){
    for (let i = from; i < to; i++){ if (ps[i] < lo) lo = ps[i]; if (ps[i] > hi) hi = ps[i]; }
    for (const pt of state.history){
      for (let i = from; i < to; i++){ const f = pt.f[i]; if (f < lo) lo = f; if (f > hi) hi = f; }
    }
  } else {
    for (const pt of state.history){ const f = pt.f[si]; if (f < lo) lo = f; if (f > hi) hi = f; }
    const bEnd = bandBounds(p, xMax);
    lo = Math.min(lo, bEnd[0]);
    hi = Math.max(hi, bEnd[1]);
    if (state.convCi && !overlay && !(state.convMode === 'gap' && !state.hideCard)){
      for (const pt of state.history) if (pt.n > 0){ const ci = ciBounds(pt.f[si], pt.n); lo = Math.min(lo, ci[0]); hi = Math.max(hi, ci[1]); }
    }
  }
  if (hi - lo < 0.04){ const m = (hi + lo) / 2; lo = m - 0.02; hi = m + 0.02; }
  const pad = (hi - lo) * 0.16;
  lo = clamp(lo - pad, 0, 1); hi = clamp(hi + pad, 0, 1);
  if (hi - lo < 0.02){ if (lo <= 0) hi = 0.02; else lo = hi - 0.02; }
  return { lo, hi };
}
export function convX(nn, padL, pw, xMax){
  if (state.convScale === 'linear') return padL + (clamp(nn, 0, xMax) / Math.max(1, xMax)) * pw;
  return padL + (Math.log10(Math.max(1, nn)) / Math.log10(Math.max(10, xMax))) * pw;
}
export function convPadR(){
  if (typeof window === 'undefined' || window.innerWidth < 768) return 14;
  if (state.convMean || state.hideCard || isDyscalculia()) return 14;
  const K = state.variables.length;
  if (state.convAll && K >= 2) return 14;
  if (state.convMode === 'gap' && !state.hideCard) return 14;
  return 132;
}
export function drawConvergence(){
  const sz = convSize, ctx = convCtx;
  if (sz.w < 20 || sz.h < 20) return;
  ctx.setTransform(sz.dpr, 0, 0, sz.dpr, 0, 0);
  ctx.clearRect(0, 0, sz.w, sz.h);
  const C = mysteryPalette(themeColors()), pal = getPalette(state.theme), cbMode = getColorblindMode(), w = sz.w, h = sz.h;
  const dys = isDyscalculia();
  const gridCol = dys ? rgba(C.muted, .07) : C.grid;
  let padL = 48, padT = 14, padB = 28;
  const padR = convPadR();
  const desktopLabels = padR > 14;
  let pw = w - padL - padR, ph = h - padT - padB;
  if (pw < 30 || ph < 30) return;
  const si = selIdx();
  if (si < 0){ centerHint(ctx, w, h, t('pg.addVariables'), t('pg.pickVariable')); return; }

  if (state.convMean){ drawSampleMean(ctx, w, h); return; }

  const v = state.variables[si];
  const K = state.variables.length;
  const overlay = state.convAll && K >= 2;
  const { from, to } = varWindow();
  const span = to - from, dense = span > 12, siOnPage = si >= from && si < to;
  const tw = totalWeight();
  const p = tw > 0 ? v.weight / tw : 0;
  const ps = overlay ? state.variables.map(vr => tw > 0 ? vr.weight / tw : 0) : null;
  const n = state.total;
  const xMax = Math.max(10, n);
  const lx = Math.log10(xMax);
  const linearX = state.convScale === 'linear';
  const { lo, hi } = convYRange(si, from, to, overlay, ps, p, xMax);
  const Y = f => padT + (1 - (f - lo) / (hi - lo)) * ph;
  const gapMode = state.convMode === 'gap' && !state.hideCard;
  const ciOn = state.convCi && !overlay && !gapMode;
  const valOf = (f, pi) => gapMode ? Math.abs(f - pi) : f;
  const hVar = (overlay && convHover.active && convHover.varIdx >= from && convHover.varIdx < to) ? convHover.varIdx : si;

  const step = niceStep((hi - lo) * 100 / (dys ? 3 : 4));
  const yLabel = tv => dys
    ? (gapMode ? fmtDec(tv, step < 1 ? 1 : 0) + ' pp' : fmtPct(tv, step < 1 ? 1 : 0))
    : (step < 1 ? tv.toFixed(1) : '' + Math.round(tv)) + (gapMode ? ' pp' : '%');
  ctx.font = '500 10px ' + MONO;
  if (dys){
    let maxYw = 0;
    for (let tv = Math.ceil(lo * 100 / step) * step; tv <= hi * 100 + 1e-6; tv += step){
      const lw = ctx.measureText(yLabel(tv)).width;
      if (lw > maxYw) maxYw = lw;
    }
    padL = Math.max(48, Math.ceil(maxYw) + 14);
    pw = w - padL - padR;
    if (pw < 30) return;
  }
  const X = nn => convX(nn, padL, pw, xMax);
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let t = Math.ceil(lo * 100 / step) * step; t <= hi * 100 + 1e-6; t += step){
    const y = Y(t / 100);
    ctx.strokeStyle = gridCol; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.fillText(yLabel(t), padL - 7, y);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  if (dys){
    const ticks = [];
    if (linearX){
      const xStep = niceStep(xMax / 4);
      for (let nn = 0; nn <= xMax + 1e-9; nn += xStep) ticks.push(Math.round(nn));
    } else {
      for (let d = 0; d <= Math.floor(lx + 1e-9); d++) ticks.push(Math.pow(10, d));
    }
    drawDysXTicks(ctx, ticks, X, w, padT, ph, gridCol, C, tick => fmtNum(tick), tick => shortN(tick));
  } else if (linearX){
    const xStep = niceStep(xMax / 5);
    for (let nn = 0; nn <= xMax + 1e-9; nn += xStep){
      const tick = Math.round(nn), x = X(tick);
      ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.fillText(shortN(tick), x, padT + ph + 7);
    }
  } else {
    for (let d = 0; d <= Math.floor(lx + 1e-9); d++){
      const nn = Math.pow(10, d), x = X(nn);
      ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.fillText(shortN(nn), x, padT + ph + 7);
    }
  }

  ctx.save();
  ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();

  if (overlay){
    const bgAlpha = dense ? 0.22 : (span > 5 ? 0.38 : 0.55);
    const bgW = dense ? 1 : 1.3;
    for (let i = from; i < to; i++){
      if (i === si) continue;
      const col = chartColor(i);
      if (!dense && !gapMode && !state.hideCard){
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, Y(ps[i])); ctx.lineTo(w - padR, Y(ps[i])); ctx.stroke();
        ctx.restore();
      }
      if (n > 0 && state.history.length && !(convHover.active && i === hVar)){
        ctx.save();
        ctx.globalAlpha = bgAlpha;
        const dash = chartDash(i, pal, cbMode);
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        state.history.forEach((pt, idx) => {
          const x = X(pt.n), y = Y(valOf(pt.f[i], ps[i]));
          idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.strokeStyle = col; ctx.lineWidth = bgW; ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
    if (convHover.active && hVar !== si && n > 0 && state.history.length){
      ctx.save();
      ctx.globalAlpha = 0.88;
      const dash = chartDash(hVar, pal, cbMode);
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      state.history.forEach((pt, idx) => {
        const x = X(pt.n), y = Y(valOf(pt.f[hVar], ps[hVar]));
        idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.strokeStyle = chartColor(hVar); ctx.lineWidth = 2.1; ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  if (n > 0){
    if (!overlay && !state.hideCard){
      const NS = 110;
      const bandN = i => linearX ? 1 + (xMax - 1) * i / NS : Math.pow(10, lx * i / NS);
      ctx.beginPath();
      if (gapMode){
        ctx.moveTo(X(1), Y(0));
        ctx.lineTo(X(xMax), Y(0));
        for (let i = NS; i >= 0; i--){
          const nn = bandN(i);
          const bm = bandMargin(p, Math.max(1, Math.round(nn)));
          ctx.lineTo(X(nn), Y(clamp(bm, 0, 1)));
        }
      } else {
        for (let i = 0; i <= NS; i++){
          const nn = bandN(i);
          const bb = bandBounds(p, Math.max(1, Math.round(nn)));
          const x = X(nn), y = Y(bb[0]);
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        for (let i = NS; i >= 0; i--){
          const nn = bandN(i);
          const bb = bandBounds(p, Math.max(1, Math.round(nn)));
          ctx.lineTo(X(nn), Y(bb[1]));
        }
      }
      ctx.closePath();
      ctx.save();
      if (ciOn) ctx.globalAlpha = 0.45;
      ctx.fillStyle = C.band; ctx.fill();
      ctx.strokeStyle = C.bandEdge; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }

    if (ciOn && state.history.length){
      const pts = state.history.filter(pt => pt.n > 0);
      ctx.save();
      if (pts.length === 1){
        const ci = ciBounds(pts[0].f[si], pts[0].n), x = X(pts[0].n);
        ctx.strokeStyle = C.ciEdge; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(x, Y(ci[0])); ctx.lineTo(x, Y(ci[1])); ctx.stroke();
      } else if (pts.length >= 2){
        ctx.beginPath();
        pts.forEach((pt, i) => { const x = X(pt.n), ci = ciBounds(pt.f[si], pt.n); i ? ctx.lineTo(x, Y(ci[0])) : ctx.moveTo(x, Y(ci[0])); });
        for (let i = pts.length - 1; i >= 0; i--){ const pt = pts[i], ci = ciBounds(pt.f[si], pt.n); ctx.lineTo(X(pt.n), Y(ci[1])); }
        ctx.closePath(); ctx.fillStyle = C.ciBand; ctx.fill();
        ctx.strokeStyle = C.ciEdge; ctx.lineWidth = 1.8; ctx.setLineDash([5, 4]);
        for (const upper of [false, true]){
          ctx.beginPath(); pts.forEach((pt, i) => { const ci = ciBounds(pt.f[si], pt.n), x = X(pt.n), y = Y(ci[upper ? 1 : 0]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (state.history.length && (!overlay || siOnPage)){
      const col = chartColor(si);
      ctx.save();
      ctx.globalAlpha = 1;
      const dash = chartDash(si, pal, cbMode);
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      state.history.forEach((pt, i) => {
        const x = X(pt.n), y = Y(valOf(pt.f[si], p));
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.strokeStyle = col; ctx.lineWidth = (overlay ? 2.2 : 1.8) + (dys ? 0.75 : 0); ctx.lineJoin = 'round';
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  if (!state.hideCard && (!overlay || siOnPage || gapMode)){
    const targetY = Y(gapMode ? 0 : p);
    ctx.save();
    ctx.globalAlpha = overlay ? 0.9 : 1;
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = rgba(C.theo, .85); ctx.lineWidth = dys ? 2.75 : 1.5;
    ctx.beginPath(); ctx.moveTo(padL, targetY); ctx.lineTo(w - padR, targetY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();

  if (n > 0 && state.history.length){
    const pt = state.history[state.history.length - 1];
    if (overlay){
      for (let i = from; i < to; i++){
        if (i === si) continue;
        const ox = clamp(X(pt.n), padL, w - padR);
        const oy = clamp(Y(valOf(pt.f[i], ps[i])), padT, padT + ph);
        ctx.save();
        ctx.globalAlpha = dense ? 0.35 : 0.72;
        ctx.fillStyle = chartColor(i);
        ctx.beginPath(); ctx.arc(ox, oy, dense ? 2 : 2.8, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    if (!overlay || siOnPage){
      const col = chartColor(si);
      const x = clamp(X(pt.n), padL, w - padR);
      const y = clamp(Y(valOf(pt.f[si], p)), padT, padT + ph);
      if (state.chartPulse > 0){
        const rad = 5 + (1.2 - state.chartPulse) * 10;
        ctx.strokeStyle = rgba(col, Math.max(0, state.chartPulse) * 0.55);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = C.surface; ctx.lineWidth = 1.5; ctx.stroke();

      if (!convHover.active && !dys){ /* hover tooltip replaces the static value pill */
        const txt = gapMode ? (Math.abs(pt.f[si] - p) * 100).toFixed(2) + ' pp' : (pt.f[si] * 100).toFixed(1) + '%';
        ctx.font = '600 10px ' + MONO;
        const rawW = ctx.measureText(txt).width + 12;
        let bx = x + 9, by = y - 22;
        if (bx + rawW > w - padR) bx = x - 9 - rawW;
        const box=boundedTooltipBox(bx,by,rawW,16,w,h);bx=box.bx;by=box.by;
        rr(ctx, bx, by, box.boxW, box.boxH, 5);
        ctx.fillStyle = C.surface; ctx.fill();
        ctx.strokeStyle = rgba(col, .7); ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx + 6, by + 8.5, Math.max(0,box.boxW-12));
      }
    }
  }

  if (dys && (!overlay || siOnPage || gapMode)){
    const items = [];
    if (!state.hideCard) items.push({ kind: 'diamond', label: t('dys.badge.target'), value: gapMode ? fmtDec(0, 2) + ' pp' : fmtPct(p * 100, 1), color: C.theo });
    if (n > 0 && state.history.length && (!overlay || siOnPage)){
      const lastPt = state.history[state.history.length - 1];
      items.push({ kind: 'circle', label: t('dys.badge.estimate'), value: gapMode ? fmtDec(Math.abs(lastPt.f[si] - p) * 100, 2) + ' pp' : fmtPct(lastPt.f[si] * 100, 1), color: chartColor(si) });
    }
    if (items.length) drawDysBadges(ctx, w, h, padL, padR, padT, padB, C, items);
  }
  if (!dys && !state.hideCard && (!overlay || siOnPage || gapMode)){
    ctx.font = '500 10px ' + MONO;
    if (desktopLabels && n > 0 && state.history.length){
      const targetY = clamp(Y(p), padT + 8, padT + ph - 8);
      const bbEnd = bandBounds(p, xMax);
      const bandYRaw = (Y(bbEnd[0]) + Y(bbEnd[1])) / 2;
      let bandY = clamp(bandYRaw, padT + 8, padT + ph - 8);
      if (Math.abs(bandY - targetY) < 18) bandY = (targetY + 18 <= padT + ph - 8) ? targetY + 18 : targetY - 18;
      bandY = clamp(bandY, padT + 8, padT + ph - 8);
      const lx = w - padR + 8;
      const maxW = Math.max(20, padR - 20);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(C.theo, .8);
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(w - padR + 2, targetY); ctx.lineTo(w - padR + 7, targetY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.ink;
      ctx.fillText(t('pg.theoreticalP'), lx, targetY, maxW);
      ctx.strokeStyle = pal.bandEdge;
      ctx.beginPath(); ctx.moveTo(w - padR + 2, bandY); ctx.lineTo(w - padR + 7, bandY); ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.fillText(t('pg.insInBand'), lx, bandY, maxW);
    } else if (!desktopLabels){
      const tag = gapMode ? t('pg.targetZero') : t('pg.targetPct', { pct: (p * 100).toFixed(1) });
      const tw3 = ctx.measureText(tag).width + 10;
      const tx3 = padL + 6;
      const ty = clamp(Y(gapMode ? 0 : p) - 16, padT + 18, padT + ph - 18);
      rr(ctx, tx3, ty, tw3, 14, 4);
      ctx.fillStyle = C.surface; ctx.fill();
      ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(tag, tx3 + 5, ty + 7.5);
    }
  }

  if (n > 0){
    const nLabel = 'n = ' + (dys ? fmtNum(n) : nf.format(n));
    ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(nLabel, padL + 6, padT + 4);
    if (ciOn && !state.hideCard){
      ctx.font = '500 10px ' + MONO;
      const label = t('pg.ciPhat');
      const pillW = ctx.measureText(label).width + 10, pillX = padL + 6 + ctx.measureText(nLabel).width + 10;
      rr(ctx, pillX, padT + 2, pillW, 15, 5);
      ctx.fillStyle = C.ciBand; ctx.fill();
      ctx.strokeStyle = C.ciEdge; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.ciEdge; ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + 5, padT + 9.5);
    }
  } else {
    centerHint(ctx, w, h, t('pg.noTrials', { noun: actionMeta().nouns }), t('pg.flipHint', { verb: actionMeta().Verb }));
  }
  const hpt = convHover.active ? state.history[convHover.idx] : null;
  if (hpt && hpt.n > 0){
    const hx = clamp(X(hpt.n), padL, w - padR);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = rgba(C.muted, .45); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + ph); ctx.stroke();
    ctx.setLineDash([]);
    const dark = state.theme === 'dark';

    if (overlay){
      const hCol = chartColor(hVar), pVar = ps[hVar], feVar = hpt.f[hVar];
      const hy = clamp(Y(valOf(feVar, pVar)), padT, padT + ph);
      const bbV = bandBounds(pVar, hpt.n);
      const se = bandMargin(pVar, hpt.n) * 100;
      const blo = bbV[0] * 100, bhi = bbV[1] * 100;
      const gap = Math.abs(feVar - pVar) * 100;
      const gapCol = (feVar * 100 >= blo - 1e-9 && feVar * 100 <= bhi + 1e-9) ? C.good : C.warn;

      if (!dense){
        for (let i = from; i < to; i++){
          if (i === hVar) continue;
          const iy = clamp(Y(valOf(hpt.f[i], ps[i])), padT, padT + ph);
          ctx.beginPath(); ctx.arc(hx, iy, 3, 0, TAU);
          ctx.fillStyle = chartColor(i); ctx.fill();
        }
        ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU);
        ctx.fillStyle = C.surface; ctx.fill();
        ctx.strokeStyle = hCol; ctx.lineWidth = 2.4; ctx.stroke();

        const header = t('pg.ttN', { n: dys ? fmtNum(hpt.n) : nf.format(hpt.n) });
        const footer = state.hideCard ? '' : gapMode
          ? t('pg.ttMarginGap', { se: dys ? fmtDec(se, 2) : se.toFixed(2), gap: dys ? fmtDec(gap, 2) : gap.toFixed(2) })
          : t('pg.ttBandGap', { lo: dys ? fmtPctNum(blo, 1) : blo.toFixed(1), hi: dys ? fmtPctNum(bhi, 1) : bhi.toFixed(1), gap: dys ? fmtDec(gap, 2) : gap.toFixed(2) });
        const items = [];
        for (let i = from; i < to; i++){
          const raw = outcomeName(state.variables[i].name || ('Var ' + (i + 1)), i, true);
          const nm = raw.length > 11 ? raw.slice(0, 10) + '…' : raw;
          const val = gapMode
            ? (dys ? fmtDec(Math.abs(hpt.f[i] - ps[i]) * 100, 2) : (Math.abs(hpt.f[i] - ps[i]) * 100).toFixed(2)) + ' pp'
            : (dys ? fmtPct(hpt.f[i] * 100, 1) : (hpt.f[i] * 100).toFixed(1) + '%');
          const tgt = state.hideCard ? '' : gapMode
            ? t('pg.ttExpParen', { pct: dys ? fmtPctNum(hpt.f[i] * 100, 1) : (hpt.f[i] * 100).toFixed(1) })
            : (dys ? '(' + fmtPct(ps[i] * 100, 1) + ')' : '(' + (ps[i] * 100).toFixed(1) + '%)');
          items.push({ i, nm, val, tgt, line: nm + ' ' + val + (tgt ? ' ' + tgt : '') });
        }
        ctx.font = '600 10px ' + MONO;
        let maxW = Math.max(ctx.measureText(header).width, ctx.measureText(footer).width);
        for (const it of items){
          const wRow = 16 + ctx.measureText(it.line).width;
          if (wRow > maxW) maxW = wRow;
        }
        const rowH = 14, rawW = maxW + 16, rawH = (span + (state.hideCard ? 1 : 2)) * rowH + 10;
        let bx = hx + 12;
        if (bx + rawW > w - padR) bx = hx - 12 - rawW;
        const {bx:boxX,by,boxW,boxH}=boundedTooltipBox(bx,hy-rawH/2,rawW,rawH,w,h);bx=boxX;
        rr(ctx, bx, by, boxW, boxH, 7);
        ctx.fillStyle = C.surface; ctx.fill();
        ctx.strokeStyle = rgba(hCol, .7); ctx.lineWidth = 1; ctx.stroke();

        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.font = '600 10px ' + MONO; ctx.fillStyle = C.ink;
        ctx.fillText(header, bx + 8, by + 5 + rowH / 2, Math.max(0,boxW-16));

        items.forEach((it, idx) => {
          const ry = by + 5 + (idx + 1) * rowH, cy = ry + rowH / 2;
          const col = chartColor(it.i);
          if (it.i === hVar){
            rr(ctx, bx + 4, ry + 1, Math.max(0,boxW - 8), rowH - 2, 4);
            ctx.fillStyle = rgba(col, .16); ctx.fill();
          }
          if (it.i === si){
            ctx.beginPath(); ctx.arc(bx + 12, cy, 4.3, 0, TAU);
            ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(bx + 12, cy, it.i === si ? 2.6 : 2.8, 0, TAU);
          ctx.fillStyle = col; ctx.fill();
          ctx.font = (it.i === hVar ? '600 ' : '500 ') + '10px ' + MONO;
          ctx.fillStyle = it.i === hVar ? C.ink : C.muted;
          ctx.fillText(it.line, bx + 20, cy, Math.max(0,boxW-28));
        });

        if (!state.hideCard){
          ctx.font = '500 10px ' + MONO; ctx.fillStyle = gapCol;
          ctx.fillText(footer, bx + 8, by + 5 + (span + 1) * rowH + rowH / 2, Math.max(0,boxW-16));
        }
      } else {
        if (siOnPage && si !== hVar){
          const sy = clamp(Y(valOf(hpt.f[si], p)), padT, padT + ph);
          ctx.beginPath(); ctx.arc(hx, sy, 3.2, 0, TAU);
          ctx.fillStyle = chartColor(si); ctx.fill();
          ctx.strokeStyle = C.surface; ctx.lineWidth = 1.2; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(hx, hy, 5, 0, TAU);
        ctx.fillStyle = C.surface; ctx.fill();
        ctx.strokeStyle = hCol; ctx.lineWidth = 2.4; ctx.stroke();

        const raw = outcomeName(state.variables[hVar].name || ('Var ' + (hVar + 1)), hVar);
        const nm = raw.length > 20 ? raw.slice(0, 19) + '…' : raw;
        const note = si !== hVar
          ? t('pg.ttSelected', { name: outcomeName(state.variables[si].name || ('Var ' + (si + 1)), si).slice(0, 18) })
          : t('pg.ttPage', { from: dys ? fmtNum(from + 1) : nf.format(from + 1), to: dys ? fmtNum(to) : nf.format(to), k: dys ? fmtNum(K) : nf.format(K) });
        const nRow = { text: t('pg.ttN', { n: dys ? fmtNum(hpt.n) : nf.format(hpt.n) }), color: C.ink, bold: true };
        const nmRow = { text: nm, color: C.ink, bold: true, dot: hCol };
        const exTxt = dys ? fmtPctNum(feVar * 100, 2) : (feVar * 100).toFixed(2);
        const tgTxt = dys ? fmtPctNum(pVar * 100, 2) : (pVar * 100).toFixed(2);
        const gapTxt = dys ? fmtDec(gap, 2) : gap.toFixed(2);
        const seTxt = dys ? fmtDec(se, 2) : se.toFixed(2);
        const loTxt = dys ? fmtPctNum(blo, 1) : blo.toFixed(1);
        const hiTxt = dys ? fmtPctNum(bhi, 1) : bhi.toFixed(1);
        const rows = state.hideCard ? [
          nRow,
          nmRow,
          { text: t('pg.ttExp', { pct: exTxt }), color: C.ink },
          { text: note, color: C.faint }
        ] : gapMode ? [
          nRow,
          nmRow,
          { text: t('pg.ttGap', { gap: gapTxt }), color: gapCol },
          { text: t('pg.ttMargin', { se: seTxt }), color: C.muted },
          { text: t('pg.ttExp', { pct: exTxt }), color: C.muted },
          { text: t('pg.ttTarget', { pct: tgTxt }), color: C.muted },
          { text: note, color: C.faint }
        ] : [
          nRow,
          nmRow,
          { text: t('pg.ttExp', { pct: exTxt }), color: C.ink },
          { text: t('pg.ttTarget', { pct: tgTxt }), color: C.muted },
          { text: t('pg.ttBand', { lo: loTxt, hi: hiTxt }), color: C.muted },
          { text: t('pg.ttGap', { gap: gapTxt }), color: gapCol },
          { text: note, color: C.faint }
        ];
        ctx.font = '600 10px ' + MONO;
        const maxW = Math.max(...rows.map(r => (r.dot ? 14 : 0) + ctx.measureText(r.text).width));
        const rowH = 14.5, rawW = maxW + 16, rawH = rows.length * rowH + 10;
        let bx = hx + 12;
        if (bx + rawW > w - padR) bx = hx - 12 - rawW;
        const {bx:boxX,by,boxW,boxH}=boundedTooltipBox(bx,hy-rawH/2,rawW,rawH,w,h);bx=boxX;
        rr(ctx, bx, by, boxW, boxH, 7);
        ctx.fillStyle = C.surface; ctx.fill();
        ctx.strokeStyle = rgba(hCol, .7); ctx.lineWidth = 1; ctx.stroke();

        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        rows.forEach((r, idx) => {
          const cy = by + 5 + idx * rowH + rowH / 2;
          if (r.dot){
            ctx.beginPath(); ctx.arc(bx + 11.5, cy, 3, 0, TAU);
            ctx.fillStyle = r.dot; ctx.fill();
          }
          ctx.font = (r.bold ? '600 ' : '500 ') + '10px ' + MONO;
          ctx.fillStyle = r.color;
          ctx.fillText(r.text, bx + (r.dot ? 20 : 8), cy, Math.max(0,boxW-(r.dot?28:16)));
        });
      }
    } else {
      const col = chartColor(si), fe = hpt.f[si], hy = clamp(Y(valOf(fe, p)), padT, padT + ph);
      ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, TAU);
      ctx.fillStyle = C.surface; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();

      const bbS = bandBounds(p, hpt.n);
      const se = bandMargin(p, hpt.n) * 100;
      const blo = bbS[0] * 100, bhi = bbS[1] * 100;
      const gap = Math.abs(fe - p) * 100;
      const gapCol = (fe * 100 >= blo - 1e-9 && fe * 100 <= bhi + 1e-9) ? C.good : C.warn;
      const nRow = [t('pg.ttN', { n: dys ? fmtNum(hpt.n) : nf.format(hpt.n) }), C.ink];
      const exTxt = dys ? fmtPctNum(fe * 100, 2) : (fe * 100).toFixed(2);
      const tgTxt = dys ? fmtPctNum(p * 100, 2) : (p * 100).toFixed(2);
      const gapTxt = dys ? fmtDec(gap, 2) : gap.toFixed(2);
      const seTxt = dys ? fmtDec(se, 2) : se.toFixed(2);
      const loTxt = dys ? fmtPctNum(blo, 1) : blo.toFixed(1);
      const hiTxt = dys ? fmtPctNum(bhi, 1) : bhi.toFixed(1);
      const rows = state.hideCard ? [
        nRow,
        [t('pg.ttExp', { pct: exTxt }), C.ink]
      ] : gapMode ? [
        nRow,
        [t('pg.ttGap', { gap: gapTxt }), gapCol],
        [t('pg.ttMargin', { se: seTxt }), C.muted],
        [t('pg.ttExp', { pct: exTxt }), C.muted],
        [t('pg.ttTarget', { pct: tgTxt }), C.muted]
      ] : [
        nRow,
        [t('pg.ttExp', { pct: exTxt }), C.ink],
        [t('pg.ttTarget', { pct: tgTxt }), C.muted],
        [t('pg.ttBand', { lo: loTxt, hi: hiTxt }), C.muted],
        [t('pg.ttGap', { gap: gapTxt }), gapCol]
      ];
      if (ciOn){ const ci = ciBounds(fe, hpt.n); rows.push([t('pg.ttCi', { lo: dys ? fmtPctNum(ci[0] * 100, 1) : (ci[0] * 100).toFixed(1), hi: dys ? fmtPctNum(ci[1] * 100, 1) : (ci[1] * 100).toFixed(1) }), C.ciEdge]); }
      ctx.font = '500 10.5px ' + MONO;
      const rawW = Math.max(...rows.map(r => ctx.measureText(r[0]).width)) + 16, rawH = rows.length * 15 + 10;
      let bx = hx + 12;
      if (bx + rawW > w - padR) bx = hx - 12 - rawW;
      const {bx:boxX,by,boxW,boxH}=boundedTooltipBox(bx,hy-rawH/2,rawW,rawH,w,h);bx=boxX;
      rr(ctx, bx, by, boxW, boxH, 7);
      ctx.fillStyle = C.surface; ctx.fill();
      ctx.strokeStyle = rgba(col, .7); ctx.lineWidth = 1; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      rows.forEach((r, i) => { ctx.fillStyle = r[1]; ctx.fillText(r[0], bx + 8, by + 5 + 7.5 + i * 15, Math.max(0,boxW-16)); });
    }
  }
  ctx.fillStyle = C.faint; ctx.font = '500 9px ' + MONO;
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('pg.scaleFooter', { nouns: actionMeta().nouns, scale: t(linearX ? 'pg.linearScale' : 'pg.logScale') }), w - padR, h - 6);
}

/* ================= SAMPLE MEAN MODE ================= */
/* Running sample mean x̄ₙ against E[X] = sum(p_i * value_i), with a shaded 95% normal band E[X] ± 1.96·σ/√n where σ = sqrt(sum(p_i * (value_i − E[X])^2)).
   Gap mode plots |x̄ₙ − E[X]| against target 0 with the margin band [0, 1.96·σ/√n]. Called from drawConvergence() while state.convMean is on; helpers come from state.js. */
function drawSampleMean(ctx, w, h){
  const C = mysteryPalette(themeColors()), dark = state.theme === 'dark', pal = getPalette(state.theme), cbMode = getColorblindMode();
  const dys = isDyscalculia();
  const gridCol = dys ? rgba(C.muted, .07) : C.grid;
  let padL = 48, padR = 14, padT = 14, padB = 28;
  let pw = w - padL - padR, ph = h - padT - padB;
  const ms = meanStats();
  const showTheory = !state.hideCard && ms.ok; /* E[X], band, target and gap stay hidden during blind tests (and when no theory exists) */
  const E = Number.isFinite(ms.mean) ? ms.mean : 0, sd = Number.isFinite(ms.sd) ? ms.sd : 0;
  const gapMode = state.convMode === 'gap' && showTheory;
  const n = state.total;
  const xMax = Math.max(10, n), lx = Math.log10(xMax);
  const linearX = state.convScale === 'linear';
  const half = nn => 1.96 * sd / Math.sqrt(Math.max(1, nn));
  const pts = state.history.filter(pt => pt.n > 0 && Number.isFinite(pt.mean));
  const col = state.mysteryActive ? mysteryLine() : series()[3];
  const f3 = x => x.toFixed(3);
  const valOf = m => gapMode ? Math.abs(m - E) : m; /* plotted value: the running mean, or its absolute gap from E[X] in Gap mode */
  const target = gapMode ? 0 : E;

  let lo, hi;
  if (gapMode){
    lo = 0; hi = half(xMax);
    for (const pt of pts){ const g = Math.abs(pt.mean - E); if (g > hi) hi = g; }
    if (!(hi > 1e-9)) hi = 0.5;
    hi *= 1.16;
  } else {
    if (showTheory){ lo = E - half(xMax); hi = E + half(xMax); }
    else { lo = Infinity; hi = -Infinity; } /* blind test: range comes only from the observed running means */
    for (const pt of pts){ if (pt.mean < lo) lo = pt.mean; if (pt.mean > hi) hi = pt.mean; }
    if (showTheory){ lo = Math.min(lo, E); hi = Math.max(hi, E); }
    if (!(hi >= lo)){ lo = 0; hi = 1; }
    if (!(hi - lo > 1e-9)){ const c = (hi + lo) / 2; const m = Math.max(0.5, Math.abs(c) * 0.05); lo = c - m; hi = c + m; }
    const pad = (hi - lo) * 0.16;
    lo -= pad; hi += pad;
  }
  if (!(Number.isFinite(lo) && Number.isFinite(hi) && hi > lo)){ lo = E - 0.5; hi = E + 0.5; }
  const Y = v => padT + (1 - (v - lo) / (hi - lo)) * ph;

  const step = niceStep((hi - lo) / (dys ? 3 : 4));
  let dec = 0;
  while (dec < 6 && Math.abs(step * Math.pow(10, dec) - Math.round(step * Math.pow(10, dec))) > 1e-6) dec++;
  ctx.font = '500 10px ' + MONO;
  if (dys){
    let maxYw = 0;
    for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9; k++){
      const lw = ctx.measureText(fmtDec(k * step, dec)).width;
      if (lw > maxYw) maxYw = lw;
    }
    padL = Math.max(48, Math.ceil(maxYw) + 14);
    pw = w - padL - padR;
    if (pw < 30) return;
  }
  const X = nn => convX(nn, padL, pw, xMax);
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9; k++){
    const t = k * step, y = Y(t);
    ctx.strokeStyle = gridCol; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
    ctx.fillStyle = C.muted;
    ctx.fillText(dys ? fmtDec(t, dec) : t.toFixed(dec), padL - 7, y);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  if (dys){
    const ticks = [];
    if (linearX){
      const xStep = niceStep(xMax / 4);
      for (let nn = 0; nn <= xMax + 1e-9; nn += xStep) ticks.push(Math.round(nn));
    } else {
      for (let d = 0; d <= Math.floor(lx + 1e-9); d++) ticks.push(Math.pow(10, d));
    }
    drawDysXTicks(ctx, ticks, X, w, padT, ph, gridCol, C, tick => fmtNum(tick), tick => shortN(tick));
  } else if (linearX){
    const xStep = niceStep(xMax / 5);
    for (let nn = 0; nn <= xMax + 1e-9; nn += xStep){
      const tick = Math.round(nn), x = X(tick);
      ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.fillText(shortN(tick), x, padT + ph + 7);
    }
  } else {
    for (let d = 0; d <= Math.floor(lx + 1e-9); d++){
      const nn = Math.pow(10, d), x = X(nn);
      ctx.strokeStyle = C.grid;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
      ctx.fillStyle = C.muted;
      ctx.fillText(shortN(nn), x, padT + ph + 7);
    }
  }

  ctx.save();
  ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();
  if (n > 0 && showTheory){
    const NS = 110;
    const bandN = i => linearX ? 1 + (xMax - 1) * i / NS : Math.pow(10, lx * i / NS);
    ctx.beginPath();
    if (gapMode){
      /* margin band [0, 1.96·σ/√n] */
      ctx.moveTo(X(1), Y(0));
      ctx.lineTo(X(xMax), Y(0));
      for (let i = NS; i >= 0; i--){
        const nn = bandN(i);
        ctx.lineTo(X(nn), Y(half(nn)));
      }
    } else {
      for (let i = 0; i <= NS; i++){
        const nn = bandN(i), x = X(nn), y = Y(E - half(nn));
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      for (let i = NS; i >= 0; i--){
        const nn = bandN(i);
        ctx.lineTo(X(nn), Y(E + half(nn)));
      }
    }
    ctx.closePath();
    ctx.fillStyle = C.band; ctx.fill();
    ctx.strokeStyle = C.bandEdge; ctx.lineWidth = 1; ctx.stroke();
  }
  if (n > 0 && pts.length){
    ctx.save();
    const meanDash = state.mysteryActive ? MYSTERY_DASHES[3] : (cbMode !== 'default' ? pal.dashes[3] : null);
    if (meanDash) ctx.setLineDash(meanDash);
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const x = X(pt.n), y = Y(valOf(pt.mean));
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.strokeStyle = col; ctx.lineWidth = 2 + (dys ? 0.75 : 0); ctx.lineJoin = 'round';
    ctx.shadowColor = rgba(col, .55); ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (showTheory){
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = rgba(C.theo, .85); ctx.lineWidth = dys ? 2.75 : 1.5;
    ctx.beginPath(); ctx.moveTo(padL, Y(target)); ctx.lineTo(w - padR, Y(target)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  ctx.restore();

  if (n > 0 && pts.length){
    const pt = pts[pts.length - 1];
    const x = clamp(X(pt.n), padL, w - padR), y = clamp(Y(valOf(pt.mean)), padT, padT + ph);
    if (state.chartPulse > 0){
      const rad = 5 + (1.2 - state.chartPulse) * 10;
      ctx.strokeStyle = rgba(col, Math.max(0, state.chartPulse) * 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.surface; ctx.lineWidth = 1.5; ctx.stroke();
    if (!convHover.active && !dys){ /* hover tooltip replaces the static value pill */
      const txt = gapMode ? '|x̄ₙ − E[X]| = ' + f3(Math.abs(pt.mean - E)) : 'x̄ₙ = ' + f3(pt.mean);
      ctx.font = '600 10px ' + MONO;
      const rawW = ctx.measureText(txt).width + 12;
      let bx = x + 9, by = y - 22;
      if (bx + rawW > w - padR) bx = x - 9 - rawW;
      const box=boundedTooltipBox(bx,by,rawW,16,w,h);bx=box.bx;by=box.by;
      rr(ctx, bx, by, box.boxW, box.boxH, 5);
      ctx.fillStyle = C.surface; ctx.fill();
      ctx.strokeStyle = rgba(col, .7); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + 6, by + 8.5, Math.max(0,box.boxW-12));
    }
  }

  if (dys && (showTheory || (n > 0 && pts.length))){
    const items = [];
    if (showTheory) items.push({ kind: 'diamond', label: t('dys.badge.target'), value: gapMode ? fmtDec(0, 2) + ' pp' : fmtDec(E, 3), color: C.theo });
    if (n > 0 && pts.length){
      const lastPt = pts[pts.length - 1];
      items.push({ kind: 'circle', label: t('dys.badge.estimate'), value: gapMode ? fmtDec(Math.abs(lastPt.mean - E), 3) + ' pp' : fmtDec(lastPt.mean, 3), color: col });
    }
    if (items.length) drawDysBadges(ctx, w, h, padL, padR, padT, padB, C, items);
  }
  if (!dys && showTheory){
    ctx.font = '500 10px ' + MONO;
    const tag = gapMode ? t('pg.targetZeroShort') : 'E[X] = ' + f3(E);
    const tw3 = ctx.measureText(tag).width + 10;
    const ty = clamp(Y(target) - 16, padT + 2, padT + ph - 16);
    rr(ctx, w - padR - tw3 - 2, ty, tw3, 14, 4);
    ctx.fillStyle = C.surface; ctx.fill();
    ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, w - padR - tw3 + 3, ty + 7.5);
  }

  if (n > 0){
    ctx.font = '500 10px ' + MONO;
    ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText('n = ' + (dys ? fmtNum(n) : nf.format(n)), padL + 6, padT + 4);
  } else {
    /* empty state: park the hint clearly above the dashed target line (and its right-side badge) instead of covering them */
    const am = actionMeta(), hintH = 48;
    let hintTop;
    if (showTheory){
      const tY = Y(target);
      hintTop = tY - hintH - 20;
      if (hintTop < padT + 4) hintTop = Math.min(tY + 20, padT + ph - hintH - 4);
    }
    centerHint(ctx, w, h, t('pg.noTrials',{noun:am.nouns}), t(showTheory?'pg.meanConverge':'pg.meanSettle',{verb:am.Verb}), hintTop);
  }

  const hpt = convHover.active ? state.history[convHover.idx] : null;
  if (hpt && hpt.n > 0 && Number.isFinite(hpt.mean)){
    const hx = clamp(X(hpt.n), padL, w - padR), hy = clamp(Y(valOf(hpt.mean)), padT, padT + ph);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = rgba(C.muted, .45); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + ph); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, TAU);
    ctx.fillStyle = C.surface; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();

    const hh = half(hpt.n), gap = Math.abs(hpt.mean - E);
    const inside = gap <= hh + 1e-9 * Math.max(1, Math.abs(E));
    const gapCol = inside ? C.good : C.warn;
    const fd = v => dys ? fmtDec(v, 3) : f3(v);
    const nRow = [t('pg.ttN', { n: dys ? fmtNum(hpt.n) : nf.format(hpt.n) }), C.ink];
    const rows = !showTheory ? [
      nRow,
      ['x̄ₙ: ' + fd(hpt.mean), C.ink]
    ] : gapMode ? [
      nRow,
      ['|x̄ₙ − E[X]|: ' + fd(gap), gapCol],
      [t('pg.ttMargin', { se: fd(hh) }), C.muted],
      ['x̄ₙ: ' + fd(hpt.mean), C.muted],
      ['E[X]: ' + fd(E), C.muted]
    ] : [
      nRow,
      ['x̄ₙ: ' + fd(hpt.mean), C.ink],
      ['E[X]: ' + fd(E), C.muted],
      [t('pg.ttBandTo', { lo: fd(E - hh), hi: fd(E + hh) }), C.muted],
      ['|x̄ₙ − E[X]|: ' + fd(gap), gapCol]
    ];
    ctx.font = '500 10.5px ' + MONO;
    const rawW = Math.max(...rows.map(r => ctx.measureText(r[0]).width)) + 16, rawH = rows.length * 15 + 10;
    let bx = hx + 12;
    if (bx + rawW > w - padR) bx = hx - 12 - rawW;
    const {bx:boxX,by,boxW,boxH}=boundedTooltipBox(bx,hy-rawH/2,rawW,rawH,w,h);bx=boxX;
    rr(ctx, bx, by, boxW, boxH, 7);
    ctx.fillStyle = C.surface; ctx.fill();
    ctx.strokeStyle = rgba(col, .7); ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    rows.forEach((r, i) => { ctx.fillStyle = r[1]; ctx.fillText(r[0], bx + 8, by + 5 + 7.5 + i * 15, Math.max(0,boxW-16)); });
  }
  ctx.fillStyle = C.faint; ctx.font = '500 9px ' + MONO;
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('pg.scaleFooter', { nouns: actionMeta().nouns, scale: t(linearX ? 'pg.linearScale' : 'pg.logScale') }), w - padR, h - 6);
}

