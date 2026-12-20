/* LLN anim-math.js - pure animation planning and decoding helpers (no DOM, no state access). */
/* A spin plan maps the precomputed winner (outcome index) and the object's current angle to a landing angle.
   The stage renderers decode the same angle, so the rendered final state always shows the outcome.
   Nothing here reads or advances the simulation RNG, and nothing changes the outcomes. */
import { TAU, HALF, DICE_TILT } from './util.js';

const mod = (n, m) => ((n % m) + m) % m;

/* Angle folded into [0, TAU); never returns -0. */
export function normalizeAngle(a){
  let x = a % TAU;
  if (x < 0) x += TAU;
  if (x >= TAU) x -= TAU;
  return x === 0 ? 0 : x;
}

/* ================= COIN ================= */
/* Face 0 (heads) rests at even multiples of PI, face 1 (tails) at odd multiples of PI.
   The visible face switches only when the coin passes edge-on (odd multiples of PI/2, where cos = 0 and the
   renderer hides the face), so the face never flips while the coin is face-on: no snap at landing. */
export const coinFaceAt = angle => mod(Math.floor(angle / Math.PI + 0.5 + 1e-9), 2);
export const coinRestAngle = face => mod(Math.trunc(face || 0), 2) * Math.PI;
export function planCoinSpin(from, face, batch, isReduced){
  const f = mod(Math.trunc(Number.isFinite(face) ? face : 0), 2);
  const base = coinRestAngle(f);
  const halves = isReduced ? 2 : (batch >= 1000 ? 16 : batch >= 100 ? 14 : batch >= 10 ? 12 : 9);
  const k = Math.ceil((from + halves * Math.PI - base) / TAU);
  const to = base + k * TAU;
  return { from, to, finalAngle: base, face: f };
}

/* ================= DICE ================= */
/* The die rests on a quarter-turn class (upright square, tilted by DICE_TILT) derived from the face value.
   Pips show the exact face; orientationAt(finalAngle) === orientation(face). */
export const diceOrientation = face => mod(Math.trunc(Number.isFinite(face) ? face : 1) - 1, 4);
export const diceBaseAngle = face => DICE_TILT + diceOrientation(face) * HALF;
export const diceRestAngle = face => normalizeAngle(diceBaseAngle(face));
export const diceOrientationAt = angle => mod(Math.round((angle - DICE_TILT) / HALF), 4);
export function planDiceSpin(from, face, batch, isReduced){
  const f = mod(Math.trunc(Number.isFinite(face) ? face : 1) - 1, 6) + 1;
  const base = diceBaseAngle(f);
  const revs = isReduced ? 0 : (batch >= 1000 ? 8 : batch >= 100 ? 6 : batch >= 10 ? 5 : 4);
  const k = Math.ceil((from + revs * TAU - base) / TAU);
  const to = base + k * TAU;
  return { from, to, finalAngle: normalizeAngle(base), face: f, orientation: diceOrientation(f) };
}
/* Face shown while the die is in flight: the last quarter-turn already shows the landing face, so the face
   never jumps at the end. Earlier in the spin the face changes once per quarter-turn, in step with the rotation. */
export function diceFaceDuringSpin(angle, to, winnerFace){
  const w = mod(Math.trunc(Number.isFinite(winnerFace) ? winnerFace : 1) - 1, 6) + 1;
  if (to - angle <= HALF + 1e-9) return w;
  return mod(Math.floor((angle - DICE_TILT) / HALF), 6) + 1;
}

/* ================= TRAFFIC LIGHT ================= */
/* Lamp 0 = red, 1 = amber, 2 = green; one lamp per unit of wheelAngle. */
export const trafficLampAt = angle => mod(Math.floor(angle + 1e-6), 3);
export function planTrafficSpin(from, lamp, batch, isReduced){
  const target = mod(Math.trunc(Number.isFinite(lamp) ? lamp : 0), 3);
  const steps = isReduced ? 4 : (batch >= 1000 ? 26 : batch >= 100 ? 20 : batch >= 10 ? 16 : 11);
  /* Land half a step past the last switch, so the target lamp is already lit for one full step before
     the motion ends: the light never snaps to the outcome on the final frame. */
  const base = target + 0.5;
  const k = Math.ceil((from + steps - base) / 3);
  const to = base + k * 3;
  return { from, to, finalAngle: target, lamp: target };
}

/* ================= WHEEL ================= */
/* The pointer sits at wheel angle -PI/2, so wheelAngle = -phi puts wheel coordinate phi (in [0, TAU)) under it.
   planWheelSpin lands the pointer in the middle of the winning segment. */
export const wheelPointerAngle = angle => normalizeAngle(-angle);
export function wheelSegmentAt(angle, segs){
  if (!segs || !segs.length) return null;
  const phi = wheelPointerAngle(angle);
  for (const s of segs) if (phi >= s.start && phi < s.end) return s;
  if (phi >= segs[segs.length - 1].start) return segs[segs.length - 1];
  return segs[0];
}
export function planWheelSpin(from, segs, winner, batch, isReduced){
  const seg = segs ? segs.find(s => s.idx === winner) : null;
  if (!seg) return { from, to: from, finalAngle: normalizeAngle(from), seg: null };
  const phi = (seg.start + seg.end) / 2;
  const base = -phi;
  const revs = isReduced ? 0 : (batch >= 1000 ? 9 : batch >= 100 ? 7 : batch >= 10 ? 6 : 4);
  const k = Math.ceil((from + revs * TAU - base) / TAU);
  const to = base + k * TAU;
  return { from, to, finalAngle: normalizeAngle(base), seg };
}

/* ================= DISPATCH ================= */
export function planStageSpin(stage, from, winner, batch, isReduced, segs = null){
  const kind = stage && stage.kind;
  if (kind === 'coin') return { kind, ...planCoinSpin(from, stage.coin ? stage.coin[winner] : 0, batch, isReduced), lamp: 0 };
  if (kind === 'dice') return { kind, ...planDiceSpin(from, stage.face ? stage.face[winner] : 1, batch, isReduced), lamp: 0 };
  if (kind === 'traffic') return { kind, ...planTrafficSpin(from, stage.lamp ? stage.lamp[winner] : 0, batch, isReduced) };
  return { kind: 'wheel', ...planWheelSpin(from, segs, winner, batch, isReduced), lamp: 0 };
}
