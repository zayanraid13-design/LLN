/* LLN mc-content-alevel-maths.js - A-Level Maths Monte Carlo lesson prose (4 lessons, seeded exact facts).
   Scope lock: binomial models only. The Central Limit Theorem is explicitly placed in A-Level Further Statistics;
   this file never claims the CLT is part of A-Level Maths and avoids Further Stats-only notation. LF, Node-safe. */

import { S, V, mcFact } from './mc-content-shared.js';

export function alevelMathsContent() {
  return {
    mc1: {
      title: 'A Binomial Model for Dartboard Hits',
      goal: 'Model hits with X ~ B(n, π/4), then form the estimator 4X/n and find E(X), Var(X) and E(4X/n).',
      predict: {
        prompt: 'X counts darts inside the quarter circle in 100 independent uniform throws. Which model fits X?',
        options: [
          { text: 'X ~ B(100, π/4)', ok: true, feedback: 'Yes: 100 independent throws, each a hit with probability π/4, so X ~ B(100, π/4).' },
          { text: 'X ~ B(100, 1/2)', feedback: '1/2 is half the square. The quarter-circle hit probability is π/4, about 0.785.' },
          { text: 'X ~ B(100, π/2)', feedback: 'π/2 is greater than 1, so it cannot be a binomial probability.' },
          { text: 'X ~ Poisson(100)', feedback: 'A Poisson model counts rare events in an interval, not a fixed number of yes/no throws.' }
        ]
      },
      observe: {
        intro: 'Green hits land inside the quarter circle. Each throw is an independent Bernoulli trial with probability p = π/4.',
        steps: [
          { caption: 'For 100 fair darts, X ~ B(100, π/4). The mean is E(X) = np = ' + V.expHits100 + ' hits.' },
          { caption: 'The variance is Var(X) = np(1 − p). For n = 100 and p = π/4, Var(X) = ' + V.varX100 + '.' },
          { caption: 'Observed 100 darts: ' + V.in100 + ' hits. The estimate is 4X ÷ n = 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.' },
          { caption: 'Observed 400 darts: ' + V.in400 + ' hits. The estimate is 4X ÷ n = ' + V.est400 + '.' },
          { caption: 'Since E(X) = nπ/4, E(4X/n) = 4 × (nπ/4) ÷ n = π. The estimator 4X/n is unbiased.' }
        ]
      },
      explain: [
        { type: 'p', text: 'A dart is either inside or outside the quarter circle, and fair independent throws all have the same probability p = π/4. So the number of hits X in n throws follows the binomial distribution B(n, π/4).' },
        { type: 'formula', text: 'X ~ B(n, π/4):  E(X) = nπ/4,  Var(X) = n(π/4)(1 − π/4),  π̂ = 4X/n,  E(π̂) = π' },
        { type: 'p', text: 'Multiplying X by 4/n rescales the binomial count into an estimate of π. Expected value is linear, so E(4X/n) = (4/n)E(X) = (4/n)(nπ/4) = π. The estimator is unbiased.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 100: E(X) = 100 × π/4 ≈ ' + V.expHits100 + ' hits.',
          'n = 100: Var(X) = 100 × (π/4)(1 − π/4) ≈ ' + V.varX100 + '.',
          'Seeded 100 darts: ' + V.in100 + ' hits give 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.',
          'Seeded 400 darts: ' + V.in400 + ' hits give 4 × ' + V.in400 + ' ÷ 400 = ' + V.est400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'The binomial model needs independent throws with the same hit probability π/4 on every throw. Restricting where darts land, or a player who improves, breaks those assumptions.' },
      check: {
        prompt: 'X ~ B(50, π/4). What is E(X)? Give your answer to 1 decimal place.',
        options: [
          { text: V.expHits50, correct: true, feedback: 'Yes: E(X) = np = 50 × π/4 ≈ ' + V.expHits50 + '.' },
          { text: '12.5', feedback: 'That uses p = 1/4, treating the quarter circle as one quarter of the square.' },
          { text: '25', feedback: 'That uses p = 1/2, half the square.' },
          { text: '50π', feedback: 'You multiplied by π instead of π/4. E(X) = np = 50 × π/4.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=400&scale=log&from=mc-guide',
        label: 'Launch Dartboard π in the Lab',
        hint: 'Compare the hit count with E(X) ≈ ' + V.expHits400 + ' for 400 throws.',
        experiment: 'Dartboard π → 400 darts → Log X → compare X with np.'
      },
      mathFacts: [
        mcFact('mc-binomial-model', { n: 100 }),
        mcFact('mc-expected-hits-pi', { n: 100, dp: 1 }),
        mcFact('mc-binom-var-pi', { n: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 })
      ]
    },
    mc2: {
      title: 'Scaling with the Binomial Variance',
      goal: 'Use Var(X) = np(1 − p) to explain why quadrupling n halves the spread of 4X/n.',
      predict: {
        prompt: 'Var(4X/n) = 16p(1 − p)/n. What happens to the standard deviation of 4X/n if n is multiplied by 4?',
        options: [
          { text: 'It is divided by 2', ok: true, feedback: 'Yes: the variance is divided by 4, so the standard deviation is divided by √4 = 2.' },
          { text: 'It is divided by 4', feedback: 'Dividing by 4 is what happens to the variance, not the standard deviation.' },
          { text: 'It is divided by 16', feedback: 'The factor 16 in the variance formula does not depend on n.' },
          { text: 'It stays the same', feedback: 'The variance contains 1/n, so multiplying n by 4 changes the standard deviation.' }
        ]
      },
      observe: {
        intro: 'The estimator 4X/n is compared at 100, 400 and 1,600 throws. The typical margin follows the standard deviation of the estimator.',
        steps: [
          { caption: 'For X ~ B(n, π/4), Var(X) = np(1 − p). At n = 100 this is ' + V.varX100 + '.' },
          { caption: 'Scaling by 4/n multiplies variance by 16/n², so Var(4X/n) = 16p(1 − p)/n. At n = 100 this is ' + V.estVar100 + '.' },
          { caption: 'At n = 400, Var(4X/n) = ' + V.estVar400 + ', one quarter of the n = 100 value, so the standard deviation halves.' },
          { caption: 'The typical margin falls from ' + V.half100 + ' at 100 darts to ' + V.half400 + ' at 400 and ' + V.half1600 + ' at 1,600.' },
          { caption: 'Seeded misses were ' + V.err100 + ', ' + V.err400 + ' and ' + V.err1600 + '. The margin halves each time n is multiplied by 4.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The binomial variance is Var(X) = np(1 − p). The estimator divides X by n and multiplies by 4, so its variance is multiplied by (4/n)² = 16/n². That gives Var(4X/n) = 16p(1 − p)/n.' },
        { type: 'formula', text: 'Var(X) = np(1 − p)        Var(4X/n) = 16p(1 − p)/n        SD(4X/n) ∝ 1/√n' },
        { type: 'p', text: 'Because the variance of the estimator is inversely proportional to n, the standard deviation is inversely proportional to √n. Quadrupling n therefore halves the spread. Ten times n gives only about ' + V.factor10 + ' times smaller spread.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 100: Var(X) = ' + V.varX100 + ' and Var(4X/n) = ' + V.estVar100 + '.',
          'n = 400: Var(X) ≈ ' + V.varX400 + ' and Var(4X/n) = ' + V.estVar400 + '; standard deviation halves: ' + V.half100 + ' → ' + V.half400 + '.',
          'n = 1,600: standard deviation halves again: ' + V.half400 + ' → ' + V.half1600 + '.',
          'n = 400: seeded miss ' + V.err400 + '; n = 1,600: seeded miss ' + V.err1600 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Quadrupling n makes Var(X) four times larger, but scaling by 4/n divides the estimator variance by n². The net effect is that Var(4X/n) drops to one quarter and its standard deviation halves.' },
      check: {
        prompt: 'Var(4X/n) = 16p(1 − p)/n. If n is multiplied by 9, what happens to the standard deviation of 4X/n?',
        options: [
          { text: 'It is divided by 3', correct: true, feedback: 'Yes: variance is divided by 9, so standard deviation is divided by √9 = 3.' },
          { text: 'It is divided by 9', feedback: 'That is the change in variance. Take the square root for standard deviation.' },
          { text: 'It is multiplied by 3', feedback: 'More throws reduce spread, so the standard deviation divides by 3.' },
          { text: 'It stays the same', feedback: 'Var(4X/n) depends on 1/n, so multiplying n by 9 changes the spread.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=1600&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with 1,600 Darts',
        hint: 'Compare the 95% guide at 100 and 1,600 darts: 16 times the darts reduces its width by 4.',
        experiment: 'Dartboard π → 1,600 darts → Log X → inspect the guide.'
      },
      mathFacts: [
        mcFact('mc-binom-var-pi', { n: 100, dp: 3 }),
        mcFact('mc-binom-var-pi', { n: 400, dp: 3 }),
        mcFact('mc-estimator-var-pi', { n: 100, dp: 4 }),
        mcFact('mc-estimator-var-pi', { n: 400, dp: 4 }),
        mcFact('mc-error-factor', { nFrom: 1, nTo: 9, dp: 0 }),
        mcFact('mc-const', { kind: 'sqrt10', dp: 2 })
      ]
    },
    mc3: {
      title: 'Repeated Binomial Runs and Judging Spread',
      goal: 'Judge repeated binomial runs and see why one estimate can mislead; decide when a spread of runs is more trustworthy than one estimate.',
      predict: {
        prompt: 'Five independent runs each use 20 darts. Which statement is most reasonable?',
        options: [
          { text: 'The estimates vary because X is random; larger n narrows the spread', ok: true, feedback: 'Yes: X ~ B(n, π/4) is random, so each run differs. Var(4X/n) falls as n grows.' },
          { text: 'All five estimates must equal π', feedback: 'A random count X will not always give the same estimate, even though E(4X/n) = π.' },
          { text: 'A run far from π proves the binomial model is false', feedback: 'Small binomial samples can sit far from the mean by chance.' },
          { text: 'Using the same seed makes the five runs independent', feedback: 'The same seed repeats the same sample. Independent runs need different seeds.' }
        ]
      },
      observe: {
        intro: 'Five seeded runs show binomial estimates spreading at n = 20 and tightening by n = 400.',
        steps: [
          { caption: 'At 20 darts the five estimates spread from ' + V.min20 + ' to ' + V.max20 + ', a gap of ' + V.gap20 + '.' },
          { caption: 'At 100 darts the gap is ' + V.gap100 + '. The seeded run gives ' + V.est100 + ' from ' + V.in100 + ' hits.' },
          { caption: 'At 400 darts the gap is ' + V.gap400 + '. The seeded run gives ' + V.est400 + ' from ' + V.in400 + ' hits.' },
          { caption: 'The binomial variance explains the tightening: Var(4X/n) = 16p(1 − p)/n falls as n grows.' },
          { caption: 'The Central Limit Theorem is not part of A-Level Maths; it is studied in A-Level Further Statistics.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Each run produces a binomial count X and therefore an estimate 4X/n. Different seeds give different counts. The spread of repeated estimates shrinks as n grows because the variance of the estimator is proportional to 1/n.' },
        { type: 'formula', text: 'X ~ B(n, π/4),  π̂ = 4X/n,  E(π̂) = π,  SD(π̂) = 4 × SD(X) ÷ n with Var(X) = np(1 − p)' },
        { type: 'p', text: 'A single run close to π can be luck, and a single run far from π can be an unlucky binomial draw. Judge a method by repeated runs and the spread predicted from the variance.' },
        { type: 'p', text: 'Approximate Normal intervals for estimates belong to A-Level Further Statistics. The Central Limit Theorem is not part of A-Level Maths; it is studied in A-Level Further Statistics.' },
        { type: 'example', label: 'Worked example', lines: [
          'Five runs at 20 darts: gap ' + V.gap20 + '.',
          'Five runs at 100 darts: gap ' + V.gap100 + '.',
          'Five runs at 400 darts: gap ' + V.gap400 + '.',
          'For n = 400, Var(X) = 400 × (π/4)(1 − π/4) ≈ ' + V.varX400 + ' and Var(π̂) = 16p(1 − p)/400 ≈ ' + V.estVar400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'One lucky run does not prove the estimator is exact. Judge the method by repeated runs and the spread from Var(X). Approximate Normal methods are in Further Statistics, not A-Level Maths.' },
      check: {
        prompt: 'Run A uses 20 darts and gives 3.4. Run B uses 400 darts and gives 3.12. Which run should you trust more, and why?',
        options: [
          { text: 'Run B: Var(4X/n) is smaller for larger n, so its spread is narrower', correct: true, feedback: 'Yes: the binomial variance shows the estimator spread shrinks as n grows.' },
          { text: 'Run A: a smaller variance always comes from fewer trials', feedback: 'Var(4X/n) = 16p(1 − p)/n decreases as n grows, so Run B has smaller variance.' },
          { text: 'Run B, because its estimate is closer to π and that proves it is exact', feedback: 'Closeness helps, but trust comes from the smaller spread at n = 400, not from proving exactness.' },
          { text: 'Both equally: the binomial model makes every run identical', feedback: 'A binomial count is random; runs differ even under the same model.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&stream=1&from=mc-guide',
        label: 'Launch Live Stream in the Lab',
        hint: 'Stream 400 darts, then reset with a new seed and compare the two estimates.',
        experiment: 'Dartboard π → Live stream → Seed change → Reset → Live stream again.'
      },
      mathFacts: [
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-binom-var-pi', { n: 400, dp: 3 }),
        mcFact('mc-estimator-var-pi', { n: 400, dp: 4 }),
        mcFact('mc-error-factor', { nFrom: 100, nTo: 400, dp: 0 }),
        mcFact('mc-symbol', { kind: 'binomial-pi' })
      ]
    },
    mc4: {
      title: 'Assumptions, Bias and Model Limits',
      goal: 'Check binomial assumptions and decide when simulation or an analytic model is valid.',
      predict: {
        prompt: 'A player’s darts get more accurate as they practise. Which binomial assumption fails?',
        options: [
          { text: 'The hit probability p must stay constant on every throw', ok: true, feedback: 'Yes: B(n, π/4) needs the same probability p on each throw.' },
          { text: 'There must be n throws', feedback: 'The number of throws n is fixed; the problem is the changing hit probability.' },
          { text: 'Each throw is either inside or outside', feedback: 'Two outcomes still hold. The changing probability is the broken assumption.' },
          { text: 'X must be a whole number', feedback: 'X is a count, so it is still a whole number. The constant-p assumption is what fails.' }
        ]
      },
      observe: {
        intro: 'Compare a fair binomial model with poor coverage, a tiny sample and a wrong shape model.',
        steps: [
          { caption: 'Fair independent throws: X ~ B(n, π/4), and 4X/n estimates π. The 400-dart run gives ' + V.est400 + '.' },
          { caption: 'Poor coverage: darts only land in a 0.55 × 0.55 corner patch. Every throw hits, so p is effectively 1 and the estimate tends to ' + V.coverEst + '.' },
          { caption: 'Bias of that design: ' + V.coverEst + ' − π ≈ ' + V.coverBias + '. Extra darts do not reduce it.' },
          { caption: 'Tiny sample: 8 fair throws give ' + V.tinyInside + ' hits and estimate ' + V.tinyEst + '. This is random variation under B(8, π/4), not bias.' },
          { caption: 'Wrong shape model: multiplying by 2 corresponds to a triangle of area 1/2 and tends to ' + V.wrongLimit + ', not π.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The binomial model B(n, p) rests on a fixed number of trials, two outcomes, a constant probability p and independent trials. If darts are restricted to a patch, p is no longer π/4. If a player improves, p changes between throws.' },
        { type: 'formula', text: 'X ~ B(n, p) needs fixed p and independent trials;  E(4X/n) = 4p, which equals π only when p = π/4' },
        { type: 'p', text: 'A biased design can give a precise but wrong answer: a huge sample simply makes the estimate settle tightly on the wrong value. Simulation is most useful when the sampling model is trustworthy and a clean formula is unavailable.' },
        { type: 'example', label: 'Worked example', lines: [
          'Fair 400 darts: ' + V.in400 + ' hits give ' + V.est400 + ', consistent with p = π/4.',
          'Corner patch: hit probability becomes 1, so 4X/n tends to ' + V.coverEst + ', with bias ' + V.coverBias + '.',
          'Tiny fair sample: ' + V.tinyInside + ' of 8 hits gives ' + V.tinyEst + '.',
          'Triangle model: multiplier 2 gives ' + V.wrongEst + ' and tends to ' + V.wrongLimit + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A deterministic or improving thrower does not have constant p, so B(n, π/4) no longer applies — even if the code runs without errors.' },
      check: {
        prompt: 'Darts are thrown only into the bottom-left corner patch. With n = 10,000, what does 4X/n settle near?',
        options: [
          { text: '4', correct: true, feedback: 'Yes: every dart hits, so p = 1 and 4X/n tends to 4.' },
          { text: 'π', feedback: 'π requires fair coverage of the whole square with p = π/4.' },
          { text: 'π/4', feedback: 'That is the hit probability on the full square, not in a patch where every dart hits.' },
          { text: '2', feedback: '2 would come from a multiplier of 2, not from a patch with hit probability 1.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=10000&scale=log&from=mc-guide',
        label: 'Launch 10,000 Fair Darts',
        hint: 'Check that fair throws fit p = π/4 and settle near π ≈ ' + V.pi + '.',
        experiment: 'Dartboard π → 10,000 darts → Log X → compare with p = π/4.'
      },
      mathFacts: [
        mcFact('mc-const', { kind: 'four', dp: 2 }),
        mcFact('mc-const', { kind: 'four-minus-pi', dp: 3 }),
        mcFact('mc-const', { kind: 'half-pi', dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 })
      ]
    }
  };
}
