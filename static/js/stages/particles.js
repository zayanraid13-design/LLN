import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments } from '../state.js';
import { trafficGeom } from './shared.js';
function spawnParticles(color){
  if (wheelSize.w < 20) return;
  const cx = wheelSize.w / 2, cy = wheelSize.h / 2, R = Math.min(wheelSize.w, wheelSize.h) / 2 - 16;
  const k = state.stage.kind;
  const C = themeColors();
  let ox = cx, oy = cy, fan = true;
  if (state.mystery){ fan = false; }
  else if (k === 'wheel'){ oy = cy - R + 6; }
  else if (k === 'traffic'){
    const g = trafficGeom(cx, cy, R);
    const li = state.lastWinner ? idxOf(state.lastWinner.id) : -1;
    oy = li >= 0 ? g.ys[state.stage.lamp[li]] : cy;
    fan = false;
  } else { fan = false; }
  for (let i = 0; i < 18; i++){
    const ang = fan ? Math.PI * (0.12 + 0.76 * Math.random()) : Math.random() * TAU;
    const sp = (fan ? 70 : 90) + 150 * Math.random();
    const life = 0.5 + 0.45 * Math.random();
    state.particles.push({
      x: ox + (Math.random() - .5) * 10,
      y: oy + (fan ? 0 : (Math.random() - .5) * 10),
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp * (fan ? 0.9 : 1) - (fan ? 40 : 60),
      life, max: life, r: 1.5 + 2 * Math.random(),
      color: i % 3 === 0 ? (state.mystery ? '#ffffff' : C.pointer) : (state.mystery ? '#7c3aed' : color)
    });
  }
}
function updateParticles(dt){
  for (let i = state.particles.length - 1; i >= 0; i--){
    const p = state.particles[i];
    p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
function drawParticles(ctx){
  for (const p of state.particles){
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * a), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

/* ================= STAGE: WHEEL ================= */
let wheelCache = null; /* pre-rendered wheel bitmap: rebuilt only when variables, weights, theme or size change */
export { spawnParticles, updateParticles, drawParticles };

