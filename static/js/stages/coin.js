import { TAU, HALF, DICE_TILT, reduced, DISPLAY, MONO, nf, clamp, mix, rgba, labelOn, rr } from '../util.js';
import { state, wheelSize, wheelCtx, themeColors, colorFor, idxOf, theoShort, computeSegments } from '../state.js';
import { getColorblindMode, getPalette } from '../settings.js';
import { drawBackdrop, drawGroundShadow } from './shared.js';
import { t } from '../i18n.js';
import { coinFaceAt } from '../anim-math.js';
function drawCoinFace(ctx, faceIdx, Rc, pal){
  const e = Rc * 0.34;
  const shape = (dy, col) => {
    ctx.save();
    ctx.translate(0, dy - Rc * 0.08);
    ctx.fillStyle = col;
    ctx.beginPath();
    if (faceIdx === 0){
      ctx.moveTo(-e, e * 0.5); ctx.lineTo(-e, -e * 0.15); ctx.lineTo(-e * 0.5, e * 0.12);
      ctx.lineTo(0, -e * 0.6); ctx.lineTo(e * 0.5, e * 0.12); ctx.lineTo(e, -e * 0.15);
      ctx.lineTo(e, e * 0.5); ctx.closePath(); ctx.fill();
      for (const tx of [-e, 0, e]){
        ctx.beginPath(); ctx.arc(tx, tx === 0 ? -e * 0.6 : -e * 0.15, e * 0.14, 0, TAU); ctx.fill();
      }
    } else {
      for (let i = 0; i < 10; i++){
        const r2 = i % 2 ? e * 0.45 : e;
        const aa = -Math.PI / 2 + i * Math.PI / 5;
        const x = Math.cos(aa) * r2, y = Math.sin(aa) * r2;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  shape(-1.5, pal.hi);
  shape(0, pal.ink);
  ctx.font = '700 ' + Math.round(Rc * 0.14) + 'px ' + DISPLAY;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const word = t(faceIdx === 0 ? 'coin.heads' : 'coin.tails');
  ctx.fillStyle = pal.hi; ctx.fillText(word, 0, Rc * 0.52 - 1);
  ctx.fillStyle = pal.ink; ctx.fillText(word, 0, Rc * 0.52);
}
function drawCoin(now){
  const sz = wheelSize, ctx = wheelCtx, C = themeColors();
  const cx = sz.w / 2, cy = sz.h / 2, R = Math.min(sz.w, sz.h) / 2 - 16;
  if (R < 30) return;
  const Rc = R * 0.6, T = Rc * 0.14;
  const groundY = cy + R * 0.9;
  drawBackdrop(ctx, cx, cy, R, groundY);

  const th = state.wheelAngle;
  const a = state.anim;
  const spinning = !!a && a.kind === 'coin';
  const e = spinning ? a.e : 0;
  const lift = spinning ? Math.sin(Math.min(e, 1) * Math.PI) * R * 0.16 : (reduced ? 0 : Math.sin(now / 900) * R * 0.03);
  const rock = spinning || reduced ? 0 : Math.sin(now / 1400) * 0.03;
  const yy = cy - lift;
  const shScale = clamp(1 - lift / (R * 0.5) * 0.35, 0.5, 1.1);
  drawGroundShadow(ctx, cx, groundY, Rc * 0.9 * shScale, shScale);

  const c = Math.cos(th), s = Math.sin(th);
  const faceIdx = coinFaceAt(th);
  const sq = Math.max(Math.abs(c), 0.035);
  const edgeH = T * Math.abs(s);
  const isBiased = !state.hideCard && state.variables.length === 2 && ((state.activePreset && state.activePreset.key === 'biased') || state.variables[0].weight !== state.variables[1].weight);
  let favoredFace = 0;
  if (isBiased && state.stage.coin){
    const w0 = state.stage.coin[0] === 0 ? state.variables[0].weight : state.variables[1].weight;
    const w1 = state.stage.coin[0] === 1 ? state.variables[0].weight : state.variables[1].weight;
    favoredFace = w0 >= w1 ? 0 : 1;
  }
  const cbMode = getColorblindMode();
  const cbPal = cbMode !== 'default' ? getPalette(state.theme, cbMode) : null;
  let pal;
  if (cbPal){
    const base = cbPal.coin[isBiased ? (faceIdx === favoredFace ? 0 : 1) : faceIdx % 2];
    const mono = cbMode === 'monochrome';
    const darkInk = mono && state.theme === 'dark';
    const ink = mono ? (darkInk ? '#111111' : '#ffffff') : labelOn(base);
    pal = {
      a: mix(base, '#ffffff', 0.18), b: mix(base, '#000000', 0.24), rim: mix(base, '#ffffff', 0.45),
      eA: mix(base, '#000000', 0.28), eB: mix(base, '#000000', 0.48),
      ink, hi: mono ? (darkInk ? '#ffffff' : '#dddddd') : mix(base, '#ffffff', 0.6)
    };
  } else {
    pal = isBiased
      ? (faceIdx === favoredFace
        ? { a:'#475166', b:'#181c26', rim:'#38bdf8', eA:'#2d3548', eB:'#151924', ink:'#e0f2fe', hi:'#38bdf8' }
        : { a:'#fde68a', b:'#d97706', rim:'#fef3c7', eA:'#b45309', eB:'#78350f', ink:'#78350f', hi:'#fef3c7' })
      : (state.theme === 'dark'
        ? { a:'#ffd76a', b:'#e8940f', rim:'#ffe9a8', eA:'#b06a10', eB:'#7c4708', ink:'#5a3404', hi:'#fff0c0' }
        : { a:'#f7c04a', b:'#c2620a', rim:'#ffe1a0', eA:'#9a5b0b', eB:'#6e3f06', ink:'#4a2c05', hi:'#ffe9b8' });
  }
  const accA = cbPal ? cbPal.coin[0] : '#38bdf8';
  const accB = cbPal ? cbPal.coin[1] : '#fbbf24';

  ctx.save();
  ctx.translate(cx, yy);
  ctx.rotate(rock);

  if (spinning && !reduced){
    for (const g of [0.35, 0.7]){
      const gt = th - 0.5 * (1 - e) * g;
      const gs = Math.max(Math.abs(Math.cos(gt)), 0.035);
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = pal.a;
      ctx.beginPath(); ctx.ellipse(0, 0, Rc, Rc * gs, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (edgeH > 0.5){
    ctx.fillStyle = pal.eB;
    ctx.beginPath(); ctx.ellipse(0, edgeH / 2, Rc, Rc * sq, 0, 0, TAU); ctx.fill();
    const eg = ctx.createLinearGradient(-Rc, 0, Rc, 0);
    eg.addColorStop(0, pal.eB); eg.addColorStop(0.5, pal.eA); eg.addColorStop(1, pal.eB);
    ctx.fillStyle = eg;
    ctx.fillRect(-Rc, -edgeH / 2, Rc * 2, edgeH);
    ctx.strokeStyle = rgba(pal.ink, 0.35); ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++){
      const x = i / 9 * Rc;
      ctx.beginPath(); ctx.moveTo(x, -edgeH / 2); ctx.lineTo(x, edgeH / 2); ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(0, -edgeH / 2);
  ctx.scale(1, sq);
  const fg = ctx.createRadialGradient(-Rc * 0.35, -Rc * 0.35, Rc * 0.1, 0, 0, Rc);
  fg.addColorStop(0, pal.a); fg.addColorStop(1, pal.b);
  ctx.beginPath(); ctx.arc(0, 0, Rc, 0, TAU);
  ctx.fillStyle = fg; ctx.fill();
  ctx.save();
  if (isBiased && faceIdx === favoredFace){
    ctx.shadowColor = accA; ctx.shadowBlur = 14;
  }
  ctx.lineWidth = Rc * 0.05; ctx.strokeStyle = pal.rim; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = rgba(pal.ink, 0.3); ctx.lineWidth = 1.5;
  for (let i = 0; i < 48; i++){
    const aa = i / 48 * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(aa) * Rc * 0.93, Math.sin(aa) * Rc * 0.93);
    ctx.lineTo(Math.cos(aa) * Rc * 0.99, Math.sin(aa) * Rc * 0.99);
    ctx.stroke();
  }
  if (isBiased){
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, Rc * 0.8, Math.PI / 2, Math.PI * 1.5);
    ctx.strokeStyle = rgba(accA, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, Rc * 0.8, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = rgba(accB, 0.8); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, Rc * 0.8, 0, TAU);
    ctx.strokeStyle = rgba(pal.ink, 0.35); ctx.lineWidth = 2; ctx.stroke();
  }
  if (sq > 0.12) drawCoinFace(ctx, faceIdx, Rc, pal);
  ctx.restore();

  if (!spinning && !reduced){
    const gl = (Math.sin(now / 1100) + 1) / 2;
    if (gl > 0.88){
      const ga = (gl - 0.88) / 0.12;
      ctx.strokeStyle = rgba(pal.hi, 0.8 * ga); ctx.lineWidth = 1.5;
      const gx = Rc * 0.62, gy = -Rc * 0.62 * sq - edgeH / 2, gr = Rc * 0.1;
      ctx.beginPath();
      ctx.moveTo(gx - gr, gy); ctx.lineTo(gx + gr, gy);
      ctx.moveTo(gx, gy - gr); ctx.lineTo(gx, gy + gr);
      ctx.stroke();
    }
  }
  ctx.restore();

  if (state.pulse > 0 && state.lastWinner){
    const pulseCol = isBiased ? (faceIdx === favoredFace ? accA : accB) : C.pointer;
    ctx.strokeStyle = rgba(pulseCol, state.pulse * 0.55);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, yy, Rc * (1.12 + (1 - state.pulse) * 0.35), 0, TAU); ctx.stroke();
  }
}

/* ================= STAGE: MYSTERY COIN (Set Mystery blind test) ================= */
/* Same flip geometry for every hidden preset, so the animation never reveals whether it is a coin, die, wheel or light. */
function drawMysteryCoin(now){
  const sz = wheelSize, ctx = wheelCtx;
  const cx = sz.w / 2, cy = sz.h / 2, R = Math.min(sz.w, sz.h) / 2 - 16;
  if (R < 30) return;
  const Rc = R * 0.6, T = Rc * 0.14;
  const groundY = cy + R * 0.9;
  drawBackdrop(ctx, cx, cy, R, groundY);

  const a = state.anim;
  const spinning = !!a;
  const e = spinning ? a.e : 0;
  const th = spinning ? e * Math.PI * 10 : (state.streaming ? now / 160 : 0);
  const lift = spinning ? Math.sin(Math.min(e, 1) * Math.PI) * R * 0.16 : (reduced ? 0 : Math.sin(now / 900) * R * 0.03);
  const rock = spinning || state.streaming || reduced ? 0 : Math.sin(now / 1400) * 0.03;
  const yy = cy - lift;
  const shScale = clamp(1 - lift / (R * 0.5) * 0.35, 0.5, 1.1);
  drawGroundShadow(ctx, cx, groundY, Rc * 0.9 * shScale, shScale);

  const sq = Math.max(Math.abs(Math.cos(th)), 0.035);
  const edgeH = T * Math.abs(Math.sin(th));

  ctx.save();
  ctx.translate(cx, yy);
  ctx.rotate(rock);

  if (edgeH > 0.5){
    ctx.fillStyle = '#0a0912';
    ctx.beginPath(); ctx.ellipse(0, edgeH / 2, Rc, Rc * sq, 0, 0, TAU); ctx.fill();
    const eg = ctx.createLinearGradient(-Rc, 0, Rc, 0);
    eg.addColorStop(0, '#0a0912'); eg.addColorStop(0.5, '#252238'); eg.addColorStop(1, '#0a0912');
    ctx.fillStyle = eg;
    ctx.fillRect(-Rc, -edgeH / 2, Rc * 2, edgeH);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++){
      const x = i / 9 * Rc;
      ctx.beginPath(); ctx.moveTo(x, -edgeH / 2); ctx.lineTo(x, edgeH / 2); ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(0, -edgeH / 2);
  ctx.scale(1, sq);
  const fg = ctx.createRadialGradient(-Rc * 0.35, -Rc * 0.35, Rc * 0.1, 0, 0, Rc);
  fg.addColorStop(0, '#131122'); fg.addColorStop(1, '#0a0912');
  ctx.beginPath(); ctx.arc(0, 0, Rc, 0, TAU);
  ctx.fillStyle = fg; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, Rc, 0, TAU); ctx.clip();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Rc * 0.07; ctx.lineCap = 'butt';
  const d = Rc * 0.3;
  for (let k = -7; k <= 7; k++){
    ctx.beginPath(); ctx.moveTo(k * d - Rc, Rc); ctx.lineTo(k * d + Rc, -Rc); ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = Rc * 0.05; ctx.strokeStyle = '#252238';
  ctx.beginPath(); ctx.arc(0, 0, Rc, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 48; i++){
    const aa = i / 48 * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(aa) * Rc * 0.93, Math.sin(aa) * Rc * 0.93);
    ctx.lineTo(Math.cos(aa) * Rc * 0.99, Math.sin(aa) * Rc * 0.99);
    ctx.stroke();
  }
  if (sq > 0.12){
    ctx.font = '900 ' + Math.round(Rc * 1.0) + 'px ' + DISPLAY;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0a0912'; ctx.lineWidth = Rc * 0.14; ctx.strokeText('?', 0, Rc * 0.04);
    ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = Rc * 0.05; ctx.strokeText('?', 0, Rc * 0.04);
    ctx.fillStyle = '#7c3aed'; ctx.fillText('?', 0, Rc * 0.04);
  }
  ctx.restore();
  ctx.restore();

  if (state.pulse > 0 && state.lastWinner){
    ctx.strokeStyle = rgba('#7c3aed', state.pulse * 0.55);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, yy, Rc * (1.12 + (1 - state.pulse) * 0.35), 0, TAU); ctx.stroke();
  }
}

/* ================= STAGE: DICE ================= */
export { drawCoin, drawMysteryCoin };

