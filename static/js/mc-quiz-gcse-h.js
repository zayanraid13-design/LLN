/* LLN mc-quiz-gcse-h.js - GCSE Higher Monte Carlo diagnostic templates (9 templates). Node-safe, LF. */

import { pickIndex, pickOne } from './quiz-engine.js';
import { opt, plainOptions, numCand, textCand, fmtFixed } from './mc-quiz-helpers.js';
import { MC_P_QUARTER } from './montecarlo-lesson-math.js';

const GH_REGIONS = [
  'only the bottom-left corner patch of the square',
  'only a narrow strip along one side of the square',
  'only the top-right triangle of the square',
  'only the left half of the square',
  'only the middle band of the square',
  'only points close to the origin',
  'only the top edge of the square',
  'only a small circle around one corner'
];

export function gcseHBank() {
  return [
    {
      id: 'mc-gh-dart-estimate', level: 'gcse-h', topic: 'relative-frequency', topicLabel: 'Relative frequency estimate',
      misconception: 'mc-quarter-circle-factor', misconceptionLabel: 'Multiply the hit share by 4', lessonId: 'mc1', kind: 'procedural',
      trap: 'Relative frequency estimates π/4. Multiply the relative frequency by 4 to estimate π.',
      generate(rng) {
        const ns = [100, 125, 160, 200, 250, 320, 400, 500, 800, 1000];
        const n = pickOne(rng, ns);
        const lo = Math.floor(n * 0.73), hi = Math.ceil(n * 0.85);
        const inside = lo + Math.floor(rng() * Math.max(1, hi - lo + 1));
        const correct = fmtFixed((4 * inside) / n, 2);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A simulation throws ' + n + ' fair darts at the quarter-circle target. ' + inside + ' land inside, so the relative frequency is ' + fmtFixed(inside / n, 4) + '. What is the estimate of π?',
          options: plainOptions(correct, [
            numCand(inside / n, 2, 'That is the relative frequency. Multiply by 4 for π.'),
            numCand((inside / n) * 4 + 0.1, 2, 'You added 0.1 to 4 × relative frequency.'),
            numCand((4 * (inside + 4)) / n, 2, 'You added four extra hits before multiplying.'),
            numCand((4 * inside) / (n + 10), 2, 'You changed the number of trials.')
          ]),
          explanation: 'Relative frequency f = ' + inside + ' ÷ ' + n + '. Since f estimates π/4, π̂ = 4f = ' + correct + '.',
          trap: 'Multiply the relative frequency by 4, not by 2 or 1/4.',
          math: { type: 'mc-pi-estimate', inside, total: n, dp: 2 }
        };
      }
    },
    {
      id: 'mc-gh-conditional-inside', level: 'gcse-h', topic: 'conditional-probability', topicLabel: 'Conditional probability',
      misconception: 'mc-area-ratio-flip', misconceptionLabel: 'Conditional area ratio', lessonId: 'mc1', kind: 'procedural',
      trap: 'Conditional probability is favourable area ÷ conditioning area. By symmetry the diagonal splits both the square and the quarter circle in half.',
      generate(rng) {
        const sides = ['below the diagonal (y < x)', 'above the diagonal (y > x)', 'where x is larger than y', 'where y is larger than x', 'in the half of the square with y < x', 'in the half of the square with y > x', 'on the x > y side of the diagonal', 'on the y > x side of the diagonal'];
        const side = pickIndex(rng, sides.length);
        const kind = pickIndex(rng, 2);
        if (kind === 0) {
          return {
            key: 'k=0,side=' + side,
            prompt: 'A point is chosen uniformly from the unit square and is known to lie ' + sides[side] + '. What is the probability that it lies inside the quarter circle x² + y² ≤ 1?',
            options: [
              opt('π/4', true),
              textCand('1/2', 'That is the area share of the diagonal half of the square, not the conditional probability inside the circle.'),
              textCand('π/2', 'That is double the correct conditional probability.'),
              textCand('2/π', 'That is the reciprocal of π/2. Use area of circle part ÷ area of triangle.')
            ],
            explanation: 'The diagonal halves both the square (area 1/2) and the quarter circle (area π/8), so P(hit | diagonal side) = (π/8) ÷ (1/2) = π/4.',
            trap: 'Divide the favourable area inside the conditioning region by the area of the conditioning region.',
            math: { type: 'mc-symbol', kind: 'pi/4' }
          };
        }
        return {
          key: 'k=1,side=' + side,
          prompt: 'A point is chosen uniformly from the unit square and is known to lie inside the quarter circle x² + y² ≤ 1. What is the probability that it lies ' + sides[side] + '?',
          options: [
            opt('1/2', true),
            textCand('π/4', 'That is the unconditional hit probability, or P(hit | diagonal side). Inside the circle the diagonal halves the region.'),
            textCand('π/2', 'That is greater than 1/2 and ignores the symmetry of the quarter circle.'),
            textCand('1/4', 'The diagonal splits the quarter circle into two equal halves, so the probability is 1/2.')
          ],
          explanation: 'Swapping x and y maps the quarter circle to itself and swaps the two sides of the diagonal, so each side has conditional probability 1/2.',
          trap: 'Use symmetry: the quarter circle is split equally by the diagonal.',
          math: { type: 'mc-symbol', kind: 'half' }
        };
      }
    },
    {
      id: 'mc-gh-area-ratio', level: 'gcse-h', topic: 'area-ratio', topicLabel: 'Geometric probability',
      misconception: 'mc-area-ratio-flip', misconceptionLabel: 'Area ratio flipped', lessonId: 'mc1', kind: 'procedural',
      trap: 'Scale does not change the area ratio: circle area ÷ square area = π/4.',
      generate(rng) {
        const sides = [2, 4, 6, 8, 10, 12, 20, 40];
        const s = pickOne(rng, sides);
        const shape = pickIndex(rng, 2);
        const prompt = shape === 0
          ? 'A square has side length ' + s + ' and contains a quarter circle of radius ' + s + '. A point is chosen uniformly in the square. What is the probability that it lies inside the quarter circle?'
          : 'A square has side length ' + s + ' and an inscribed circle of radius ' + (s / 2) + '. A point is chosen uniformly in the square. What is the probability that it lies inside the circle?';
        return {
          key: 's=' + s + ',shape=' + shape,
          prompt,
          options: [
            opt('π/4', true),
            textCand('4/π', 'That is the reciprocal of π/4, with areas the wrong way up.'),
            textCand('1/2', 'That is half the square, which would be a triangle or diagonal split.'),
            textCand('π/2', 'That is double the correct area ratio of π/4.')
          ],
          explanation: shape === 0
            ? 'Quarter-circle area = π' + s * s + '/4 and square area = ' + s * s + ', so the ratio is (π/4) ÷ 1 = π/4.'
            : 'Circle area = π(' + (s / 2) + ')² = π' + s * s + '/4 and square area = ' + s * s + ', so the ratio is π/4.',
          trap: 'The side length cancels out: area ratio = π/4 for any size.',
          math: { type: 'mc-symbol', kind: 'pi/4' }
        };
      }
    },
    {
      id: 'mc-gh-more-darts', level: 'gcse-h', topic: 'error-scaling', topicLabel: 'Relative-frequency error',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'Typical error is proportional to 1/√n, so multiply the darts by m to shrink typical error by √m.',
      generate(rng) {
        const ms = [4, 9, 16, 25, 36, 49, 64, 100];
        const bases = [40, 50, 80, 100, 200, 250, 400];
        const m = pickOne(rng, ms);
        const nFrom = pickOne(rng, bases);
        const nTo = nFrom * m;
        const f = Math.sqrt(m);
        return {
          key: 'from=' + nFrom + ',to=' + nTo,
          prompt: 'A relative-frequency simulation uses ' + nFrom + ' trials, then ' + nTo + ' trials. By what factor does the typical error shrink?',
          options: plainOptions('About ' + fmtFixed(f, 0) + ' times smaller', [
            textCand('About ' + fmtFixed(m, 0) + ' times smaller', 'That treats error as inversely proportional to n. It is proportional to 1/√n.'),
            textCand('About ' + fmtFixed(Math.sqrt(m / 2), 1) + ' times smaller', 'Use √' + m + ' = ' + fmtFixed(f, 0) + ', not √(' + m + '/2).'),
            textCand('It does not shrink', 'More trials do reduce the typical error.'),
            textCand('About ' + fmtFixed(f * 2, 0) + ' times smaller', '√' + m + ' = ' + fmtFixed(f, 0) + ', not twice that.')
          ]),
          explanation: 'Typical error ∝ 1/√n. Moving from ' + nFrom + ' to ' + nTo + ' multiplies n by ' + m + ', so error is divided by √' + m + ' = ' + fmtFixed(f, 0) + '.',
          trap: 'Take the square root of the multiplier of n.',
          math: { type: 'mc-error-factor', nFrom, nTo, dp: 0 }
        };
      }
    },
    {
      id: 'mc-gh-sample-size', level: 'gcse-h', topic: 'sample-size', topicLabel: 'Planning sample size',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'To reduce the typical error by a factor k, multiply n by k².',
      generate(rng) {
        const bases = [50, 80, 100, 120, 150, 200, 250, 300, 400];
        const factors = [2, 3, 4, 5, 10];
        const base = pickOne(rng, bases);
        const factor = pickOne(rng, factors);
        const needed = base * factor * factor;
        return {
          key: 'base=' + base + ',f=' + factor,
          prompt: 'A simulation uses ' + base + ' trials. How many trials are needed to reduce the typical error by a factor of ' + factor + '?',
          options: plainOptions(fmtFixed(needed, 0) + ' trials', [
            numCand(base * factor, 0, 'That multiplies n by ' + factor + '. The error scales with 1/√n, so multiply by ' + factor + '².'),
            numCand(base * factor * 2, 0, 'That uses 2 × ' + base + ' × ' + factor + ', not ' + base + ' × ' + factor + '².'),
            numCand(base * factor * factor * 2, 0, 'That doubles the required sample: ' + base + ' × ' + factor + '² = ' + needed + '.'),
            numCand(base + factor * factor, 0, 'Multiply the starting sample by ' + factor + '², do not add it.')
          ]),
          explanation: 'Typical error ∝ 1/√n, so a factor ' + factor + ' reduction needs ' + factor + '² = ' + (factor * factor) + ' times the trials: ' + base + ' × ' + (factor * factor) + ' = ' + fmtFixed(needed, 0) + '.',
          trap: 'Square the error-reduction factor to plan the sample size.',
          math: { type: 'mc-samples-needed', factor, base }
        };
      }
    },
    {
      id: 'mc-gh-which-run', level: 'gcse-h', topic: 'trust', topicLabel: 'Judging runs',
      misconception: 'mc-single-run-trust', misconceptionLabel: 'Trusting one run', lessonId: 'mc3', kind: 'procedural',
      trap: 'Larger samples have narrower spread. Judge trust from sample size and repeated runs, not from one estimate.',
      generate(rng) {
        const smallNs = [20, 25, 40, 50, 60, 80];
        const largeNs = [400, 500, 800, 1000];
        const smallEsts = ['3.2', '3.24', '3.28', '3.3'];
        const largeEsts = ['3.1', '3.12', '3.14', '3.16'];
        const nA = pickOne(rng, smallNs);
        const nB = pickOne(rng, largeNs);
        const eA = pickOne(rng, smallEsts);
        const eB = pickOne(rng, largeEsts);
        return {
          key: 'a=' + nA + '-' + eA + ',b=' + nB + '-' + eB,
          prompt: 'Run A uses ' + nA + ' trials and gives ' + eA + '. Run B uses ' + nB + ' trials and gives ' + eB + '. Which judgement is best?',
          options: plainOptions('Run B is more trustworthy because the larger sample has less spread', [
            textCand('Run A is more trustworthy because ' + nA + ' trials is quicker', 'Speed is not accuracy. Larger samples spread less.'),
            textCand('Both runs are equally reliable because both use fair darts', 'Fairness does not remove the difference in sample size and spread.'),
            textCand('Neither run is useful because one estimate is above π', 'Estimates can sit above or below π by chance; sample size decides trust.')
          ]),
          explanation: 'Run B has ' + nB + ' trials compared with ' + nA + ', so its spread is much smaller. Trust Run B more.',
          trap: 'A larger sample has a narrower spread, so it is more trustworthy.',
          math: null
        };
      }
    },
    {
      id: 'mc-gh-small-n-bias', level: 'gcse-h', topic: 'small-sample', topicLabel: 'Bias or variation',
      misconception: 'mc-small-n-bias', misconceptionLabel: 'Small samples wobble', lessonId: 'mc4', kind: 'procedural',
      trap: 'A tiny fair sample is unbiased but variable. That is chance, not systematic bias.',
      generate(rng) {
        const ns = [5, 6, 8, 10, 12];
        const n = pickOne(rng, ns);
        const inside = Math.min(n, Math.max(Math.ceil(n * 0.6), Math.round(n * (0.72 + rng() * 0.28))));
        const est = fmtFixed((4 * inside) / n, 2);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair simulation uses ' + n + ' darts. ' + inside + ' land inside, giving ' + est + '. Is this evidence that the method is biased?',
          options: plainOptions('No: a small fair sample can miss by chance; larger n reduces the typical error.', [
            textCand('Yes: any estimate away from π shows bias.', 'A single small sample wobbles by chance even when the method is unbiased.'),
            textCand('Yes: the estimate must equal π with a fair dartboard.', 'Estimates are random; only the long-run average must equal π.'),
            textCand('No, but it proves that π = ' + est + '.', 'It is not evidence of bias, but it certainly does not prove a value for π.')
          ]),
          explanation: 'With ' + n + ' darts the random spread is large, so ' + est + ' is ordinary chance variation. More darts reduce the typical error.',
          trap: 'Separate chance variation in a small sample from systematic bias.',
          math: null
        };
      }
    },
    {
      id: 'mc-gh-coverage-bias', level: 'gcse-h', topic: 'bias-limits', topicLabel: 'Bias from coverage',
      misconception: 'mc-bias-coverage', misconceptionLabel: 'Poor coverage bias', lessonId: 'mc4', kind: 'procedural',
      trap: 'A biased sampling region changes the conditional distribution of hits; extra trials only make the bias precise.',
      generate(rng) {
        const idx = pickIndex(rng, GH_REGIONS.length);
        return {
          key: 'region=' + idx,
          prompt: 'A simulation throws darts only into this region: ' + GH_REGIONS[idx] + '. It runs 1,000,000 darts. What is the effect on the estimate of π?',
          options: plainOptions('It is biased because the sampling region no longer covers the square fairly.', [
            textCand('It becomes unbiased because the sample is huge.', 'Sample size cannot remove bias from a restricted sampling region.'),
            textCand('It only increases the variance and leaves the bias at zero.', 'Restricted coverage changes the expected hit share, so bias is not zero.'),
            textCand('It makes the estimate exactly π/4.', 'The estimate aims at 4 × the restricted hit share, which is not generally π/4.')
          ]),
          explanation: 'Fair coverage is an assumption for geometric probability. Restricting the region changes the hit probability, so the estimate is biased.',
          trap: 'Large n makes a biased design precise, not correct.',
          math: null
        };
      }
    },
    {
      id: 'mc-gh-expected-hits', level: 'gcse-h', topic: 'expected-frequency', topicLabel: 'Expected hits',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'mc1', kind: 'procedural',
      trap: 'Expected hits = n × π/4. It is an average frequency, not a guaranteed count.',
      generate(rng) {
        const ns = [40, 60, 80, 100, 120, 160, 200, 240, 300, 400, 500, 800];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(n * MC_P_QUARTER, 1);
        return {
          key: 'n=' + n,
          prompt: 'A simulation throws ' + n + ' darts. Each dart lands inside the quarter circle with probability π/4. What is the expected number of hits? Give your answer to 1 decimal place.',
          options: plainOptions(correct, [
            numCand(n * 0.5, 1, 'That uses probability 0.5; π/4 is about 0.785.'),
            numCand(n * 0.25, 1, 'That uses probability 0.25; π/4 is about 0.785.'),
            numCand(n * MC_P_QUARTER + 12, 1, 'You added 12 to n × π/4.'),
            numCand(n * (MC_P_QUARTER + 0.1), 1, 'You added 0.1 to the probability before multiplying.')
          ]),
          explanation: 'Expected hits = n × p = ' + n + ' × π/4 ≈ ' + correct + '. A single run can give a different actual count.',
          trap: 'Expected frequency is an average, not a fixed count.',
          math: { type: 'mc-expected-hits-pi', n, dp: 1 }
        };
      }
    }
  ];
}
