/* LLN mc-quiz-gcse-f.js - GCSE Foundation Monte Carlo diagnostic templates (9 templates). Node-safe, LF. */

import { pickIndex, pickOne } from './quiz-engine.js';
import { opt, plainOptions, numCand, pctCand, textCand, fmtFixed, pctText } from './mc-quiz-helpers.js';
import { MC_P_QUARTER } from './montecarlo-lesson-math.js';

const GF_REGIONS = [
  'only the bottom-left corner of the square',
  'only a narrow strip along one side',
  'only the top-right triangle of the square',
  'only the left half of the square',
  'only the middle band of the square',
  'only a small patch near one corner',
  'only the top edge of the square',
  'only the bottom half of the square'
];

export function gcseFBank() {
  return [
    {
      id: 'mc-gf-dart-estimate', level: 'gcse-f', topic: 'experimental-probability', topicLabel: 'Experimental probability',
      misconception: 'mc-quarter-circle-factor', misconceptionLabel: 'Multiply the hit share by 4', lessonId: 'mc1', kind: 'procedural',
      trap: 'Experimental probability = hits ÷ trials. Estimate π by multiplying that probability by 4.',
      generate(rng) {
        const ns = [40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500];
        const n = pickOne(rng, ns);
        const lo = Math.floor(n * 0.72), hi = Math.ceil(n * 0.85);
        const inside = lo + Math.floor(rng() * Math.max(1, hi - lo + 1));
        const correct = fmtFixed((4 * inside) / n, 2);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair simulation throws ' + n + ' darts at a quarter-circle target and ' + inside + ' land inside. Use π ≈ 4 × experimental probability. What is the estimate of π?',
          options: plainOptions(correct, [
            numCand(inside / n, 2, 'That is the experimental probability. Multiply by 4 to estimate π.'),
            numCand((4 * (inside + 3)) / n, 2, 'You added three extra hits before multiplying.'),
            numCand((4 * inside) / (n + 5), 2, 'You changed the number of trials. Use all ' + n + ' darts.'),
            numCand((4 * (inside - 3)) / n, 2, 'You removed three hits before multiplying.')
          ]),
          explanation: 'Experimental probability = ' + inside + ' ÷ ' + n + '. Multiplying by 4 gives π̂ = 4 × ' + inside + ' ÷ ' + n + ' = ' + correct + '.',
          trap: 'Divide hits by all trials first, then multiply by 4.',
          math: { type: 'mc-pi-estimate', inside, total: n, dp: 2 }
        };
      }
    },
    {
      id: 'mc-gf-expected-hits', level: 'gcse-f', topic: 'expected-frequency', topicLabel: 'Expected frequency',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'mc1', kind: 'procedural',
      trap: 'Expected hits = n × π/4. It is an average frequency, not a guarantee.',
      generate(rng) {
        const ns = [20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 400, 600];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(n * MC_P_QUARTER, 1);
        return {
          key: 'n=' + n,
          prompt: 'A simulation throws ' + n + ' fair darts. Each dart has probability π/4 of landing inside the quarter circle. How many hits do you expect? Give your answer to 1 decimal place.',
          options: plainOptions(correct, [
            numCand(n * 0.5, 1, 'That uses probability 0.5. π/4 is about 0.785.'),
            numCand(n * 0.25, 1, 'That uses probability 0.25, one quarter of the square.'),
            numCand(n * MC_P_QUARTER + 8, 1, 'You added 8 extra hits to n × π/4.'),
            numCand(n * 0.785 - 20, 1, 'You subtracted 20 from the expected count.')
          ]),
          explanation: 'Expected hits = n × p = ' + n + ' × π/4 ≈ ' + correct + '.',
          trap: 'Expected frequency = probability × number of trials. It is not a promise.',
          math: { type: 'mc-expected-hits-pi', n, dp: 1 }
        };
      }
    },
    {
      id: 'mc-gf-more-darts', level: 'gcse-f', topic: 'error-scaling', topicLabel: 'Typical error scaling',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'Typical error scales with 1/√n. Multiplying darts by m shrinks typical error by √m.',
      generate(rng) {
        const ms = [4, 9, 16, 25, 36, 49, 64, 81, 100];
        const bases = [10, 20, 25, 40, 50, 100, 200];
        const m = pickOne(rng, ms);
        const nFrom = pickOne(rng, bases);
        const nTo = nFrom * m;
        const f = Math.sqrt(m);
        const correct = 'About ' + fmtFixed(f, 0) + ' times smaller';
        return {
          key: 'from=' + nFrom + ',to=' + nTo,
          prompt: 'A simulation raises the number of darts from ' + nFrom + ' to ' + nTo + '. What happens to the typical error?',
          options: plainOptions(correct, [
            textCand('About ' + fmtFixed(m, 0) + ' times smaller', 'That uses the multiplier directly. The typical error scales with 1/√n.'),
            textCand('About ' + fmtFixed(f + 1, 0) + ' times smaller', 'Check the square root: √' + m + ' = ' + fmtFixed(f, 0) + '.'),
            textCand('It stays exactly the same', 'More darts reduce the typical error by √' + m + ' = ' + fmtFixed(f, 0) + '.'),
            textCand('About ' + fmtFixed(f + 2, 0) + ' times smaller', 'Check the square root: √' + m + ' = ' + fmtFixed(f, 0) + '.')
          ]),
          explanation: 'The typical error scales like 1/√n. Here n is multiplied by ' + m + ', so the error is divided by √' + m + ' = ' + fmtFixed(f, 0) + '.',
          trap: 'Take the square root of the sample-size multiplier.',
          math: { type: 'mc-error-factor', nFrom, nTo, dp: 0 }
        };
      }
    },
    {
      id: 'mc-gf-relative-frequency', level: 'gcse-f', topic: 'relative-frequency', topicLabel: 'Relative frequency',
      misconception: 'mc-area-ratio-flip', misconceptionLabel: 'Area ratio flipped', lessonId: 'mc1', kind: 'procedural',
      trap: 'Relative frequency = hits ÷ trials. It estimates the probability of landing inside, π/4.',
      generate(rng) {
        const ns = [20, 25, 40, 50, 80, 100, 200, 250, 400, 500];
        const n = pickOne(rng, ns);
        const lo = Math.floor(n * 0.68), hi = Math.ceil(n * 0.86);
        const inside = lo + Math.floor(rng() * Math.max(1, hi - lo + 1));
        const correct = pctText((inside / n) * 100, 1);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair dartboard simulation throws ' + n + ' darts. ' + inside + ' land inside the quarter circle. What is the relative frequency of landing inside, as a percentage?',
          options: plainOptions(correct, [
            pctCand(((n - inside) / n) * 100, 1, 'You used the darts outside the quarter circle.'),
            pctCand(((inside + 1) / n) * 100, 1, 'You added one extra hit.'),
            pctCand((inside / (n + 10)) * 100, 1, 'The denominator must be all ' + n + ' trials.'),
            pctCand((inside / n) * 100 + 4, 1, 'You added four percentage points.')
          ]),
          explanation: 'Relative frequency = hits ÷ trials = ' + inside + ' ÷ ' + n + ' = ' + fmtFixed(inside / n, 4) + ' = ' + correct + '.',
          trap: 'Divide hits by all trials, not by the other outcome.',
          math: { type: 'freq-percent', k: inside, n, dp: 1 }
        };
      }
    },
    {
      id: 'mc-gf-small-n', level: 'gcse-f', topic: 'small-sample', topicLabel: 'Small sample',
      misconception: 'mc-small-n-bias', misconceptionLabel: 'Small samples wobble', lessonId: 'mc2', kind: 'procedural',
      trap: 'A small fair sample is unbiased on average but wobbles a lot. More darts reduce the typical error.',
      generate(rng) {
        const ns = [5, 6, 8, 10, 12, 15, 20];
        const n = pickOne(rng, ns);
        const inside = Math.min(n, Math.max(Math.ceil(n * 0.6), Math.round(n * (0.75 + rng() * 0.25))));
        const est = fmtFixed((4 * inside) / n, 2);
        const correct = 'This is chance variation; more darts usually give a closer estimate.';
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair simulation uses ' + n + ' darts. ' + inside + ' land inside, so the estimate is ' + est + '. Which statement is best?',
          options: plainOptions(correct, [
            textCand('This proves that π = ' + est + '.', 'A tiny sample cannot prove the value of π.'),
            textCand('The simulation must be biased.', 'A tiny fair sample wobbles by chance; it is not evidence of bias.'),
            textCand('The next dart must miss the quarter circle.', 'Each fair dart still has probability π/4 of landing inside.')
          ]),
          explanation: 'With only ' + n + ' darts, the estimate ' + est + ' can differ a lot from π. The method is unbiased; the sample is simply small.',
          trap: 'Do not confuse random wobble from a small sample with bias.',
          math: null
        };
      }
    },
    {
      id: 'mc-gf-one-lucky-run', level: 'gcse-f', topic: 'trust', topicLabel: 'Trusting one run',
      misconception: 'mc-single-run-trust', misconceptionLabel: 'Trusting one run', lessonId: 'mc3', kind: 'procedural',
      trap: 'One short run can be lucky. Check repeated runs and their spread.',
      generate(rng) {
        const ns = [10, 15, 20, 25, 30, 35];
        const ests = ['3.1', '3.12', '3.16', '3.2', '3.24'];
        const n = pickOne(rng, ns);
        const est = pickOne(rng, ests);
        const correct = 'Repeat the run with different seeds and more darts to see the spread.';
        return {
          key: 'n=' + n + ',est=' + est,
          prompt: 'A student runs ' + n + ' darts once and gets ' + est + '. They say the estimate is reliable because it is near π. What is the best advice?',
          options: plainOptions(correct, [
            textCand('One run is enough because it is close to π.', 'A short run can land near π by luck. Repeated larger runs show reliability.'),
            textCand('Change the value of π to ' + est + '.', 'π is a constant; an estimate near π does not change it.'),
            textCand('Use the same seed again to check the spread.', 'The same seed repeats the same sample. Use different seeds to see the spread.')
          ]),
          explanation: 'At ' + n + ' darts the spread can still be wide. Repeat with different seeds and larger n to judge the method.',
          trap: 'A lucky short run does not prove reliability.',
          math: null
        };
      }
    },
    {
      id: 'mc-gf-sample-size', level: 'gcse-f', topic: 'sample-size', topicLabel: 'Planning sample size',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'To make the typical error k times smaller, multiply the number of darts by k².',
      generate(rng) {
        const bases = [10, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250];
        const factors = [2, 3, 4, 5, 10];
        const base = pickOne(rng, bases);
        const factor = pickOne(rng, factors);
        const needed = base * factor * factor;
        const correct = fmtFixed(needed, 0) + ' darts';
        return {
          key: 'base=' + base + ',f=' + factor,
          prompt: 'A simulation starts with ' + base + ' darts. How many darts are needed to make the typical error about ' + factor + ' times smaller?',
          options: plainOptions(correct, [
            numCand(base * factor, 0, 'That multiplies the darts by ' + factor + '. The typical error scales with √n, so multiply by ' + factor + '².'),
            numCand(base * factor * factor * 2, 0, 'That uses twice the required darts: ' + base + ' × ' + factor + '² = ' + needed + '.'),
            numCand(base * factor + base, 0, 'Add the starting darts to ' + base + ' × ' + factor + ', not to the square-root rule.'),
            numCand(base * factor * factor + base, 0, 'The rule is ' + base + ' × ' + factor + '² = ' + needed + ' darts.')
          ]),
          explanation: 'Typical error scales with 1/√n, so ' + factor + ' times smaller error needs ' + factor + '² = ' + (factor * factor) + ' times the darts: ' + base + ' × ' + (factor * factor) + ' = ' + fmtFixed(needed, 0) + ' darts.',
          trap: 'Multiply by the square of the error-reduction factor.',
          math: { type: 'mc-samples-needed', factor, base }
        };
      }
    },
    {
      id: 'mc-gf-coverage', level: 'gcse-f', topic: 'bias-limits', topicLabel: 'Poor coverage',
      misconception: 'mc-bias-coverage', misconceptionLabel: 'Poor coverage bias', lessonId: 'mc4', kind: 'procedural',
      trap: 'If some parts of the square are never sampled, the expected hit count is wrong and more darts do not fix it.',
      generate(rng) {
        const idx = pickIndex(rng, GF_REGIONS.length);
        const correct = 'It is biased: some parts of the square are never sampled.';
        return {
          key: 'region=' + idx,
          prompt: 'A dartboard simulation only throws darts into this region: ' + GF_REGIONS[idx] + '. It still runs 500,000 darts. What happens?',
          options: plainOptions(correct, [
            textCand('It is fine because 500,000 darts is a large sample.', 'Large samples reduce random wobble, but they cannot sample missing regions.'),
            textCand('It becomes unbiased once the seed changes.', 'Changing the seed does not expand the region where darts can land.'),
            textCand('It estimates π/4 instead of π.', 'The estimate of π is 4 × hit share; a restricted region distorts that share.')
          ]),
          explanation: 'Fair coverage of the whole square is needed. If darts only land in one region, the hit share is systematically wrong, so the estimate is biased.',
          trap: 'Check the sampling region before trusting a large number of darts.',
          math: null
        };
      }
    },
    {
      id: 'mc-gf-expected-vs-guaranteed', level: 'gcse-f', topic: 'expected-frequency', topicLabel: 'Expected is not guaranteed',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'mc1', kind: 'procedural',
      trap: 'The expected count is an average over many runs. Any single run can be higher or lower.',
      generate(rng) {
        const ns = [40, 60, 80, 100, 120, 160, 200, 240, 300, 400];
        const n = pickOne(rng, ns);
        const expected = fmtFixed(n * MC_P_QUARTER, 0);
        const correct = 'About ' + expected + ' hits is typical; the actual count can be higher or lower.';
        return {
          key: 'n=' + n,
          prompt: 'A fair simulation throws ' + n + ' darts at the quarter-circle target. The expected number of hits is about ' + expected + '. Which statement is correct?',
          options: plainOptions(correct, [
            textCand('Every run must give exactly ' + expected + ' hits.', 'The expected count is an average, not a fixed count.'),
            textCand('The next run is guaranteed to give ' + expected + ' hits.', 'No single run is guaranteed to match the expected count.'),
            textCand('The actual count can never be lower than ' + expected + '.', 'An actual count can be above or below the expected average.')
          ]),
          explanation: 'Expected hits = ' + n + ' × π/4 ≈ ' + expected + ' is an average over many runs. A single run can give a little more or less.',
          trap: 'Expected ≠ guaranteed. It is the long-run average count.',
          math: { type: 'mc-expected-hits-pi', n, dp: 0 }
        };
      }
    }
  ];
}
