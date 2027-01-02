/* LLN mc-quiz-fs.js - A-Level Further Statistics Monte Carlo diagnostic templates (9 templates). Node-safe, LF.
   Scope: unbiased estimator, Var(π̂), SE(p̂), SE(π̂), 95% intervals, CLT coverage, bias vs variance. */

import { pickIndex, pickOne } from './quiz-engine.js';
import { plainOptions, pctCand, numCand, textCand, fmtFixed, pctText } from './mc-quiz-helpers.js';
import { MC_PI, MC_P_QUARTER, sePiProp, sePiEst, ciPi, ciPropWidthPct, binomVarPi, estimatorVarPi } from './montecarlo-lesson-math.js';

const FS_DESIGNS = [
  'only the bottom-left corner patch of the square',
  'only a narrow strip along one side of the square',
  'only the top-right triangle of the square',
  'only the left half of the square',
  'only the middle band of the square',
  'only points close to the origin',
  'only the top edge of the square',
  'only a small circle around one corner'
];

export function fsBank() {
  return [
    {
      id: 'mc-fs-unbiased', level: 'further-stats', topic: 'unbiased-estimator', topicLabel: 'Unbiased estimator',
      misconception: 'mc-unbiased-estimator', misconceptionLabel: 'Estimator expectation slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'E(4X/n) = (4/n)E(X) = (4/n)(nπ/4) = π, so the estimator is unbiased.',
      generate(rng) {
        const ns = [50, 100, 200, 250, 400, 500, 800, 1000];
        const n = pickOne(rng, ns);
        return {
          key: 'n=' + n,
          prompt: 'For X ~ B(' + n + ', π/4) hits from ' + n + ' darts, an estimator of π is π̂ = 4X/' + n + '. Find E(π̂) and decide whether the estimator is unbiased.',
          options: plainOptions('π, so π̂ is unbiased', [
            textCand('4π', 'You forgot the factor 1/n: E(4X/n) = (4/n) × (nπ/4).'),
            textCand('π/4, so π̂ is biased', 'That is E(X)/n = p. Multiply by 4 to get π.'),
            textCand('nπ/4', 'That is E(X), the expected hit count, not E(π̂).'),
            textCand('0', 'A binomial count has positive mean nπ/4, so E(π̂) = π.')
          ]),
          explanation: 'E(X) = ' + n + 'π/4, so E(π̂) = (4/' + n + ') × (' + n + 'π/4) = π. Unbiased means E(π̂) equals the parameter π.',
          trap: 'Use linearity of expectation carefully: divide by n and multiply by 4.',
          math: { type: 'mc-symbol', kind: 'pi' }
        };
      }
    },
    {
      id: 'mc-fs-estimator-variance', level: 'further-stats', topic: 'estimator-variance', topicLabel: 'Variance of π̂',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Variance scaling slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'Var(4X/n) = 16p(1 − p)/n with p = π/4.',
      generate(rng) {
        const ns = [50, 100, 200, 250, 400, 500, 800, 1000];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(estimatorVarPi(n), 4);
        return {
          key: 'n=' + n,
          prompt: 'An estimator of π from ' + n + ' darts is π̂ = 4X/' + n + ', where X ~ B(' + n + ', π/4). Find Var(π̂) to 4 decimal places.',
          options: plainOptions(correct, [
            numCand(binomVarPi(n), 4, 'That is Var(X) = np(1 − p). Scale by (4/n)² for Var(π̂).'),
            numCand(sePiEst(n), 4, 'That is SE(π̂), the square root of the variance.'),
            numCand(estimatorVarPi(n) * n, 4, 'You omitted the division by n in 16p(1 − p)/n.'),
            numCand(estimatorVarPi(n) / 4, 4, 'Scaling the variance uses 4² = 16, not 4.')
          ]),
          explanation: 'Var(π̂) = (4/' + n + ')² × ' + n + 'p(1 − p) = 16p(1 − p)/' + n + ' with p = π/4, so Var(π̂) ≈ ' + correct + '.',
          trap: 'Variance scales by the square of 4/n.',
          math: { type: 'mc-estimator-var-pi', n, dp: 4 }
        };
      }
    },
    {
      id: 'mc-fs-se-prop', level: 'further-stats', topic: 'standard-error', topicLabel: 'SE(p̂)',
      misconception: 'se-formula-confusion', misconceptionLabel: 'SE formula confusion', lessonId: 'mc2', kind: 'procedural',
      trap: 'SE(p̂) = √(p(1 − p)/n), with the whole fraction inside the square root.',
      generate(rng) {
        const ns = [100, 200, 250, 400, 500, 800, 1000, 1600];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(sePiProp(n), 4);
        return {
          key: 'n=' + n,
          prompt: 'For a binomial proportion p̂ with p = π/4 and n = ' + n + ', what is SE(p̂)? Give your answer to 4 decimal places.',
          options: plainOptions(correct, [
            numCand(sePiEst(n), 4, 'That is SE(π̂) = 4 × SE(p̂). The question asks for SE(p̂).'),
            numCand(Math.sqrt(MC_P_QUARTER * (1 - MC_P_QUARTER)) / n, 4, 'You divided by n outside the square root. SE(p̂) = √(p(1 − p)/n).'),
            numCand(MC_P_QUARTER * (1 - MC_P_QUARTER) / n, 4, 'That is Var(p̂) = p(1 − p)/n, before taking the square root.'),
            numCand(sePiProp(n) * 2, 4, 'That doubles SE(p̂) without reason.')
          ]),
          explanation: 'SE(p̂) = √(p(1 − p)/n) = √((π/4)(1 − π/4)/' + n + ') ≈ ' + correct + '.',
          trap: 'Take the square root of the whole fraction p(1 − p)/n.',
          math: { type: 'mc-se-pi-prop', n, dp: 4 }
        };
      }
    },
    {
      id: 'mc-fs-se-est', level: 'further-stats', topic: 'standard-error', topicLabel: 'SE(π̂)',
      misconception: 'se-formula-confusion', misconceptionLabel: 'SE scaling confusion', lessonId: 'mc2', kind: 'procedural',
      trap: 'SE(π̂) = 4 × SE(p̂) = 4√(p(1 − p)/n) with p = π/4.',
      generate(rng) {
        const ns = [100, 200, 250, 400, 500, 800, 1000, 1600];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(sePiEst(n), 4);
        return {
          key: 'n=' + n,
          prompt: 'With p = π/4 and n = ' + n + ', what is SE(π̂) for π̂ = 4p̂? Give your answer to 4 decimal places.',
          options: plainOptions(correct, [
            numCand(sePiProp(n), 4, 'That is SE(p̂). Multiply by 4 to get SE(π̂).'),
            numCand(sePiEst(n) / 2, 4, 'You divided by 2. Scaling by 4 multiplies the standard error by 4.'),
            numCand(estimatorVarPi(n), 4, 'That is Var(π̂). Take the square root for SE(π̂).'),
            numCand(sePiEst(n) * 2, 4, 'That doubles SE(π̂). The scale factor is 4, not 8.')
          ]),
          explanation: 'SE(π̂) = 4 × SE(p̂) = 4√((π/4)(1 − π/4)/' + n + ') ≈ ' + correct + '.',
          trap: 'π̂ = 4p̂, so SE(π̂) = 4 SE(p̂).',
          math: { type: 'mc-se-pi-est', n, dp: 4 }
        };
      }
    },
    {
      id: 'mc-fs-ci-pi', level: 'further-stats', topic: 'confidence-interval', topicLabel: '95% band for π',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Interval construction slip', lessonId: 'mc3', kind: 'procedural',
      trap: 'A 95% Normal band is π ± 1.96 SE(π̂), using z = 1.96.',
      generate(rng) {
        const ns = [100, 200, 250, 400, 500, 800, 1000, 1600];
        const n = pickOne(rng, ns);
        const c = ciPi(n, 1.96);
        const correct = fmtFixed(c.lo, 3) + ' to ' + fmtFixed(c.hi, 3);
        const z1 = ciPi(n, 1);
        const z99 = ciPi(n, 2.576);
        return {
          key: 'n=' + n,
          prompt: 'Using the Normal approximation with z = 1.96 and n = ' + n + ', give the 95% band π ± 1.96·SE(π̂) to 3 decimal places.',
          options: plainOptions(correct, [
            textCand(fmtFixed(z1.lo, 3) + ' to ' + fmtFixed(z1.hi, 3), 'That uses 1 × SE instead of 1.96 × SE.'),
            textCand(fmtFixed(z99.lo, 3) + ' to ' + fmtFixed(z99.hi, 3), 'That uses z = 2.576 (a 99% band), not 1.96.'),
            textCand(fmtFixed(MC_PI, 3) + ' to ' + fmtFixed(c.hi, 3), 'That is a one-sided upper-half band, not a two-sided 95% interval.'),
            textCand(fmtFixed(c.hi, 3) + ' to ' + fmtFixed(c.lo, 3), 'The interval endpoints are the wrong way round.')
          ]),
          explanation: 'SE(π̂) ≈ ' + fmtFixed(c.se, 4) + ', margin = 1.96 × SE(π̂) ≈ ' + fmtFixed(c.half, 3) + ', so the band is ' + correct + '. The Normal approximation is justified by the Central Limit Theorem for large n.',
          trap: 'Use z = 1.96 and centre the band on π.',
          math: { type: 'mc-ci-pi', n, z: 1.96, dp: 3 }
        };
      }
    },
    {
      id: 'mc-fs-ci-width', level: 'further-stats', topic: 'confidence-interval', topicLabel: '95% interval width',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Interval width slip', lessonId: 'mc3', kind: 'procedural',
      trap: 'The 95% interval for p̂ has total width 2 × 1.96 × SE(p̂), in percentage points.',
      generate(rng) {
        const ns = [100, 200, 250, 400, 500, 800, 1000, 1600];
        const n = pickOne(rng, ns);
        const correct = pctText(ciPropWidthPct(n, 1.96), 2);
        return {
          key: 'n=' + n,
          prompt: 'For p̂ with p = π/4 and n = ' + n + ', what is the total width of the 95% Normal interval 2 × 1.96 × SE(p̂), in percentage points?',
          options: plainOptions(correct, [
            pctCand(ciPropWidthPct(n, 1.96) / 2, 2, 'That is the half-width (1.96 × SE), not the total width.'),
            pctCand(ciPropWidthPct(n, 1), 2, 'That uses z = 1 instead of z = 1.96.'),
            pctCand(ciPropWidthPct(n, 1.96) * 4, 2, 'That is four times too wide; the total width is 2 × 1.96 × SE(p̂).'),
            pctCand(ciPropWidthPct(n, 1.645), 2, 'That uses z = 1.645 (a 90% interval), not 1.96.')
          ]),
          explanation: 'SE(p̂) = √((π/4)(1 − π/4)/' + n + ') ≈ ' + fmtFixed(sePiProp(n), 4) + ', so the total width is 2 × 1.96 × SE(p̂) = ' + correct + '.',
          trap: 'Total width is twice the margin: 2 × 1.96 × SE(p̂).',
          math: { type: 'mc-ci-prop-width-pi', n, z: 1.96, dp: 2 }
        };
      }
    },
    {
      id: 'mc-fs-more-darts', level: 'further-stats', topic: 'error-scaling', topicLabel: 'SE scaling',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'SE scales as 1/√n, so multiplying n by m divides SE by √m.',
      generate(rng) {
        const ms = [4, 9, 16, 25, 100];
        const bases = [50, 100, 200, 400, 800];
        const m = pickOne(rng, ms);
        const nFrom = pickOne(rng, bases);
        const nTo = nFrom * m;
        const f = Math.sqrt(m);
        return {
          key: 'from=' + nFrom + ',to=' + nTo,
          prompt: 'A simulation increases n from ' + nFrom + ' to ' + nTo + '. By what factor does SE(π̂) change?',
          options: plainOptions('It is divided by ' + fmtFixed(f, 0), [
            textCand('It is divided by ' + fmtFixed(m, 0), 'SE(p̂) = √(p(1 − p)/n) has √n, so multiply the sample size by m and divide SE by √m.'),
            textCand('It is divided by ' + fmtFixed(f * f, 0), 'That treats SE as proportional to 1/n rather than 1/√n.'),
            textCand('It stays the same', 'SE depends on n through 1/√n, so it changes.'),
            textCand('It is multiplied by ' + fmtFixed(f, 0), 'More darts reduce SE, so it divides by ' + fmtFixed(f, 0) + '.')
          ]),
          explanation: 'SE(π̂) ∝ 1/√n. Multiplying n by ' + m + ' divides SE by √' + m + ' = ' + fmtFixed(f, 0) + '.',
          trap: 'Use the square root of the sample-size multiplier.',
          math: { type: 'mc-error-factor', nFrom, nTo, dp: 0 }
        };
      }
    },
    {
      id: 'mc-fs-ci-meaning', level: 'further-stats', topic: 'confidence-interval', topicLabel: 'Interpreting 95% intervals',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'CI interpretation slip', lessonId: 'mc3', kind: 'procedural',
      trap: 'A 95% interval describes long-run coverage over repeated samples, not a 95% probability for one interval.',
      generate(rng) {
        const ns = [100, 200, 400, 500, 800, 1000, 1600];
        const n = pickOne(rng, ns);
        const c = ciPi(n, 1.96);
        return {
          key: 'n=' + n,
          prompt: 'A 95% interval for π from ' + n + ' darts is ' + fmtFixed(c.lo, 3) + ' to ' + fmtFixed(c.hi, 3) + '. What does the 95% level mean?',
          options: plainOptions('About 95% of repeated samples of this size produce intervals that contain π.', [
            textCand('There is a 95% chance that π lies between ' + fmtFixed(c.lo, 3) + ' and ' + fmtFixed(c.hi, 3) + '.', 'Once calculated, the interval either contains the fixed constant π or it does not. The 95% is about the procedure.'),
            textCand('95% of the darts landed inside the quarter circle.', 'That is a hit share, not a confidence level.'),
            textCand('π changes on 5% of runs.', 'π is a fixed constant and never changes between runs.'),
            textCand('The estimate has a 95% chance of being exactly π.', 'No finite sample gives a 95% chance of exact equality with π.')
          ]),
          explanation: 'The 95% level is the long-run coverage of the method: about 95% of intervals from repeated samples of size ' + n + ' contain π.',
          trap: 'The 95% describes the procedure, not the probability for one fixed interval.',
          math: null
        };
      }
    },
    {
      id: 'mc-fs-bias-variance', level: 'further-stats', topic: 'bias-variance', topicLabel: 'Bias vs variance',
      misconception: 'mc-bias-coverage', misconceptionLabel: 'Bias from poor coverage', lessonId: 'mc4', kind: 'procedural',
      trap: 'Bias is a systematic offset that does not vanish as n grows. Poor coverage changes E(π̂) away from π.',
      generate(rng) {
        const idx = pickIndex(rng, FS_DESIGNS.length);
        return {
          key: 'design=' + idx,
          prompt: 'A simulation throws darts only into this region: ' + FS_DESIGNS[idx] + '. As n → ∞, which problem occurs?',
          options: plainOptions('Bias: the restricted region changes E(π̂), so E(π̂) ≠ π even as n → ∞.', [
            textCand('Variance only: E(π̂) = π but Var(π̂) stays large.', 'Restricted coverage changes the expected hit share, so bias is present; variance still tends to 0.'),
            textCand('No problem: π̂ is unbiased and consistent for π.', 'Fair coverage of the whole square is required for E(π̂) = π.'),
            textCand('The 95% interval becomes invalid only because n is too small.', 'The failure is bias from sampling design, not small n.')
          ]),
          explanation: 'Poor coverage changes the probability of a hit, so the estimator is biased. Increasing n reduces variance but leaves the systematic bias in place.',
          trap: 'Consistency requires unbiasedness plus variance tending to 0. Poor coverage breaks unbiasedness.',
          math: null
        };
      }
    }
  ];
}
