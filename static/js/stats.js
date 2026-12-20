/* LLN stats.js - pure numeric helpers (nice steps, short numbers, binomial bands). */
import { clamp } from './util.js';
/* ================= MODULE: Stats (pure numeric helpers) ================= */
export const Stats = (() => {
  function niceStep(raw){
    if (!isFinite(raw) || raw <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw - 1e-9) return m * p;
    return 10 * p;
  }
  function shortN(n){ return n >= 1e6 ? (n/1e6) + 'M' : n >= 1000 ? (n/1000) + 'k' : '' + n; }
  /* 95% SAMPLING band for the observed proportion p-hat after n trials, around the KNOWN theoretical probability p (not a confidence interval); returns [lo, hi] as fractions in 0..1.
     Exact regime (n*min(p,1-p) < 25, any n >= 1): exact two-sided Binomial interval [kLo/n, kHi/n], kLo = smallest k with CDF(k) >= 0.025 and kHi = smallest k with
     CDF(k) >= 0.975 (asymmetric; P(kLo <= X <= kHi) > 0.95). For p > 0.5 it is mirrored from the small tail (coverage stays > 95%). Otherwise: p +/- 1.96*sqrt(p(1-p)/n), clamped to [0, 1].
     Must stay identical to engine.calculate_confidence_band(). */
  function bandBounds(p, n){
    if (!(n > 0)) return [0, 1];
    p = clamp(+p || 0, 0, 1);
    if (p <= 0) return [0, 0];
    if (p >= 1) return [1, 1];
    if (n * Math.min(p, 1 - p) < 25){
      const flip = p > 0.5, q = flip ? 1 - p : p, w = 1 - q;
      if (!(q > 0) || !(w > 0)) return flip ? [1, 1] : [0, 0];
      let pmf = Math.exp(n * Math.log1p(-q)); /* P(X = 0) in log space; n*q < 25 and q <= 0.5, so exponent >= -34.7: cannot underflow, and the loop below stops at kHi (a few dozen steps) however large n is */
      const r = q / w;
      let cdf = 0, kLo = -1, kHi = n;
      for (let k = 0; k <= n; k++){
        cdf += pmf;
        if (kLo < 0 && cdf >= 0.025) kLo = k;
        if (cdf >= 0.975){ kHi = k; break; }
        pmf *= (n - k) / (k + 1) * r;
      }
      kHi = Math.min(kHi, n);
      kLo = Math.min(Math.max(kLo, 0), kHi);
      return flip ? [(n - kHi) / n, (n - kLo) / n] : [kLo / n, kHi / n];
    }
    const se = 1.96 * Math.sqrt(p * (1 - p) / n);
    return [clamp(p - se, 0, 1), clamp(p + se, 0, 1)];
  }
  /* half-width of the band around p (used by gap-mode margins) */
  function bandMargin(p, n){ const b = bandBounds(p, n); return Math.max(p - b[0], b[1] - p); }
  /* 95% Wald confidence interval around an OBSERVED proportion phat after n trials (depends only on phat and n; never uses the theoretical P) */
  function ciBounds(phat, n){
    if (!(n > 0)) return [0, 1];
    const p = clamp(+phat || 0, 0, 1);
    const se = 1.96 * Math.sqrt(p * (1 - p) / n);
    return [clamp(p - se, 0, 1), clamp(p + se, 0, 1)];
  }
  return { niceStep, shortN, bandBounds, bandMargin, ciBounds };
})();
export const { niceStep, shortN, bandBounds, bandMargin, ciBounds } = Stats;
