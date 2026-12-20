/* Pure seeded Monte Carlo simulations. No DOM dependencies. */
import { makeRng } from './rng.js';
import { t } from './i18n.js';

export const DRAW_POINT_CAP = 4000;
export const INTEGRANDS = {
  x2: { label: 'x²', get description(){ return t('mc.desc.x2'); }, fn: x => x * x, truth: 1 / 3, maxY: 1 },
  sin: { label: 'sin(πx)', get description(){ return t('mc.desc.sin'); }, fn: x => Math.sin(Math.PI * x), truth: 2 / Math.PI, maxY: 1 },
  exp: { label: 'e⁻ˣ²', get description(){ return t('mc.desc.exp'); }, fn: x => Math.exp(-x * x), truth: 0.746824132812427, maxY: 1 },
  quarter: { label: '4/(1+x²)', get description(){ return t('mc.desc.quarter'); }, fn: x => 4 / (1 + x * x), truth: Math.PI, maxY: 4 },
  linear: { label: '2x', get description(){ return t('mc.desc.linear'); }, fn: x => 2 * x, truth: 1, maxY: 2 },
  expx: { label: 'eˣ', get description(){ return t('mc.desc.expx'); }, fn: x => Math.exp(x), truth: Math.E - 1, maxY: Math.E },
  circle: { label: '√(1 - x²)', get description(){ return t('mc.desc.circle'); }, fn: x => Math.sqrt(Math.max(0, 1 - x * x)), truth: Math.PI / 4, maxY: 1 }
};
const clampN = n => Math.max(0, Math.floor(Number.isFinite(+n) ? +n : 0));
const milestone = n => Math.max(1, Math.floor(Math.pow(10, Math.floor(Math.log10(n)))));

export function createSimulation(mode = 'dartboard', options = {}) {
  if (!['dartboard', 'integral', 'buffon', 'walk'].includes(mode)) throw new RangeError(t('mc.err.unknownMode'));
  const rng = makeRng(options.seed ?? 'monte-carlo');
  const custom = options.customIntegrand;
  const useCustom = mode === 'integral' && custom != null;
  if (useCustom && (typeof custom.fn !== 'function' || !Number.isFinite(custom.truth) || !Number.isFinite(custom.maxY) || custom.maxY <= 0)) {
    throw new TypeError(t('mc.err.customIntegrand'));
  }
  const integrandKey = INTEGRANDS[options.integrand] ? options.integrand : 'x2';
  const integral = useCustom ? custom : INTEGRANDS[integrandKey];
  const method = options.method === 'hitmiss' ? 'hitmiss' : 'mean';
  const walkSteps = Math.max(1, Math.min(200, clampN(options.walkSteps || 20)));
  const requestedMaxY = Number(options.maxY);
  const maxY = useCustom ? (Number.isFinite(requestedMaxY) && requestedMaxY > 0 ? requestedMaxY : integral.maxY) : Math.max(integral.maxY, Number.isFinite(+options.maxY) ? +options.maxY : integral.maxY);
  const state = { mode, n: 0, hits: 0, sum: 0, mean: 0, m2: 0, sumSq: 0, maxY, points: [], history: [], integrand: integrandKey, method, walkSteps };
  function storePoint(point) {
    if (state.points.length >= DRAW_POINT_CAP) {
      // Compact visually by keeping every other point; numeric aggregates remain exact.
      state.points = state.points.filter((_, i) => i % 2 === 0);
    }
    state.points.push(point);
  }
  function record(value) {
    state.n++;
    state.sum += value;
    const delta = value - state.mean;
    state.mean += delta / state.n;
    state.m2 += delta * (value - state.mean);
    state.sumSq += value * value;
    if (state.n === 1 || state.n === milestone(state.n) || state.n % Math.max(1, Math.floor(state.n / 300)) === 0) {
      const estimate = currentEstimate();
      const last = state.history[state.history.length - 1];
      if (!last || state.n > last.n) state.history.push({ n: state.n, estimate });
      if (state.history.length > 300) state.history = state.history.filter((_, i) => i % 2 === 0);
    }
  }
  function currentEstimate() {
    if (mode === 'dartboard') return state.n ? 4 * state.hits / state.n : 0;
    if (mode === 'buffon') return state.hits ? 2 * state.n / state.hits : 0;
    if (mode === 'walk') return state.n ? Math.sqrt(state.sumSq / state.n) : 0;
    return method === 'hitmiss' ? (state.n ? state.maxY * state.hits / state.n : 0) : state.mean;
  }
  function add(count = 1) {
    const amount = clampN(count);
    for (let i = 0; i < amount; i++) {
      if (mode === 'dartboard') {
        const x = rng.next() * 2 - 1, y = rng.next() * 2 - 1;
        const hit = x * x + y * y <= 1;
        if (hit) state.hits++;
        storePoint({ x, y, hit }); record(hit ? 1 : 0);
      } else if (mode === 'integral') {
        const x = rng.next();
        const value = integral.fn(x);
        if (!Number.isFinite(value)) throw new RangeError(t('mc.err.finiteValue'));
        if (value < 0) throw new RangeError(t('mc.err.nonNegIntegrand'));
        if (method === 'hitmiss') {
          if (value > state.maxY) {
            const oldMaxY = state.maxY;
            const newMaxY = value * 1.05;
            const ratio = oldMaxY / newMaxY;
            state.maxY = newMaxY;
            state.hits *= ratio;
            state.sum *= ratio;
            state.mean *= ratio;
            state.sumSq *= ratio;
            state.m2 *= ratio * ratio;
          }
          const y = rng.next() * state.maxY, hit = y <= value;
          if (hit) state.hits++;
          storePoint({ x, y, hit }); record(hit ? 1 : 0);
        } else {
          storePoint({ x, y: value, hit: true }); record(value);
        }
      } else if (mode === 'buffon') {
        const y = rng.next() * 0.5, theta = rng.next() * (Math.PI / 2);
        const hit = y <= 0.5 * Math.sin(theta);
        if (hit) state.hits++;
        storePoint({ y, theta, hit }); record(hit ? 1 : 0);
      } else {
        let x = 0, y = 0;
        for (let j = 0; j < walkSteps; j++) { const theta = 2 * Math.PI * rng.next(); x += Math.cos(theta); y += Math.sin(theta); }
        const r = Math.hypot(x, y);
        storePoint({ x, y, r }); record(r);
      }
    }
    return snapshot();
  }
  function band() {
    if (!state.n) return [0, 0];
    if (mode === 'dartboard') {
      const sd = Math.sqrt(Math.PI * (4 - Math.PI));
      const half = 1.96 * sd / Math.sqrt(state.n); return [Math.PI - half, Math.PI + half];
    }
    if (mode === 'buffon') {
      const pHat = state.hits / state.n;
      if (!(pHat > 0)) return [0, 0];
      const est = 2 / pHat;
      const half = 1.96 * est * Math.sqrt(Math.max(0, (1 - pHat)) / (pHat * state.n));
      return [est - half, est + half];
    }
    const sd = Math.sqrt(state.n > 1 ? state.m2 / (state.n - 1) : 0);
    const scale = (mode === 'integral' && method === 'hitmiss') ? state.maxY : 1;
    const half = 1.96 * scale * sd / Math.sqrt(state.n);
    return [currentEstimate() - half, currentEstimate() + half];
  }
  function snapshot() {
    return { ...state, maxY: state.maxY, points: state.points, history: state.history, estimate: currentEstimate(), truth: mode === 'dartboard' ? Math.PI : mode === 'buffon' ? Math.PI : mode === 'walk' ? Math.sqrt(walkSteps) : integral.truth, band: band(), variance: state.n > 1 ? state.m2 / (state.n - 1) : 0, share: state.n ? state.hits / state.n : 0 };
  }
  return { add, snapshot, reset: () => createSimulation(mode, options), get rng(){ return rng; } };
}

export const createMonteCarlo = createSimulation;
