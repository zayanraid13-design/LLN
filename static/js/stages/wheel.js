import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments, displayVarName, displayVarColor } from '../state.js';
import { getColorblindMode } from '../settings.js';
import { t, getLang } from '../i18n.js';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const shownName = (name, idx) => state.mysteryActive ? displayVarName(name, idx, false) : (OUTCOME_KEYS[String(name||'').toLowerCase()] ? t(OUTCOME_KEYS[String(name||'').toLowerCase()]) : (name||'Var'));
let wheelCache = null;
function getWheelCache(R, variables, segs){
  const dpr = wheelSize.dpr, mode = getColorblindMode(), lang = getLang(), theme = state.theme;
  if (wheelCache && !state.wheelDirty && wheelCache.R === R && wheelCache.dpr === dpr && wheelCache.mode === mode && wheelCache.lang === lang && wheelCache.theme === theme && wheelCache.hideCard === state.hideCard && wheelCache.mysteryActive === state.mysteryActive) return wheelCache;
  const n = segs.length, C = themeColors();
  const S = Math.max(2, Math.ceil(R * 2 * dpr));
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, R * dpr, R * dpr);
  const mystery = state.mysteryActive === true;
  for (const s of segs){
    const col = displayVarColor(variables[s.idx], s.idx);
    let g = col;
    if (n <= 150 && !mystery){
      g = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
      g.addColorStop(0, mix(col, '#ffffff', 0.22));
      g.addColorStop(1, col);
    }
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, s.start - HALF, s.end - HALF); c.closePath();
    c.fillStyle = g; c.fill();
    if (n <= 150){ c.strokeStyle = mystery ? 'rgba(255,255,255,0.25)' : C.surface; c.lineWidth = 2; c.stroke(); }
    const ang = s.end - s.start;
    if (ang > 0){
      const chord = ang * R * 0.44;
      if (chord < 11 || ang < 0.14) continue;
      const mid = (s.start + s.end) / 2;
      const flip = mid > HALF && mid < Math.PI + HALF;
      c.save();
      c.rotate(mid - HALF + (flip ? Math.PI : 0));
      c.fillStyle = mystery ? '#ffffff' : labelOn(col);
      c.textBaseline = 'middle';
      c.textAlign = flip ? 'left' : 'right';
      const maxW = R * 0.5;
      const narrow = ang < 0.32;
      c.font = (narrow ? '600 9px ' : '600 12px ') + DISPLAY;
      let name = mystery ? '?' : shownName(variables[s.idx].name, s.idx);
      if (c.measureText(name).width > maxW){
        while (name.length > 1 && c.measureText(name + '…').width > maxW) name = name.slice(0, -1);
        name += '…';
      }
      const labelR = narrow ? 0.92 : 0.88;
      const x = flip ? -R * labelR : R * labelR;
      if (ang > 0.48 && !state.hideCard){
        c.fillText(name, x, -7);
        c.font = '500 10px ' + MONO;
        c.fillText(theoShort(s.idx), x, 8);
      } else if (narrow) {
        c.font = '700 9px ' + DISPLAY;
        c.fillText(name, x, 0);
      } else {
        c.fillText(name, x, 0);
      }
      c.restore();
    }
  }
  wheelCache = { cv, segs, R, dpr, mode, lang, theme, hideCard: state.hideCard, mysteryActive: state.mysteryActive };
  state.wheelDirty = false;
  return wheelCache;
}
function drawWheel(now, variables = state.variables, weights = variables.map(v => v.weight)){
  const sz = wheelSize, ctx = wheelCtx;
  if (sz.w < 20 || sz.h < 20) return;
  ctx.setTransform(sz.dpr, 0, 0, sz.dpr, 0, 0);
  ctx.clearRect(0, 0, sz.w, sz.h);
  const C = themeColors(), w = sz.w, h = sz.h, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 16;
  if (R < 30) return;

  ctx.beginPath(); ctx.arc(cx, cy, R + 10, 0, TAU); ctx.fillStyle = C.ring; ctx.fill();

  const tw = weights.reduce((sum, weight) => sum + Math.max(0, Number(weight) || 0), 0);
  const segs = state.hideCard ? computeSegments() : (tw > 0 ? variables.reduce((out, v, idx) => {
    const weight = Math.max(0, Number(weights[idx]) || 0);
    if (weight > 0){ const start = out.length ? out[out.length - 1].end : 0; out.push({ start, end: start + weight / tw * TAU, idx }); }
    return out;
  }, []) : computeSegments());
  const cache = getWheelCache(R, variables, segs);
  if (segs.length){
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.wheelAngle);
    ctx.drawImage(cache.cv, -R, -R, R * 2, R * 2);
    if (state.pulse > 0 && state.lastWinner){
      const s = segs.find(x => state.variables[x.idx].id === state.lastWinner.id);
      if (s){
        ctx.fillStyle = 'rgba(255,255,255,' + (state.pulse * 0.28 * (0.65 + 0.35 * Math.sin(now / 85))).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, s.start - HALF, s.end - HALF); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = C.hub; ctx.fill();
    ctx.setLineDash([5, 6]); ctx.strokeStyle = rgba(C.muted, .5); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.muted; ctx.font = '500 12px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t(state.variables.length ? 'stage.giveWeight' : 'pg.noVariablesYet'), cx, cy + R * 0.55);
  }

  ctx.strokeStyle = rgba(C.ink, 0.28); ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++){
    const a = i / 60 * TAU, co = Math.cos(a), si2 = Math.sin(a);
    const outer = R + (i % 5 ? 6 : 8);
    ctx.beginPath();
    ctx.moveTo(cx + co * (R + 3), cy + si2 * (R + 3));
    ctx.lineTo(cx + co * outer, cy + si2 * outer);
    ctx.stroke();
  }

  ctx.beginPath(); ctx.arc(cx, cy, R * 0.30, 0, TAU);
  ctx.fillStyle = C.hub; ctx.fill();
  ctx.strokeStyle = C.ring; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = C.muted; ctx.font = '600 8px ' + DISPLAY; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S I M S', cx, cy - 11);
  ctx.fillStyle = C.ink;
  ctx.font = '700 ' + (state.total >= 1e6 ? 12 : state.total >= 1e4 ? 15 : 18) + 'px ' + MONO;
  ctx.fillText(nf.format(state.total), cx, cy + 6);

  const wob = state.wobble * 0.22 * Math.sin(now / 26);
  ctx.save();
  ctx.translate(cx, cy - R - 4); ctx.rotate(wob);
  ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.lineTo(0, 18); ctx.closePath();
  ctx.fillStyle = C.pointer;
  ctx.shadowColor = rgba(C.pointer, .6); ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = C.surface; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

/* ================= STAGE BACKDROP ================= */
export { drawWheel };

