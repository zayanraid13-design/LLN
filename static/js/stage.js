import { state, wheelSize, wheelCtx } from './state.js';
import { drawWheel } from './stages/wheel.js';
import { drawCoin, drawMysteryCoin } from './stages/coin.js';
import { drawDice } from './stages/dice.js';
import { drawTraffic } from './stages/traffic.js';
import { drawParticles, spawnParticles, updateParticles } from './stages/particles.js';
export const StageRenderer = { drawStage, spawnParticles, updateParticles };
function drawStage(now, dt){
  const sz = wheelSize, ctx = wheelCtx;
  if (sz.w < 20 || sz.h < 20) return;
  const k = state.stage.kind;
  if (state.mystery){ ctx.setTransform(sz.dpr,0,0,sz.dpr,0,0); ctx.clearRect(0,0,sz.w,sz.h); drawMysteryCoin(now); }
  else if (k === 'wheel') drawWheel(now, state.variables, state.variables.map(v => v.weight));
  else { ctx.setTransform(sz.dpr,0,0,sz.dpr,0,0); ctx.clearRect(0,0,sz.w,sz.h); if (k === 'coin') drawCoin(now); else if (k === 'dice') drawDice(now); else drawTraffic(now,dt); }
  drawParticles(ctx);
}
export { drawStage, spawnParticles, updateParticles };
