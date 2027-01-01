/* LLN fx.js - celebration overlay (#fxCanvas confetti & fireworks animation loop). */
import { TAU, reduced } from './util.js';

const fx = { parts: [], shells: [], raf: 0, last: 0, ctx: null, w: 0, h: 0, dpr: 1 };
const FX_COLORS = ['#ffb020', '#22d3ee', '#f4569d', '#a3e635', '#a78bfa', '#fb7185', '#60a5fa', '#2dd4bf', '#ffffff'];
const fxPick = a => a[Math.floor(Math.random() * a.length)];
const fxRand = (a, b) => a + Math.random() * (b - a);
function fxStart(){
  const cv = document.getElementById('fxCanvas');
  if (!cv || window.innerWidth <= 0 || window.innerHeight <= 0) return false;
  cv.hidden = false;
  if (!fx.raf){ fx.last = performance.now(); fx.raf = requestAnimationFrame(fxFrame); }
  return true;
}
export function spawnConfetti(){
  if (reduced) return;
  const W = window.innerWidth, H = window.innerHeight;
  if (!fxStart()) return;
  for (let i = 0; i < 150; i++){
    const ribbon = Math.random() < 0.3;
    fx.parts.push({
      kind: 'conf', x: fxRand(W * 0.08, W * 0.92), y: fxRand(-20, H * 0.35),
      vx: fxRand(-260, 260), vy: fxRand(-320, 120),
      w: ribbon ? fxRand(3, 5) : fxRand(7, 12), h: ribbon ? fxRand(14, 22) : fxRand(5, 8),
      rot: fxRand(0, TAU), vr: fxRand(-6, 6), flip: fxRand(0, TAU), vf: fxRand(4, 11), wob: fxRand(0, TAU),
      color: fxPick(FX_COLORS), age: 0, life: fxRand(3.2, 4.8)
    });
  }
}
export function spawnFireworks(){
  if (reduced) return;
  const W = window.innerWidth, H = window.innerHeight;
  if (!fxStart()) return;
  const n = 4;
  for (let i = 0; i < n; i++){
    fx.shells.push({
      delay: i === 0 ? 0 : 0.3 + i * 0.35 + Math.random() * 0.15, t: 0, rise: i === 0 ? 0.58 : 0.5,
      x: W * (i === 0 ? 0.5 : fxRand(0.15, 0.85)), ty: H * fxRand(0.15, 0.45), y: H, py: H, color: fxPick(FX_COLORS.slice(0, 8))
    });
  }
}
function fxBurst(x, y, color){
  const count = 80;
  for (let i = 0; i < count; i++){
    const a = i / count * TAU + fxRand(-0.08, 0.08);
    const sp = (i % 2 ? 1 : 0.55) * fxRand(150, 330);
    fx.parts.push({
      kind: 'spark', x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      color: Math.random() < 0.2 ? '#ffffff' : color, size: fxRand(1.2, 2.4), age: 0, life: fxRand(0.9, 1.6)
    });
  }
}
function fxFrame(now){
  fx.raf = 0;
  const cv = document.getElementById('fxCanvas');
  if (!cv) return;
  const dt = Math.min(0.05, Math.max(0, (now - fx.last) / 1000)); fx.last = now;
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
  if (W <= 0 || H <= 0){ fx.raf = requestAnimationFrame(fxFrame); return; }
  if (!fx.ctx || fx.w !== W || fx.h !== H || fx.dpr !== dpr){
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    fx.w = W; fx.h = H; fx.dpr = dpr; fx.ctx = cv.getContext('2d');
  }
  const c = fx.ctx;
  c.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  /* rockets: wait, rise with a glowing trail, then burst */
  c.globalCompositeOperation = 'lighter';
  fx.shells = fx.shells.filter(s => {
    if (s.delay > 0){ s.delay -= dt; return true; }
    s.t += dt;
    const k = Math.min(1, s.t / s.rise), e = 1 - Math.pow(1 - k, 2);
    s.py = s.y; s.y = H - (H - s.ty) * e;
    if (k >= 1){ fxBurst(s.x, s.ty, s.color); return false; }
    c.strokeStyle = s.color; c.globalAlpha = 0.8; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(s.x, s.py + 14); c.lineTo(s.x, s.y); c.stroke();
    return true;
  });
  const keep = [];
  /* confetti first (normal blending), sparks after (additive glow) */
  c.globalCompositeOperation = 'source-over';
  for (const p of fx.parts){
    if (p.kind !== 'conf') continue;
    p.age += dt;
    p.vx *= Math.exp(-1.4 * dt); p.vy = p.vy * Math.exp(-1.1 * dt) + 520 * dt;
    p.wob += dt * 5; p.rot += p.vr * dt; p.flip += p.vf * dt;
    p.x += (p.vx + Math.sin(p.wob) * 40) * dt; p.y += p.vy * dt;
    if (p.age >= p.life || p.y > H + 40) continue;
    c.globalAlpha = Math.min(1, (p.life - p.age) / 0.6);
    c.save();
    c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.flip));
    c.fillStyle = p.color; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    c.restore();
    keep.push(p);
  }
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (const p of fx.parts){
    if (p.kind !== 'spark') continue;
    p.age += dt;
    p.px = p.x; p.py = p.y;
    p.vx *= Math.exp(-1.8 * dt); p.vy = p.vy * Math.exp(-1.8 * dt) + 170 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.age >= p.life) continue;
    const a = Math.pow(1 - p.age / p.life, 1.4);
    c.strokeStyle = p.color; c.fillStyle = p.color;
    c.globalAlpha = a * 0.55; c.lineWidth = p.size; /* trail */
    c.beginPath(); c.moveTo(p.px - p.vx * 0.05, p.py - p.vy * 0.05); c.lineTo(p.x, p.y); c.stroke();
    c.globalAlpha = a; /* glowing head */
    c.beginPath(); c.arc(p.x, p.y, p.size * 1.1, 0, TAU); c.fill();
    keep.push(p);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  fx.parts = keep;
  if (fx.parts.length || fx.shells.length) fx.raf = requestAnimationFrame(fxFrame);
  else { c.clearRect(0, 0, W, H); cv.hidden = true; }
}
