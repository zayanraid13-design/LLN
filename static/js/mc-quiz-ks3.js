/* LLN mc-quiz-ks3.js - KS3 Monte Carlo diagnostic templates (9 templates). Node-safe, LF. */

import { pickIndex, pickOne } from './quiz-engine.js';
import { opt, plainOptions, numCand, pctCand, fracCand, textCand, fmtFixed, pctText, fracText } from './mc-quiz-helpers.js';
import { MC_PI, MC_P_QUARTER } from './montecarlo-lesson-math.js';

const COVER_REGIONS = [
  'only the bottom-left corner of the square',
  'only a thin strip along the bottom edge',
  'only the top-right triangle of the square',
  'only the middle band of the square',
  'only the left half of the square',
  'only points close to the centre of the square',
  'only the top edge of the square',
  'only a small circle around one corner'
];

export function ks3Bank() {
  return [
    {
      id: 'mc-ks3-dart-estimate', level: 'ks3', topic: 'dartboard-estimate', topicLabel: 'Dartboard estimate',
      misconception: 'mc-quarter-circle-factor', misconceptionLabel: 'Multiply the hit share by 4', lessonId: 'mc1', kind: 'procedural',
      trap: 'The quarter circle is π/4 of the square, so multiply the hit share by 4 to estimate π.',
      generate(rng) {
        const ns = [20, 25, 40, 50, 80, 100, 125, 200, 250, 400];
        const n = pickOne(rng, ns);
        const lo = Math.floor(n * 0.7), hi = Math.ceil(n * 0.86);
        const inside = lo + Math.floor(rng() * Math.max(1, hi - lo + 1));
        const correct = fmtFixed((4 * inside) / n, 2);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A dartboard simulation throws ' + n + ' darts. ' + inside + ' land inside the quarter circle. Using 4 × inside ÷ total, what is the estimate of π?',
          options: plainOptions(correct, [
            numCand(inside / n, 2, 'That is the hit share. Multiply by 4 to estimate π.'),
            numCand((4 * (inside + 2)) / n, 2, 'You added two extra hits before multiplying.'),
            numCand((4 * inside) / (n + 2), 2, 'You changed the total number of darts.'),
            numCand((4 * n) / Math.max(1, inside), 2, 'The fraction is upside down. Use 4 × inside ÷ total.'),
            numCand((4 * (inside - 2)) / n, 2, 'You removed two hits before multiplying.')
          ]),
          explanation: 'Estimate of π = 4 × inside ÷ total = 4 × ' + inside + ' ÷ ' + n + ' = ' + correct + '.',
          trap: 'Divide by the total number of darts, then multiply the hit share by 4.',
          math: { type: 'mc-pi-estimate', inside, total: n, dp: 2 }
        };
      }
    },
    {
      id: 'mc-ks3-area-share', level: 'ks3', topic: 'area-ratio', topicLabel: 'Area ratio',
      misconception: 'mc-area-ratio-flip', misconceptionLabel: 'Area ratio flipped', lessonId: 'mc1', kind: 'procedural',
      trap: 'Circle area ÷ square area = (π/4) ÷ 1 = π/4, not 4/π.',
      generate(rng) {
        const variants = [
          'A dart lands at random in a unit square. A quarter circle of radius 1 is drawn inside it. What fraction of the square is inside the quarter circle?',
          'A fair dartboard is a unit square with a quarter-circle target of radius 1. What is the probability that one dart lands inside the target?',
          'A point is chosen uniformly from the unit square [0, 1] × [0, 1]. What is the probability that x² + y² ≤ 1?',
          'The target is a quarter circle of radius 1 drawn inside a 1 by 1 square. Which value gives the share of the square covered by the target?',
          'A fair dart lands somewhere in a 1 by 1 square. The winning region is the quarter circle of radius 1 about one corner. What is the probability of winning?',
          'In a geometry simulation, points are uniform in the unit square. What proportion of the square lies inside the quarter circle x² + y² ≤ 1?',
          'A spinner chooses a point uniformly in a unit square. What is the theoretical probability that the point is inside the quarter circle of radius 1?',
          'The hit region is one quarter of a circle of radius 1 drawn inside a unit square. What is the ratio area(hit region) ÷ area(square)?'
        ];
        const idx = pickIndex(rng, variants.length);
        return {
          key: 'v=' + idx,
          prompt: variants[idx],
          options: [
            opt('π/4', true),
            textCand('4/π', 'That is the square divided by the circle. The circle divided by the square is π/4.'),
            textCand('1/2', 'Half the square would be a triangle, not a quarter circle.'),
            textCand('π/2', 'That is double the correct area ratio.')
          ],
          explanation: 'Area of quarter circle = π/4 and area of unit square = 1, so the share is (π/4) ÷ 1 = π/4 ≈ 0.785.',
          trap: 'Keep the ratio the right way up: favourable area ÷ total area = π/4.',
          math: { type: 'mc-symbol', kind: 'pi/4' }
        };
      }
    },
    {
      id: 'mc-ks3-inside-share', level: 'ks3', topic: 'experimental-probability', topicLabel: 'Experimental probability',
      misconception: 'mc-quarter-circle-factor', misconceptionLabel: 'Hit share vs π estimate', lessonId: 'mc1', kind: 'procedural',
      trap: 'Experimental probability of landing inside is just inside ÷ total, as a fraction or decimal.',
      generate(rng) {
        const ns = [20, 25, 40, 50, 100, 200];
        const n = pickOne(rng, ns);
        const inside = Math.max(1, Math.min(n - 1, Math.round(n * (0.62 + rng() * 0.22))));
        const correct = fracText(inside, n);
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair dartboard simulation throws ' + n + ' darts at a unit square with a quarter circle. ' + inside + ' darts land inside. What is the experimental probability of landing inside? Give the answer as a fraction in its simplest form.',
          options: plainOptions(correct, [
            fracCand(n - inside, n, 'That is the experimental probability of landing outside.'),
            fracCand(inside + 1, n, 'You added one extra hit.'),
            fracCand(inside, n + inside, 'The denominator must be all the darts thrown.'),
            fracCand(n, inside, 'The fraction is upside down.')
          ]),
          explanation: 'Experimental probability = hits ÷ trials = ' + inside + ' ÷ ' + n + ' = ' + inside + '/' + n + ' = ' + correct + '.',
          trap: 'Compare hits with all trials. Multiplying by 4 would estimate π, not the probability of a hit.',
          math: { type: 'prob-frac', num: inside, den: n }
        };
      }
    },
    {
      id: 'mc-ks3-more-darts', level: 'ks3', topic: 'more-darts', topicLabel: 'More darts',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'Four times the darts makes the typical error about 2 times smaller, because the error shrinks like 1/√n.',
      generate(rng) {
        const bases = [20, 30, 40, 50, 60, 80, 100, 120, 150, 200];
        const contexts = ['A fair dartboard run', 'A simulation of fair darts', 'A student’s Monte Carlo model', 'A seeded dartboard experiment'];
        const nFrom = pickOne(rng, bases);
        const nTo = nFrom * 4;
        const ctx = pickIndex(rng, contexts.length);
        const correct = 'About 2 times smaller';
        return {
          key: 'from=' + nFrom + ',to=' + nTo + ',c=' + ctx,
          prompt: contexts[ctx] + ' increases its darts from ' + nFrom + ' to ' + nTo + '. What happens to the typical error?',
          options: plainOptions(correct, [
            textCand('About 4 times smaller', 'That would need 16 times as many darts. The error uses the square root.'),
            textCand('About 16 times smaller', 'Sixteen times smaller would need 256 times as many darts.'),
            textCand('It stays about the same', 'More darts do reduce the typical error, by a factor of √4 = 2.'),
            textCand('It becomes 2 times bigger', 'More darts make the typical error smaller, not bigger.')
          ]),
          explanation: 'The typical error scales like 1/√n. Here n is multiplied by 4, so the error is divided by √4 = 2.',
          trap: 'Do not divide the error by 4. Take the square root of the sample-size multiplier.',
          math: { type: 'mc-error-factor', nFrom, nTo, dp: 0 }
        };
      }
    },
    {
      id: 'mc-ks3-small-n', level: 'ks3', topic: 'small-sample', topicLabel: 'Small sample',
      misconception: 'mc-small-n-bias', misconceptionLabel: 'Small samples wobble', lessonId: 'mc2', kind: 'procedural',
      trap: 'A tiny fair sample can be far off by chance. That is variability, not bias.',
      generate(rng) {
        const ns = [5, 6, 8, 10];
        const n = pickOne(rng, ns);
        const inside = Math.min(n, Math.max(Math.ceil(n * 0.6), Math.round(n * (0.75 + rng() * 0.25))));
        const est = fmtFixed((4 * inside) / n, 2);
        const correct = 'A small sample can miss by chance, so more darts are needed.';
        return {
          key: 'n=' + n + ',in=' + inside,
          prompt: 'A fair simulation throws just ' + n + ' darts. ' + inside + ' land inside the quarter circle, giving an estimate of ' + est + '. What is the best conclusion?',
          options: plainOptions(correct, [
            textCand('π must equal ' + est + '.', 'One tiny sample cannot fix the value of π.'),
            textCand('The dartboard must be biased.', 'A tiny sample wobbles even when the dartboard is fair.'),
            textCand('The next dart must land outside.', 'Darts have no memory, so the next dart still has probability π/4 of landing inside.'),
            textCand('The estimate is exact because it used 4 × inside ÷ total.', 'The rule is right, but with only ' + n + ' darts random wobble can be large.')
          ]),
          explanation: 'With only ' + n + ' fair darts, the estimate ' + est + ' can be far from π. More darts shrink the typical error; they do not change π.',
          trap: 'Small samples wobble widely. One short run is not evidence of bias or a new value of π.',
          math: null
        };
      }
    },
    {
      id: 'mc-ks3-one-run', level: 'ks3', topic: 'parallel-runs', topicLabel: 'One run',
      misconception: 'mc-single-run-trust', misconceptionLabel: 'Trusting one run', lessonId: 'mc3', kind: 'procedural',
      trap: 'One short run close to π might be luck. Repeated runs show whether the method is reliable.',
      generate(rng) {
        const ns = [10, 15, 20, 25, 30, 40];
        const ests = ['3.0', '3.08', '3.12', '3.2', '3.24', '3.3', '3.4'];
        const n = pickOne(rng, ns);
        const est = pickOne(rng, ests);
        const correct = 'One short run can be luck; repeat it with more darts before trusting the estimate.';
        return {
          key: 'n=' + n + ',est=' + est,
          prompt: 'A student runs ' + n + ' darts once, gets an estimate of ' + est + ', and says “π = ' + est + '”. What is the best response?',
          options: plainOptions(correct, [
            textCand('They proved that π = ' + est + '.', 'One short run is not a proof; random variation can land near or far from π.'),
            textCand('π changes from run to run.', 'π is a fixed constant; the estimate is what varies.'),
            textCand('Using a fixed seed makes the result exact.', 'A seed only repeats the same random sample; it does not make the estimate exact.')
          ]),
          explanation: 'At ' + n + ' darts the spread between runs is still wide. Repeat the run and use more darts to judge trust.',
          trap: 'A single run near π can be lucky. Compare repeated runs and look at their spread.',
          math: null
        };
      }
    },
    {
      id: 'mc-ks3-expected-hits', level: 'ks3', topic: 'expected-hits', topicLabel: 'Expected hits',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'mc1', kind: 'procedural',
      trap: 'Expected hits = n × π/4. It is an average count, not a promise that the exact number will happen.',
      generate(rng) {
        const ns = [20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 400, 600];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(n * MC_P_QUARTER, 1);
        return {
          key: 'n=' + n,
          prompt: 'A fair simulation throws ' + n + ' darts. The probability of landing inside the quarter circle is π/4. How many hits do you expect? Give your answer to 1 decimal place.',
          options: plainOptions(correct, [
            numCand(n * 0.5, 1, 'That uses a probability of 0.5. The quarter circle covers π/4 ≈ 0.785 of the square.'),
            numCand(n * 0.25, 1, 'That treats the quarter circle as one quarter of the square.'),
            numCand(n * 0.785 + 10, 1, 'You added 10 extra hits to the expected count.'),
            numCand((n * Math.PI) / 2, 1, 'You multiplied by π/2 instead of π/4.')
          ]),
          explanation: 'Expected hits = n × π/4 = ' + n + ' × ' + fmtFixed(MC_P_QUARTER, 3) + ' ≈ ' + correct + '.',
          trap: 'Expected hits = n × p. It is an average, not a guaranteed count.',
          math: { type: 'mc-expected-hits-pi', n, dp: 1 }
        };
      }
    },
    {
      id: 'mc-ks3-coverage', level: 'ks3', topic: 'bias-limits', topicLabel: 'Coverage',
      misconception: 'mc-bias-coverage', misconceptionLabel: 'Poor coverage bias', lessonId: 'mc4', kind: 'procedural',
      trap: 'A simulation that never samples part of the square is biased. More darts cannot fix missing regions.',
      generate(rng) {
        const idx = pickIndex(rng, COVER_REGIONS.length);
        const correct = 'The estimate is biased because some parts of the square are never sampled.';
        return {
          key: 'region=' + idx,
          prompt: 'A dartboard simulation throws darts only at this region: ' + COVER_REGIONS[idx] + '. It uses 1,000,000 darts. What goes wrong?',
          options: plainOptions(correct, [
            textCand('Nothing goes wrong because 1,000,000 darts is a huge sample.', 'A huge sample only shrinks random wobble; missing regions still bias the estimate.'),
            textCand('The estimate is unbiased but slower to compute.', 'Missing regions change the hit share systematically, so the estimate is biased.'),
            textCand('Only the random seed is affected.', 'Changing the seed still leaves the same parts unsampled.')
          ]),
          explanation: 'Fair coverage of the whole square is needed. If darts only land in one region, the hit share estimates the wrong probability and the estimate stays biased.',
          trap: 'Check where samples can land before trusting a large sample size.',
          math: null
        };
      }
    },
    {
      id: 'mc-ks3-which-trust', level: 'ks3', topic: 'parallel-runs', topicLabel: 'Which run to trust',
      misconception: 'mc-small-n-bias', misconceptionLabel: 'Small samples wobble', lessonId: 'mc3', kind: 'procedural',
      trap: 'Larger samples have a smaller spread, so they are more trustworthy than tiny runs.',
      generate(rng) {
        const pairs = [[10, 200], [20, 400], [5, 100], [25, 500], [15, 300], [30, 600], [8, 160], [40, 800]];
        const idx = pickIndex(rng, pairs.length);
        const smallN = pairs[idx][0], largeN = pairs[idx][1];
        const smallEst = fmtFixed(3.0 + rng() * 0.4, 2);
        const largeEst = fmtFixed(3.08 + rng() * 0.1, 2);
        const correct = 'Student B, because the larger sample has much less spread';
        return {
          key: 'pair=' + idx + ',se=' + smallEst + ',le=' + largeEst,
          prompt: 'Student A uses ' + smallN + ' darts and estimates ' + smallEst + '. Student B uses ' + largeN + ' darts and estimates ' + largeEst + '. Whose estimate should you trust more?',
          options: plainOptions(correct, [
            textCand('Student A, because a smaller sample is easier to check', 'A smaller sample has more random spread, not more trust.'),
            textCand('Both are equally trustworthy because both are estimates', 'Sample size controls the spread: ' + largeN + ' darts is much steadier than ' + smallN + '.'),
            textCand('Neither tells us anything about π', 'Both are valid runs of the fair dartboard; Student B is simply more reliable.')
          ]),
          explanation: 'With ' + largeN + ' darts the spread between runs is much smaller than with ' + smallN + ' darts, so Student B is more trustworthy.',
          trap: 'Trust the larger sample; tiny runs wobble widely.',
          math: null
        };
      }
    }
  ];
}
