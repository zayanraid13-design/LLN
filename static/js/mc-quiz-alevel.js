/* LLN mc-quiz-alevel.js - A-Level Maths Monte Carlo diagnostic templates (9 templates). Node-safe, LF.
   Scope lock: binomial models X ~ B(n, π/4), E(X), Var(X) and 4X/n only. No CLT or standard-error claims. */

import { pickIndex, pickOne, binomPmf } from './quiz-engine.js';
import { opt, plainOptions, numCand, textCand, fmtFixed } from './mc-quiz-helpers.js';
import { MC_P_QUARTER, binomVarPi, estimatorVarPi } from './montecarlo-lesson-math.js';

const AL_SLIPS = [
  { p: 'A player’s darts land closer to the target as they practise. Why is X ~ B(n, π/4) no longer suitable for the number of hits in n throws?', c: 'The hit probability p is not constant on every throw.', w: ['The number of throws is no longer fixed.', 'A throw can no longer be a hit or a miss.', 'X stops being a whole number.'], y: ['The issue is the changing probability, not the count of throws.', 'Two outcomes still hold; the changing probability is the problem.', 'X is still a count, so it is still a whole number.'], e: 'A binomial model needs constant p. Improving accuracy changes p between throws.' },
  { p: 'Darts are thrown only into the bottom-left corner patch of the square, so every dart lands inside the quarter circle. Which binomial assumption fails?', c: 'The hit probability is no longer π/4 for each throw.', w: ['There are too many throws.', 'Each throw can only be inside or outside.', 'X ~ B(n, p) needs n to be random.'], y: ['n is fixed by design; the problem is the hit probability.', 'Two outcomes still hold; p has changed.', 'n is fixed, not random.'], e: 'Restricting where darts land changes p from π/4 to 1, so B(n, π/4) does not apply.' },
  { p: 'A student throws darts, then moves closer after each hit so the next hit is more likely. Which assumption of the binomial model is broken?', c: 'The throws are not independent with constant p.', w: ['Each throw has only two outcomes.', 'X is a discrete random variable.', 'The number of throws n is fixed.'], y: ['Two outcomes still holds; independence and constant p fail.', 'A count is still discrete.', 'n is still fixed; the dependence is the problem.'], e: 'Binomial trials must be independent with the same probability p.' },
  { p: 'A simulation counts hits in n throws, but the random number generator produces the same sequence for every run with the same seed. For one run, is B(n, π/4) still a valid model for X?', c: 'Yes, for a fair seeded generator: X is still binomial for that run, but different seeds are needed to see run-to-run variation.', w: ['No, seeding always destroys the binomial model.', 'No, because a seeded throw cannot be inside or outside.', 'Yes, and it means every seed must give the same estimate.'], y: ['A fair generator with fixed seed still models n independent Bernoulli trials.', 'Each throw still has two outcomes.', 'Different seeds give different samples; one seed is one sample.'], e: 'Seeding fixes one sample. The binomial model describes the randomness of X for a fair generator.' },
  { p: 'A dartboard model assumes each throw is independent with P(hit) = π/4. Which situation breaks the independence assumption?', c: 'Each throw’s chance of a hit changes depending on the previous throw.', w: ['The number of throws is 400.', 'A throw is either inside or outside the quarter circle.', 'The estimate is calculated as 4X/n.'], y: ['A fixed n is part of the model.', 'Two outcomes are part of the model.', 'The estimator formula does not affect the distribution of X.'], e: 'Independence requires that previous throws do not change the probability on the next throw.' },
  { p: 'A student applies B(n, π/4) to darts thrown at a square with a triangle target of area 1/2. What is the error?', c: 'The hit probability is 1/2, not π/4, for that target shape.', w: ['There are three outcomes per throw.', 'The number of throws must be negative.', 'X cannot be modelled by any distribution.'], y: ['Each dart is still either in or out of the shape.', 'n is still a positive count.', 'A binomial model can fit, but with p = 1/2.'], e: 'Changing the target changes the area ratio, and therefore p, so B(n, π/4) is wrong.' },
  { p: 'A simulation uses B(50, π/4) but records 50 throws where some land outside the board altogether and are never counted as trials. What issue arises?', c: 'The number of recorded trials is no longer the fixed n used in the model.', w: ['A binomial count cannot be zero.', 'The hit probability automatically becomes 1.', 'Var(X) becomes negative.'], y: ['A binomial count can be zero.', 'p does not jump to 1 just because some trials are lost.', 'A variance is never negative.'], e: 'B(n, p) needs a fixed number n of recorded trials with constant hit probability.' },
  { p: 'A model uses X ~ B(n, π/4) and concludes that every run with the same n must produce the same X. Which misunderstanding is shown?', c: 'X is a random variable, so different fair runs can give different counts.', w: ['E(X) must be zero whenever p > 0.', 'A binomial variable is continuous.', 'X cannot take the value zero.'], y: ['E(X) = nπ/4 is positive for n > 0.', 'X is discrete, taking counts 0 to n.', 'X can be zero if every dart misses.'], e: 'B(n, π/4) describes the distribution of X; individual runs vary around nπ/4.' }
];

export function alevelBank() {
  return [
    {
      id: 'mc-al-binomial-model', level: 'alevel-maths', topic: 'binomial-model', topicLabel: 'Binomial model',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial model slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'Independent uniform darts each hit with probability π/4, so X ~ B(n, π/4).',
      generate(rng) {
        const ns = [20, 25, 40, 50, 64, 80, 100, 125, 200, 250, 400, 500];
        const n = pickOne(rng, ns);
        return {
          key: 'n=' + n,
          prompt: 'X is the number of darts landing inside the quarter circle in ' + n + ' independent uniform throws. Each throw hits with probability π/4. Which distribution models X?',
          options: [
            opt('X ~ B(' + n + ', π/4)', true),
            textCand('X ~ B(' + n + ', 1/2)', 'That uses p = 1/2, half the square. The quarter circle has probability π/4.'),
            textCand('X ~ B(' + n + ', π/2)', 'π/2 ≈ 1.571 is greater than 1, so it cannot be a probability.'),
            textCand('X ~ Poisson(' + n + ')', 'A Poisson model counts events in an interval, not a fixed number of yes/no throws.')
          ],
          explanation: 'There are n independent trials, two outcomes (inside/outside), and constant hit probability p = π/4, so X ~ B(' + n + ', π/4).',
          trap: 'Use p = area ratio = π/4, not 1/2 or π/2.',
          math: { type: 'mc-binomial-model', n }
        };
      }
    },
    {
      id: 'mc-al-expected-hits', level: 'alevel-maths', topic: 'binomial-mean', topicLabel: 'E(X) of binomial',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected value slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'For X ~ B(n, p), E(X) = np. Here p = π/4, so E(X) = nπ/4.',
      generate(rng) {
        const ns = [20, 40, 50, 80, 100, 125, 160, 200, 250, 400, 500];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(n * MC_P_QUARTER, 1);
        return {
          key: 'n=' + n,
          prompt: 'X ~ B(' + n + ', π/4). What is E(X)? Give your answer to 1 decimal place.',
          options: plainOptions(correct, [
            numCand(n * 0.5, 1, 'That uses p = 1/2; the hit probability is π/4.'),
            numCand(n * 0.25, 1, 'That uses p = 1/4, one quarter of the square.'),
            numCand(n * (MC_P_QUARTER + 0.1), 1, 'You added 0.1 to p before multiplying.'),
            numCand(n * 1, 1, 'That assumes every dart hits, so p = 1.')
          ]),
          explanation: 'E(X) = np = ' + n + ' × π/4 ≈ ' + correct + '.',
          trap: 'E(X) = np, not np(1 − p) (that is the variance).',
          math: { type: 'mc-expected-hits-pi', n, dp: 1 }
        };
      }
    },
    {
      id: 'mc-al-binom-variance', level: 'alevel-maths', topic: 'binomial-variance', topicLabel: 'Var(X) of binomial',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Variance formula slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'For X ~ B(n, p), Var(X) = np(1 − p), not np.',
      generate(rng) {
        const ns = [20, 40, 50, 80, 100, 125, 200, 250, 400, 500];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(binomVarPi(n), 3);
        return {
          key: 'n=' + n,
          prompt: 'X ~ B(' + n + ', π/4). What is Var(X)? Give your answer to 3 decimal places.',
          options: plainOptions(correct, [
            numCand(n * 2 * MC_P_QUARTER, 3, 'That uses 2p instead of p(1 − p).'),
            numCand(n * MC_P_QUARTER, 3, 'That is E(X) = np, not the variance.'),
            numCand(n * MC_P_QUARTER * MC_P_QUARTER, 3, 'That uses p². The variance uses p(1 − p).'),
            numCand(binomVarPi(n) * 2, 3, 'That doubles the correct variance.')
          ]),
          explanation: 'Var(X) = np(1 − p) = ' + n + ' × (π/4)(1 − π/4) ≈ ' + correct + '.',
          trap: 'Use p(1 − p), not p or p².',
          math: { type: 'mc-binom-var-pi', n, dp: 3 }
        };
      }
    },
    {
      id: 'mc-al-estimator-expected', level: 'alevel-maths', topic: 'estimator', topicLabel: 'Expectation of 4X/n',
      misconception: 'mc-quarter-circle-factor', misconceptionLabel: 'Scaling slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'E(4X/n) = (4/n)E(X) = (4/n)(nπ/4) = π.',
      generate(rng) {
        const ns = [25, 40, 50, 80, 100, 200, 400, 500];
        const n = pickOne(rng, ns);
        return {
          key: 'n=' + n,
          prompt: 'X ~ B(' + n + ', π/4) and π̂ = 4X/' + n + '. What is E(π̂)?',
          options: [
            opt('π, so π̂ is unbiased', true),
            textCand('4π', 'You forgot to divide by n: E(4X/n) = (4/n)E(X).'),
            textCand('π/4', 'That is E(X)/n = p, the hit probability, before multiplying by 4.'),
            textCand('nπ/4', 'That is E(X), the expected number of hits, not E(π̂).')
          ],
          explanation: 'E(π̂) = E(4X/' + n + ') = (4/' + n + ') × (' + n + 'π/4) = π, so π̂ is unbiased.',
          trap: 'Use linearity of expectation: E(4X/n) = (4/n)E(X).',
          math: { type: 'mc-symbol', kind: 'pi' }
        };
      }
    },
    {
      id: 'mc-al-variance-estimator', level: 'alevel-maths', topic: 'estimator-variance', topicLabel: 'Variance of 4X/n',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Estimator variance slip', lessonId: 'mc2', kind: 'procedural',
      trap: 'Var(4X/n) = (4/n)²Var(X) = 16p(1 − p)/n.',
      generate(rng) {
        const ns = [25, 50, 100, 200, 250, 400, 500, 800];
        const n = pickOne(rng, ns);
        const correct = fmtFixed(estimatorVarPi(n), 4);
        return {
          key: 'n=' + n,
          prompt: 'X ~ B(' + n + ', π/4) and π̂ = 4X/' + n + '. What is Var(π̂)? Give your answer to 4 decimal places.',
          options: plainOptions(correct, [
            numCand(binomVarPi(n), 4, 'That is Var(X) = np(1 − p), before scaling by 4/n.'),
            numCand(estimatorVarPi(n) * n, 4, 'You forgot to divide by n in 16p(1 − p)/n.'),
            numCand(Math.sqrt(estimatorVarPi(n)), 4, 'That is the standard deviation of π̂, not its variance.'),
            numCand(estimatorVarPi(n) / 4, 4, 'Scaling by 4/n multiplies variance by 16/n², so do not divide by 4.')
          ]),
          explanation: 'Var(π̂) = (4/' + n + ')² × ' + n + 'p(1 − p) = 16p(1 − p)/' + n + ' with p = π/4, giving ' + correct + '.',
          trap: 'Scale variance by the square of the constant: (4/n)².',
          math: { type: 'mc-estimator-var-pi', n, dp: 4 }
        };
      }
    },
    {
      id: 'mc-al-more-darts', level: 'alevel-maths', topic: 'error-scaling', topicLabel: 'Scaling the spread',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'The standard deviation of 4X/n is proportional to 1/√n, so multiplying n by m divides it by √m.',
      generate(rng) {
        const ms = [4, 9, 16, 25, 100];
        const bases = [25, 50, 100, 200, 400];
        const m = pickOne(rng, ms);
        const nFrom = pickOne(rng, bases);
        const nTo = nFrom * m;
        const f = Math.sqrt(m);
        return {
          key: 'from=' + nFrom + ',to=' + nTo,
          prompt: 'A simulation increases n from ' + nFrom + ' to ' + nTo + ' throws for X ~ B(n, π/4). By what factor does the standard deviation of 4X/n change?',
          options: plainOptions('It is divided by ' + fmtFixed(f, 0), [
            textCand('It is divided by ' + fmtFixed(m, 0), 'You divided by the multiplier of n. The variance has 1/n, so the standard deviation uses √n.'),
            textCand('It is divided by ' + fmtFixed(f * f, 0), 'That would happen only if the standard deviation depended on 1/n, not 1/√n.'),
            textCand('It stays the same', 'Var(4X/n) = 16p(1 − p)/n changes when n changes.'),
            textCand('It is multiplied by ' + fmtFixed(f, 0), 'More throws reduce the standard deviation, so it divides by ' + fmtFixed(f, 0) + '.')
          ]),
          explanation: 'Var(4X/n) = 16p(1 − p)/n, so the standard deviation is proportional to 1/√n. Here n is multiplied by ' + m + ', so the standard deviation divides by √' + m + ' = ' + fmtFixed(f, 0) + '.',
          trap: 'Take the square root of the sample-size multiplier.',
          math: { type: 'mc-error-factor', nFrom, nTo, dp: 0 }
        };
      }
    },
    {
      id: 'mc-al-sample-size', level: 'alevel-maths', topic: 'sample-size', topicLabel: 'Planning sample size',
      misconception: 'mc-linear-error-myth', misconceptionLabel: 'Linear error myth', lessonId: 'mc2', kind: 'procedural',
      trap: 'To divide the standard deviation of 4X/n by k, multiply n by k².',
      generate(rng) {
        const bases = [25, 40, 50, 100, 200];
        const factors = [2, 3, 4, 5, 10];
        const base = pickOne(rng, bases);
        const factor = pickOne(rng, factors);
        const needed = base * factor * factor;
        return {
          key: 'base=' + base + ',f=' + factor,
          prompt: 'A simulation uses ' + base + ' throws. How many throws are needed to divide the standard deviation of 4X/n by ' + factor + '?',
          options: plainOptions(fmtFixed(needed, 0) + ' throws', [
            numCand(base * factor, 0, 'That multiplies n by ' + factor + '. The standard deviation uses 1/√n, so multiply by ' + factor + '².'),
            numCand(base * factor * 2, 0, 'That is 2 × ' + base + ' × ' + factor + ', not ' + base + ' × ' + factor + '².'),
            numCand(base * factor * factor * 2, 0, 'That doubles the required sample: ' + base + ' × ' + factor + '² = ' + needed + '.'),
            numCand(base + factor * factor, 0, 'Multiply the starting sample by ' + factor + '².')
          ]),
          explanation: 'Since SD(4X/n) ∝ 1/√n, dividing it by ' + factor + ' needs ' + factor + '² = ' + (factor * factor) + ' times the throws: ' + base + ' × ' + (factor * factor) + ' = ' + fmtFixed(needed, 0) + '.',
          trap: 'Square the factor when planning the sample size.',
          math: { type: 'mc-samples-needed', factor, base }
        };
      }
    },
    {
      id: 'mc-al-binomial-pmf', level: 'alevel-maths', topic: 'binomial-probability', topicLabel: 'Binomial probability',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial calculation slip', lessonId: 'mc1', kind: 'procedural',
      trap: 'P(X = k) = nCk p^k (1 − p)^(n − k) with p = π/4.',
      generate(rng) {
        const ns = [3, 4, 5, 6];
        const n = pickOne(rng, ns);
        const k = Math.floor(rng() * (n + 1));
        const correct = fmtFixed(binomPmf(n, k, MC_P_QUARTER), 4);
        return {
          key: 'n=' + n + ',k=' + k,
          prompt: 'X ~ B(' + n + ', π/4). Find P(X = ' + k + '). Give your answer to 4 decimal places.',
          options: plainOptions(correct, [
            numCand(binomPmf(n, k, 0.5), 4, 'That uses p = 1/2. The hit probability is π/4.'),
            numCand(binomPmf(n, k, 0.25), 4, 'That uses p = 1/4 instead of π/4.'),
            numCand(binomPmf(n, Math.min(n, k + 1), MC_P_QUARTER), 4, 'You used k + 1 instead of k.'),
            numCand(binomPmf(n, Math.max(0, k - 1), MC_P_QUARTER), 4, 'You used k − 1 instead of k.')
          ]),
          explanation: 'P(X = ' + k + ') = ' + n + 'C' + k + ' × (π/4)^' + k + ' × (1 − π/4)^' + (n - k) + ' ≈ ' + correct + '.',
          trap: 'Use p = π/4 and the correct power of p and 1 − p.',
          math: { type: 'mc-binom-pmf-pi', n, k, dp: 4 }
        };
      }
    },
    {
      id: 'mc-al-assumption-slip', level: 'alevel-maths', topic: 'model-assumptions', topicLabel: 'Model assumptions',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial model slip', lessonId: 'mc4', kind: 'procedural',
      trap: 'B(n, π/4) needs independent throws with constant probability p = π/4 on each throw.',
      generate(rng) {
        const idx = pickIndex(rng, AL_SLIPS.length);
        const s = AL_SLIPS[idx];
        const wrongs = s.w.map((text, i) => textCand(text, s.y[i]));
        return {
          key: 'slip=' + idx,
          prompt: s.p,
          options: plainOptions(s.c, wrongs),
          explanation: s.e,
          trap: 'Check the binomial conditions: fixed n, two outcomes, constant p and independence.',
          math: null
        };
      }
    }
  ];
}
