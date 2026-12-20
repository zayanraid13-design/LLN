import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments } from '../state.js';
import { getColorblindMode, getPalette } from '../settings.js';
import { drawBackdrop, drawGroundShadow } from './shared.js';
import { diceFaceDuringSpin } from '../anim-math.js';
const PIPS = {
  1:[[0,0]], 2:[[-1,-1],[1,1]], 3:[[-1,-1],[0,0],[1,1]],
  4:[[-1,-1],[1,-1],[-1,1],[1,1]], 5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],
  6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]
};
const WEIRD_SIX = [[-1.02,-.82,.92],[.96,-1.04,1.14],[-.86,.14,.86],[1.06,-.06,1.08],[-1.06,.98,1.16],[.84,.88,.88]];
function drawDice(now){
  const sz = wheelSize, ctx = wheelCtx;
  const cx = sz.w / 2, cy = sz.h / 2, R = Math.min(sz.w, sz.h) / 2 - 16;
  if (R < 30) return;
  const isLoaded = !state.hideCard && ((state.activePreset && state.activePreset.key === 'loaded') || (state.variables.length === 6 && state.variables.some(v => v.weight !== state.variables[0].weight)));
  const half = R * 0.5, rad = half * 0.3;
  const groundY = cy + R * 0.9;
  drawBackdrop(ctx, cx, cy, R, groundY);

  const a = state.anim;
  const spinning = !!a && a.kind === 'dice';
  const e = spinning ? a.e : 0;
  const hops = spinning ? (a.batch >= 100 ? 6 : 4) : 0;
  const hop = spinning
    ? Math.abs(Math.sin(e * Math.PI * hops)) * R * 0.4 * (1 - 0.6 * e)
    : (reduced ? 0 : Math.sin(now / 1000) * R * 0.025);
  const th = state.wheelAngle
    + (spinning || reduced ? 0 : Math.sin(now / 1600) * 0.02)
    + (spinning || reduced ? 0 : state.wobble * (1 - state.wobble) * 0.48 * Math.sin(now / 30)); /* settle starts at 0: no jump at landing */
  const yy = cy - hop;

  let face = 1;
  if (spinning){
    face = a.face != null ? diceFaceDuringSpin(state.wheelAngle, a.to, a.face) : (1 + Math.floor(now / 80) % 6);
  } else {
    const li = state.lastWinner ? idxOf(state.lastWinner.id) : -1;
    face = li >= 0 ? state.stage.face[li] : (isLoaded ? 6 : 1);
  }
  const cbMode = getColorblindMode();
  const cbDice = cbMode !== 'default' ? getPalette(state.theme, cbMode).dice : null;
  const weirdBlueSix = !cbDice && isLoaded && face === 6;
  const pal = cbDice
    ? { a:cbDice.a, b:cbDice.b, edge:cbDice.edge, rim:rgba(cbDice.rim, .55), pip:cbDice.pip, accent:cbDice.rim }
    : isLoaded
      ? { a:'#1e2330', b:'#0b0d14', edge:'#050609', rim:'rgba(148,163,184,.45)', pip:'#ffffff', accent:'#38bdf8' }
      : (state.theme === 'dark'
        ? { a:'#ff6b81', b:'#d61f4d', edge:'#8f1030', pip:'#fff5f7', accent:'#ff6b81' }
        : { a:'#ef4459', b:'#b01238', edge:'#7c0d29', pip:'#ffffff', accent:'#ef4459' });

  const shScale = clamp(1 - hop / (R * 0.5) * 0.4, 0.45, 1.1);
  drawGroundShadow(ctx, cx, groundY, half * 1.15 * shScale, shScale);

  ctx.save();
  ctx.translate(cx, yy);

  if (spinning && !reduced){
    for (const g of [0.4, 0.8]){
      ctx.save();
      ctx.rotate(th - 0.5 * (1 - e) * g);
      ctx.globalAlpha = 0.06;
      rr(ctx, -half, -half, half * 2, half * 2, rad);
      ctx.fillStyle = pal.a; ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  ctx.rotate(th);
  rr(ctx, -half + half * 0.12, -half + half * 0.16, half * 2, half * 2, rad);
  ctx.fillStyle = pal.edge; ctx.fill();

  const bg = ctx.createLinearGradient(-half, -half, half, half);
  bg.addColorStop(0, weirdBlueSix ? '#2563a8' : pal.a); bg.addColorStop(1, weirdBlueSix ? '#102b57' : pal.b);
  rr(ctx, -half, -half, half * 2, half * 2, rad);
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = isLoaded ? pal.rim : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.stroke();

  ctx.beginPath(); ctx.arc(-half * 0.55, -half * 0.55, half * 0.16, 0, TAU);
  ctx.fillStyle = rgba(pal.pip, .22); ctx.fill();

  const p = half * (weirdBlueSix ? 0.5 : 0.52), pr = half * 0.155;
  const pips = weirdBlueSix ? WEIRD_SIX : PIPS[face];
  for (const [px, py, sc = 1] of pips){
    const r = pr * sc;
    ctx.beginPath(); ctx.arc(px * p, py * p, r, 0, TAU);
    ctx.fillStyle = pal.pip;
    if (weirdBlueSix){
      ctx.shadowColor = '#93ddff';
      ctx.shadowBlur = state.pulse > 0 && !spinning ? 14 * state.pulse : 8;
    } else if (cbDice){
      ctx.shadowColor = cbDice.rim;
      ctx.shadowBlur = state.pulse > 0 && !spinning ? 12 * state.pulse : 6;
    } else if (state.pulse > 0 && !spinning){
      ctx.shadowColor = 'rgba(255,255,255,.9)';
      ctx.shadowBlur = 12 * state.pulse;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(px * p - r * 0.25, py * p - r * 0.25, r * 0.35, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fill();
  }
  ctx.restore();

  if (state.pulse > 0 && state.lastWinner){
    ctx.strokeStyle = rgba(weirdBlueSix ? '#38bdf8' : (cbDice ? cbDice.rim : pal.a), state.pulse * 0.55);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, yy, half * (1.45 + (1 - state.pulse) * 0.4), 0, TAU); ctx.stroke();
  }
}
export { drawDice };

