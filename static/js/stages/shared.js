import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments } from '../state.js';
function trafficGeom(cx, cy, R){
  const hw = R * 0.66, hh = R * 1.62;
  const x = cx - hw / 2, y = cy - hh / 2 - R * 0.08;
  const lampR = hw * 0.34;
  const ys = [y + hh * 0.2, y + hh * 0.5, y + hh * 0.8];
  return { hw, hh, x, y, lampR, ys, groundY: cy + R * 0.92 };
}
function drawBackdrop(ctx, cx, cy, R, groundY){
  const C = themeColors();
  const glowCol = state.theme === 'dark' ? '#a78bfa' : '#7c3aed';
  const g = ctx.createRadialGradient(cx, cy - R * 0.15, R * 0.1, cx, cy - R * 0.15, R * 1.15);
  g.addColorStop(0, rgba(glowCol, 0.12));
  g.addColorStop(1, rgba(glowCol, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
  ctx.beginPath();
  ctx.ellipse(cx, groundY, R * 0.82, R * 0.12, 0, 0, TAU);
  ctx.strokeStyle = C.grid; ctx.lineWidth = 1.5; ctx.stroke();
}
function drawGroundShadow(ctx, cx, groundY, rx, strength){
  const C = themeColors();
  ctx.beginPath();
  ctx.ellipse(cx, groundY, rx, rx * 0.18, 0, 0, TAU);
  ctx.fillStyle = rgba(C.ink, 0.14 * strength);
  ctx.fill();
}

/* ================= STAGE: COIN ================= */
export { trafficGeom, drawBackdrop, drawGroundShadow };

