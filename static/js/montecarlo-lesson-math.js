/* LLN montecarlo-lesson-math.js - pure, deterministic Monte Carlo lesson maths.
   Node-safe: no top-level DOM access. Reuses the shared seeded RNG and formatting helpers.
   Every animation and worked example reads from the same seeded stream so Back/Next reproduce exactly. */

import { createRng, fmtFixed, fixedText, pctText, fracText, seProb, bandNormal, binomPmf } from './quiz-engine.js';

export const MC_SEED = 20260606;
export const MC_PI = Math.PI;
export const MC_P_QUARTER = Math.PI / 4;
export const MC_DART_BATCHES = [0, 20, 100, 400, 1600];
export const MC_REVEAL_COUNTS = [20, 100, 400, 1600];
export const MC_RUN_CHECKPOINTS = [20, 100, 400];
export const MC_RUN_SEEDS = [MC_SEED, MC_SEED + 101, MC_SEED + 211, MC_SEED + 307, MC_SEED + 401];
export const MC_BIAS_SIDE = 0.55;
export const MC_TINY_N = 8;

/* Seeded uniform points in the unit square [0, 1] x [0, 1].
   A point is a hit when it lands inside the quarter-circle x^2 + y^2 <= 1 (area pi/4). */
export function dartPoints(count, seed = MC_SEED) {
  const rng = createRng(seed >>> 0);
  const total = Math.max(0, Math.floor(Number(count) || 0));
  const out = [];
  for (let i = 0; i < total; i++) {
    const x = rng();
    const y = rng();
    out.push({ x, y, hit: x * x + y * y <= 1 });
  }
  return out;
}

export function piEstimate(inside, total) {
  return total > 0 ? (4 * inside) / total : 0;
}

export function dartPrefixStats(points, counts = MC_REVEAL_COUNTS) {
  const wanted = new Set(counts);
  let inside = 0;
  const out = {};
  for (let i = 0; i < points.length; i++) {
    if (points[i].hit) inside += 1;
    const n = i + 1;
    if (wanted.has(n)) {
      const est = piEstimate(inside, n);
      out[n] = { n, inside, total: n, estimate: est, error: Math.abs(est - MC_PI) };
    }
  }
  return out;
}

let cachedStream = null;
export function mcDartStream() {
  if (!cachedStream) {
    const points = dartPoints(1600, MC_SEED);
    cachedStream = { points, stats: dartPrefixStats(points) };
  }
  return cachedStream;
}

/* Five independent seeded runs up to n = 400: shows fan-out early and tightening later. */
let cachedSeries = null;
export function mcRunSeries() {
  if (cachedSeries) return cachedSeries;
  const series = MC_RUN_SEEDS.map(seed => {
    const rng = createRng(seed >>> 0);
    let inside = 0;
    const points = [];
    for (let n = 1; n <= 400; n++) {
      const x = rng();
      const y = rng();
      if (x * x + y * y <= 1) inside += 1;
      if (n === 1 || n % 2 === 0 || MC_RUN_CHECKPOINTS.indexOf(n) !== -1) {
        points.push({ n, estimate: piEstimate(inside, n) });
      }
    }
    return { seed, points };
  });
  const at = {};
  for (const n of MC_RUN_CHECKPOINTS) {
    const values = series.map(run => {
      let hit = 0;
      let x = 0;
      let y = 0;
      const rng = createRng(run.seed >>> 0);
      for (let i = 1; i <= n; i++) {
        x = rng();
        y = rng();
        if (x * x + y * y <= 1) hit += 1;
      }
      return piEstimate(hit, n);
    });
    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);
    at[n] = { values, min, max, gap: max - min, lucky: Math.max.apply(null, values.map(v => -Math.abs(v - MC_PI))) };
  }
  cachedSeries = { series, at, checkpoints: MC_RUN_CHECKPOINTS };
  return cachedSeries;
}

/* Error scaling: n -> k^2 n makes the typical error k times smaller (1/sqrt(n)). */
export function errorFactor(nFrom, nTo) {
  return Math.sqrt(nTo / nFrom);
}

export function samplesNeeded(factor, base) {
  return base * factor * factor;
}

export function sePiProp(n) {
  return seProb(MC_P_QUARTER, n);
}

export function sePiEst(n) {
  return 4 * sePiProp(n);
}

export function ciPi(n, z = 1.96) {
  const half = z * sePiEst(n);
  return { half, lo: MC_PI - half, hi: MC_PI + half, width: 2 * half, se: sePiEst(n) };
}

export function ciPropWidthPct(n, z = 1.96) {
  return 2 * z * sePiProp(n) * 100;
}

export function binomVarPi(n) {
  return n * MC_P_QUARTER * (1 - MC_P_QUARTER);
}

export function estimatorVarPi(n) {
  return 16 * MC_P_QUARTER * (1 - MC_P_QUARTER) / n;
}

/* Lesson 4 limit cases: poor coverage, tiny n and wrong shape model. */
let cachedLimits = null;
export function mcLimitStats() {
  if (cachedLimits) return cachedLimits;
  const stream = mcDartStream();
  const tinyPoints = stream.points.slice(0, MC_TINY_N);
  const tinyInside = tinyPoints.filter(p => p.hit).length;
  const tinyEst = piEstimate(tinyInside, MC_TINY_N);
  const tiny = { n: MC_TINY_N, inside: tinyInside, estimate: tinyEst, error: Math.abs(tinyEst - MC_PI) };
  const base400 = stream.stats[400];
  const covered = dartPoints(400, MC_SEED + 9001).map(p => {
    const x = p.x * MC_BIAS_SIDE;
    const y = p.y * MC_BIAS_SIDE;
    return { x, y, hit: x * x + y * y <= 1 };
  });
  const coveredHits = covered.filter(p => p.hit).length;
  cachedLimits = {
    tiny: { n: MC_TINY_N, inside: tiny.inside, estimate: tiny.estimate, error: tiny.error },
    coverage: {
      side: MC_BIAS_SIDE,
      areaShare: MC_BIAS_SIDE * MC_BIAS_SIDE,
      hits: coveredHits,
      total: covered.length,
      estimate: piEstimate(coveredHits, covered.length),
      bias: piEstimate(coveredHits, covered.length) - MC_PI,
      points: covered
    },
    wrongShape: {
      estimate: (2 * base400.inside) / base400.total,
      limit: MC_PI / 2,
      bias: MC_PI / 2 - MC_PI
    },
    uniform400: base400
  };
  return cachedLimits;
}

export function mcMathText(kind, value, dp = 3) {
  if (kind === 'pi') return fmtFixed(MC_PI, dp);
  if (kind === 'quarter-pi') return fmtFixed(MC_P_QUARTER, dp);
  if (kind === 'half-pi') return fmtFixed(MC_PI / 2, dp);
  if (kind === 'four-minus-pi') return fmtFixed(4 - MC_PI, dp);
  if (kind === 'sqrt10') return fmtFixed(Math.sqrt(10), dp);
  return fmtFixed(Number(value) || 0, dp);
}

export { fmtFixed, fixedText, pctText, fracText, bandNormal, binomPmf };
