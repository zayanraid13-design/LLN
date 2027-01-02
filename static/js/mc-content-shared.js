/* LLN mc-content-shared.js - seeded values and exact fact builder for MC lesson content.
   Node-safe: no top-level DOM access. Every numeric display is computed by the same helpers
   that the quizzes use, so prose and Python cross-checks agree. */

import {
  MC_PI, MC_P_QUARTER, mcDartStream, mcRunSeries, mcLimitStats,
  fmtFixed, fixedText, pctText, fracText, sePiProp, sePiEst, ciPi, ciPropWidthPct,
  binomVarPi, estimatorVarPi, binomPmf, errorFactor, samplesNeeded, bandNormal
} from './montecarlo-lesson-math.js';

export const S = mcDartStream().stats;
export const RUN = mcRunSeries().at;
export const LIM = mcLimitStats();
export const P = MC_PI;
export const Q = MC_P_QUARTER;

export const V = {
  pi: fmtFixed(P, 3),
  pi4: fmtFixed(P, 4),
  q: fmtFixed(Q, 3),
  in20: S[20].inside, est20: fmtFixed(S[20].estimate, 3),
  in100: S[100].inside, est100: fmtFixed(S[100].estimate, 3),
  in400: S[400].inside, est400: fmtFixed(S[400].estimate, 3),
  in1600: S[1600].inside, est1600: fmtFixed(S[1600].estimate, 3),
  err100: fmtFixed(S[100].error, 4),
  err400: fmtFixed(S[400].error, 4),
  err1600: fmtFixed(S[1600].error, 4),
  gap20: fmtFixed(RUN[20].gap, 2),
  gap100: fmtFixed(RUN[100].gap, 2),
  gap400: fmtFixed(RUN[400].gap, 2),
  min20: fmtFixed(RUN[20].min, 2), max20: fmtFixed(RUN[20].max, 2),
  min400: fmtFixed(RUN[400].min, 2), max400: fmtFixed(RUN[400].max, 2),
  half100: fmtFixed(ciPi(100).half, 3),
  half400: fmtFixed(ciPi(400).half, 3),
  half1600: fmtFixed(ciPi(1600).half, 3),
  seP400: fmtFixed(sePiProp(400), 4),
  seE400: fmtFixed(sePiEst(400), 4),
  seE1600: fmtFixed(sePiEst(1600), 4),
  ciLo400: fmtFixed(ciPi(400).lo, 3),
  ciHi400: fmtFixed(ciPi(400).hi, 3),
  ciWidthPct400: fmtFixed(ciPropWidthPct(400), 2) + '%',
  varX100: fmtFixed(binomVarPi(100), 3),
  varX400: fmtFixed(binomVarPi(400), 3),
  estVar100: fmtFixed(estimatorVarPi(100), 4),
  estVar400: fmtFixed(estimatorVarPi(400), 4),
  expHits20: fmtFixed(20 * Q, 1),
  expHits50: fmtFixed(50 * Q, 1),
  expHits80: fmtFixed(80 * Q, 1),
  expHits100: fmtFixed(100 * Q, 1),
  expHits400: fmtFixed(400 * Q, 1),
  coverShare: fmtFixed(LIM.coverage.areaShare, 4),
  coverEst: fmtFixed(LIM.coverage.estimate, 2),
  coverBias: fmtFixed(LIM.coverage.bias, 3),
  tinyEst: fmtFixed(LIM.tiny.estimate, 2),
  tinyInside: LIM.tiny.inside,
  wrongEst: fmtFixed(LIM.wrongShape.estimate, 3),
  wrongLimit: fmtFixed(LIM.wrongShape.limit, 3),
  factor10: fmtFixed(errorFactor(1, 10), 2),
  relFreq400: fmtFixed((S[400].inside / 400) * 100, 1) + '%',
  relFreq100: fmtFixed((S[100].inside / 100) * 100, 1) + '%'
};

export function mcFact(type, params) {
  const x = Object.assign({}, params || {});
  let display = '';
  if (type === 'mc-pi-estimate') display = fmtFixed((4 * x.inside) / x.total, x.dp);
  else if (type === 'mc-expected-hits-pi') display = fmtFixed(x.n * Q, x.dp);
  else if (type === 'mc-error-factor') display = fmtFixed(errorFactor(x.nFrom, x.nTo), x.dp == null ? 0 : x.dp);
  else if (type === 'mc-samples-needed') display = fmtFixed(samplesNeeded(x.factor, x.base), 0);
  else if (type === 'mc-se-pi-prop') display = fmtFixed(sePiProp(x.n), x.dp);
  else if (type === 'mc-se-pi-est') display = fmtFixed(sePiEst(x.n), x.dp);
  else if (type === 'mc-ci-pi') {
    const c = ciPi(x.n, x.z == null ? 1.96 : x.z);
    display = fmtFixed(c.lo, x.dp) + ' to ' + fmtFixed(c.hi, x.dp);
  } else if (type === 'mc-ci-prop-width-pi') display = pctText(ciPropWidthPct(x.n, x.z == null ? 1.96 : x.z), x.dp);
  else if (type === 'mc-binom-var-pi') display = fmtFixed(binomVarPi(x.n), x.dp);
  else if (type === 'mc-estimator-var-pi') display = fmtFixed(estimatorVarPi(x.n), x.dp);
  else if (type === 'mc-binom-pmf-pi') display = fmtFixed(binomPmf(x.n, x.k, Q), x.dp);
  else if (type === 'mc-const') {
    const table = { pi: P, 'quarter-pi': Q, 'half-pi': P / 2, 'four-minus-pi': 4 - P, four: 4, two: 2, sqrt10: Math.sqrt(10) };
    display = fmtFixed(table[x.kind], x.dp);
  } else if (type === 'mc-symbol') {
    const table = { 'pi/4': 'π/4', 'pi/2': 'π/2', '4/pi': '4/π', '2/pi': '2/π', pi: 'π', half: '1/2', 'binomial-pi': 'B(n, π/4)' };
    display = table[x.kind] || '';
  } else if (type === 'mc-binomial-model') display = 'B(' + x.n + ', π/4)';
  else if (type === 'freq-percent') display = pctText((x.k / x.n) * 100, x.dp);
  else if (type === 'prob-frac') display = fracText(x.num, x.den);
  else if (type === 'prob-percent') display = pctText((x.num / x.den) * 100, x.dp);
  else if (type === 'expected-count') display = fmtFixed((x.n * x.num) / x.den, x.dp);
  else if (type === 'binom-var') display = fmtFixed(x.n * (x.pNum / x.pDen) * (1 - x.pNum / x.pDen), x.dp);
  else if (type === 'binom-mean') display = fmtFixed((x.n * x.pNum) / x.pDen, x.dp);
  else if (type === 'se-prob-dec') display = fmtFixed(Math.sqrt(((x.pNum / x.pDen) * (1 - x.pNum / x.pDen)) / x.n), x.dp);
  else if (type === 'band-normal') {
    const p = x.pNum / x.pDen;
    const b = bandNormal(p, x.n, x.z == null ? 1.96 : x.z);
    display = pctText(b.lo * 100, x.dp) + ' to ' + pctText(b.hi * 100, x.dp);
  } else throw new Error('Unknown MC fact type: ' + type);
  x.type = type;
  x.display = display;
  return x;
}
