import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments } from '../state.js';
import { getColorblindMode, getPalette } from '../settings.js';
import { drawBackdrop, drawGroundShadow } from './shared.js';
import { trafficGeom } from './shared.js';
import { trafficLampAt } from '../anim-math.js';
function drawTraffic(now, dt){
  const sz = wheelSize, ctx = wheelCtx;
  const cx = sz.w / 2, cy = sz.h / 2, R = Math.min(sz.w, sz.h) / 2 - 16;
  if (R < 30) return;
  const g = trafficGeom(cx, cy, R);
  drawBackdrop(ctx, cx, cy, R, g.groundY);

  const dark = state.theme === 'dark';
  const pal = dark
    ? { body:'#241e46', body2:'#161130', border:'#3a3184', bezel:'#0d0a20', visor:'#120e2c', pole:'#1c1740' }
    : { body:'#413a6b', body2:'#2c2650', border:'#5a5290', bezel:'#1c1838', visor:'#262048', pole:'#332c58' };
  const cbMode = getColorblindMode();
  const LAMP = cbMode !== 'default' ? getPalette(state.theme, cbMode).traffic : ['#ff3b4d', '#ffb020', '#22c55e'];

  const a = state.anim;
  const spinning = !!a && a.kind === 'traffic';
  let active = -1;
  if (spinning){
    active = trafficLampAt(state.wheelAngle);
  } else {
    const li = state.lastWinner ? idxOf(state.lastWinner.id) : -1;
    if (li >= 0) active = state.stage.lamp[li];
  }
  for (let i = 0; i < 3; i++){
    const target = spinning
      ? (i === active ? 1 : 0.03)
      : (i === active ? (reduced ? 0.9 : 0.8 + 0.2 * Math.sin(now / 550)) : 0.05);
    state.lampGlow[i] += (target - state.lampGlow[i]) * Math.min(1, dt * 14);
  }

  drawGroundShadow(ctx, cx, g.groundY, g.hw * 0.7, 1);
  ctx.fillStyle = pal.pole;
  rr(ctx, cx - g.hw * 0.09, g.y + g.hh - 2, g.hw * 0.18, g.groundY - (g.y + g.hh) + 2, 3);
  ctx.fill();

  const hg = ctx.createLinearGradient(g.x, g.y, g.x + g.hw, g.y + g.hh);
  hg.addColorStop(0, pal.body); hg.addColorStop(1, pal.body2);
  rr(ctx, g.x, g.y, g.hw, g.hh, g.hw * 0.18);
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = pal.border; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, g.x + 4, g.y + 4, g.hw - 8, g.hh - 8, g.hw * 0.14);
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.stroke();

  for (let i = 0; i < 3; i++){
    const ly = g.ys[i], lr = g.lampR, glow = state.lampGlow[i], col = LAMP[i];
    if (glow > 0.05){
      ctx.beginPath(); ctx.arc(cx, ly, lr * 1.9, 0, TAU);
      ctx.fillStyle = rgba(col, 0.16 * glow); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, ly, lr * 1.12, 0, TAU);
    ctx.fillStyle = pal.bezel; ctx.fill();

    const dim = mix(col, pal.bezel, 0.82);
    const lg = ctx.createRadialGradient(cx - lr * 0.3, ly - lr * 0.3, lr * 0.1, cx, ly, lr);
    lg.addColorStop(0, mix(col, '#ffffff', 0.55 * glow + 0.08));
    lg.addColorStop(0.55, glow > 0.05 ? mix(dim, col, glow) : dim);
    lg.addColorStop(1, mix(col, '#000000', 0.4));
    ctx.beginPath(); ctx.arc(cx, ly, lr, 0, TAU);
    if (glow > 0.05){ ctx.shadowColor = col; ctx.shadowBlur = 26 * glow; }
    ctx.fillStyle = lg; ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(cx - lr * 0.32, ly - lr * 0.34, lr * 0.3, Math.PI * 0.9, Math.PI * 1.6);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + 0.3 * glow).toFixed(3) + ')';
    ctx.lineWidth = 2; ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, ly, lr * 1.3, Math.PI, 0);
    ctx.arc(cx, ly, lr * 1.08, 0, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = pal.visor; ctx.fill();

    if (state.pulse > 0 && i === active && !spinning){
      ctx.strokeStyle = rgba(col, state.pulse * 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, ly, lr * (1.5 + (1 - state.pulse) * 0.7), 0, TAU); ctx.stroke();
    }
  }
}

/* ================= STAGE DISPATCH ================= */
export { drawTraffic };

