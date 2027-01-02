/* LLN mc-content-further-stats.js - A-Level Further Statistics Monte Carlo lesson prose (4 lessons, seeded exact facts).
   Scope: unbiased estimator, Var(X̄) = σ²/n, SE(p̂) = √(p(1 − p)/n), 95% intervals, CLT, bias vs variance. LF, Node-safe. */

import { S, V, mcFact } from './mc-content-shared.js';

export function furtherStatsContent() {
  return {
    mc1: {
      title: 'An Unbiased Estimator for π',
      goal: 'Show E(4X/n) = π and derive Var(4X/n) for X ~ B(n, π/4).',
      predict: {
        prompt: 'X ~ B(n, π/4) and π̂ = 4X/n. What is E(π̂)?',
        options: [
          { text: 'π', ok: true, feedback: 'Yes: E(X) = nπ/4, so E(4X/n) = 4 × (nπ/4) ÷ n = π.' },
          { text: '4π', feedback: 'You forgot to divide by n: E(4X/n) = (4/n)E(X).' },
          { text: 'π/4', feedback: 'That is E(X)/n = p, the hit probability, before multiplying by 4.' },
          { text: 'nπ/4', feedback: 'That is E(X), the expected number of hits, not E(π̂).' }
        ]
      },
      observe: {
        intro: 'Darts land uniformly in the unit square. Each seeded throw contributes to X and to the running estimator 4X/n.',
        steps: [
          { caption: 'Each throw is Bernoulli with p = π/4, so X ~ B(n, π/4) and E(X) = nπ/4.' },
          { caption: 'Linear scaling gives E(4X/n) = (4/n) × (nπ/4) = π. The estimator is unbiased.' },
          { caption: 'Scaling variance by (4/n)² gives Var(π̂) = 16p(1 − p)/n with p = π/4. At n = 400 this is ' + V.estVar400 + '.' },
          { caption: 'Seeded runs: 100 darts give ' + V.est100 + ', 400 give ' + V.est400 + ', 1,600 give ' + V.est1600 + '.' },
          { caption: 'Unbiasedness says the average over many runs is π. It does not say each single run equals π.' }
        ]
      },
      explain: [
        { type: 'p', text: 'An estimator is unbiased when its expected value equals the parameter. Here π̂ = 4X/n with X ~ B(n, p) and p = π/4. Since E(X) = np, E(π̂) = 4np/n = 4p = π.' },
        { type: 'formula', text: 'p = π/4,  E(π̂) = 4np/n = 4p = π,  Var(π̂) = (4/n)² × np(1 − p) = 16p(1 − p)/n' },
        { type: 'p', text: 'For X ~ B(100, π/4), Var(X) = 100p(1 − p) ≈ ' + V.varX100 + '. Scaling by 16/n² divides the variance by n/16, giving Var(π̂) = ' + V.estVar100 + ' at n = 100 and ' + V.estVar400 + ' at n = 400. The variance tends to 0, so the estimator is also consistent.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 100: E(X) = 100 × π/4 ≈ ' + V.expHits100 + ' and Var(X) ≈ ' + V.varX100 + '.',
          'n = 400: Var(π̂) = 16 × (π/4)(1 − π/4)/400 ≈ ' + V.estVar400 + '.',
          'Seeded 100 darts: ' + V.in100 + ' hits give ' + V.est100 + '.',
          'Seeded 400 darts: ' + V.in400 + ' hits give ' + V.est400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Do not leave the variance as np(1 − p): that is Var(X). Scaling by 4/n multiplies variance by 16/n², giving 16p(1 − p)/n.' },
      check: {
        prompt: 'For X ~ B(n, π/4) and π̂ = 4X/n, which expression is Var(π̂)?',
        options: [
          { text: '16p(1 − p)/n with p = π/4', correct: true, feedback: 'Yes: (4/n)² × np(1 − p) = 16p(1 − p)/n.' },
          { text: 'np(1 − p)', feedback: 'That is Var(X), the variance of the hit count.' },
          { text: 'p(1 − p)/n', feedback: 'That is Var(X/n) = Var(p̂), before multiplying the proportion by 4.' },
          { text: '4p(1 − p)/n', feedback: 'You multiplied by 4 rather than 4² = 16 when scaling the variance.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=400&from=mc-guide',
        label: 'Launch Dartboard π in the Lab',
        hint: 'Compare the estimate with π ≈ ' + V.pi + ' and check how it moves near ' + V.est400 + '.',
        experiment: 'Dartboard π → 400 darts → watch the estimate converge.'
      },
      mathFacts: [
        mcFact('mc-estimator-var-pi', { n: 100, dp: 4 }),
        mcFact('mc-estimator-var-pi', { n: 400, dp: 4 }),
        mcFact('mc-binom-var-pi', { n: 100, dp: 3 }),
        mcFact('mc-expected-hits-pi', { n: 100, dp: 1 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-symbol', { kind: 'pi' })
      ]
    },
    mc2: {
      title: 'Standard Error of p̂ and of π̂',
      goal: 'Derive SE(p̂) = √(p(1 − p)/n) and SE(π̂) = 4·SE(p̂), then compare errors.',
      predict: {
        prompt: 'SE(p̂) = √(p(1 − p)/n) with p = π/4 and n = 400. Which value is closest?',
        options: [
          { text: V.seP400, ok: true, feedback: 'Yes: SE(p̂) = √((π/4)(1 − π/4)/400) ≈ ' + V.seP400 + '.' },
          { text: V.seE400, feedback: 'That is SE(π̂) = 4 × SE(p̂). The question asks for SE(p̂).' },
          { text: '0.41', feedback: 'You forgot to divide by n inside the square root.' },
          { text: '0.000421', feedback: 'That is p(1 − p)/n, the variance of p̂, before taking the square root.' }
        ]
      },
      observe: {
        intro: 'The estimator 4X/n is compared at 100, 400 and 1,600 throws. The typical margin is 1.96 × SE(π̂).',
        steps: [
          { caption: 'The sample proportion p̂ = X/n has SE(p̂) = √(p(1 − p)/n) with p = π/4.' },
          { caption: 'At n = 400, SE(p̂) = ' + V.seP400 + ' and SE(π̂) = 4 × SE(p̂) = ' + V.seE400 + '.' },
          { caption: 'At n = 1,600, SE(π̂) = ' + V.seE1600 + ', one half of its value at n = 400.' },
          { caption: 'Typical 95% margins: ' + V.half100 + ' at 100 darts, ' + V.half400 + ' at 400 and ' + V.half1600 + ' at 1,600.' },
          { caption: 'Ten times the darts shrinks SE by about ' + V.factor10 + ' times, because SE scales with 1/√n.' }
        ]
      },
      explain: [
        { type: 'p', text: 'For a binomial proportion, Var(p̂) = p(1 − p)/n, so SE(p̂) = √(p(1 − p)/n). Since π̂ = 4p̂, scaling by 4 gives SE(π̂) = 4√(p(1 − p)/n).' },
        { type: 'formula', text: 'SE(p̂) = √(p(1 − p)/n),  SE(π̂) = 4·SE(p̂),  Var(π̂) = 16p(1 − p)/n = (SE(π̂))²' },
        { type: 'p', text: 'For large n the Central Limit Theorem gives p̂ ≈ N(p, p(1 − p)/n), so the sampling distribution of p̂ and π̂ is approximately Normal. For a general sample mean the same theory gives Var(X̄) = σ²/n.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 400: SE(p̂) = ' + V.seP400 + ' and SE(π̂) = 4 × ' + V.seP400 + ' = ' + V.seE400 + '.',
          'n = 400: Var(π̂) ≈ ' + V.estVar400 + ', and SE(π̂) = √' + V.estVar400 + ' = ' + V.seE400 + '.',
          'n = 1,600: SE(π̂) = ' + V.seE1600 + ' — half the n = 400 value because SE ∝ 1/√n.',
          'Seeded misses: ' + V.err100 + ' at 100 darts, ' + V.err400 + ' at 400 and ' + V.err1600 + ' at 1,600.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'SE(p̂) = √(p(1 − p)/n), not √(p(1 − p))/n. Scale by 4 for π̂, so SE(π̂) = 4√(p(1 − p)/n).' },
      check: {
        prompt: 'With p = π/4 and n = 1,600, what is SE(π̂)?',
        options: [
          { text: V.seE1600, correct: true, feedback: 'Yes: SE(π̂) = 4 × √((π/4)(1 − π/4)/1600) ≈ ' + V.seE1600 + '.' },
          { text: V.seP400, feedback: 'That is SE(p̂) at n = 400. It is the wrong sample size and the wrong scale.' },
          { text: '0.0103', feedback: 'That is SE(p̂) at n = 1,600, before multiplying by 4 for π̂.' },
          { text: V.seE400, feedback: 'That is SE(π̂) at n = 400, which is twice as large.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=1600&from=mc-guide',
        label: 'Launch Dartboard π with 1,600 Darts',
        hint: 'Compare the 95% guide with ±1.96 × ' + V.seE1600 + ' at 1,600 darts.',
        experiment: 'Dartboard π → 1,600 darts → check the error against SE.'
      },
      mathFacts: [
        mcFact('mc-se-pi-prop', { n: 400, dp: 4 }),
        mcFact('mc-se-pi-est', { n: 400, dp: 4 }),
        mcFact('mc-se-pi-est', { n: 1600, dp: 4 }),
        mcFact('mc-estimator-var-pi', { n: 400, dp: 4 }),
        mcFact('mc-error-factor', { nFrom: 400, nTo: 1600, dp: 0 }),
        mcFact('mc-const', { kind: 'sqrt10', dp: 2 })
      ]
    },
    mc3: {
      title: 'Parallel Runs, 95% Intervals and the CLT',
      goal: 'Build a 95% Normal interval for π̂ and interpret coverage correctly across repeated runs.',
      predict: {
        prompt: 'For n = 400, SE(π̂) = ' + V.seE400 + '. Which 95% band π ± 1.96·SE(π̂) is correct?',
        options: [
          { text: V.ciLo400 + ' to ' + V.ciHi400, ok: true, feedback: 'Yes: 1.96 × ' + V.seE400 + ' ≈ ' + V.half400 + ', giving ' + V.ciLo400 + ' to ' + V.ciHi400 + '.' },
          { text: '3.06 to 3.224', feedback: 'That uses a margin of about 0.082, which is 1 × SE, not 1.96 × SE.' },
          { text: '2.930 to 3.353', feedback: 'That uses z = 2.58 (99% band), not 1.96.' },
          { text: '3.142 to 3.303', feedback: 'That is a one-sided upper-half band, not a two-sided 95% interval.' }
        ]
      },
      observe: {
        intro: 'Five seeded runs fan out at small n and tighten around π as n grows. The shaded wedge is the 95% Normal band from the CLT.',
        steps: [
          { caption: 'At 20 darts the five estimates span ' + V.gap20 + ' (from ' + V.min20 + ' to ' + V.max20 + ').' },
          { caption: 'At 100 darts the gap is ' + V.gap100 + '. One run can look lucky while another misses.' },
          { caption: 'At 400 darts the gap is ' + V.gap400 + '. The spread has tightened around π ≈ ' + V.pi + '.' },
          { caption: 'For large n the CLT gives p̂ ≈ N(p, p(1 − p)/n). At n = 400, SE(p̂) = ' + V.seP400 + ' and SE(π̂) = ' + V.seE400 + '.' },
          { caption: '95% band: π ± 1.96 × ' + V.seE400 + ' = ' + V.ciLo400 + ' to ' + V.ciHi400 + '. For p̂ the 95% width is ' + V.ciWidthPct400 + ' at n = 400.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The Central Limit Theorem says that for large n the sample mean X̄ is approximately Normal with mean μ and variance σ²/n. For a proportion, p̂ is a sample mean of 0/1 variables, so p̂ ≈ N(p, p(1 − p)/n) and SE(p̂) = √(p(1 − p)/n).' },
        { type: 'formula', text: 'Var(X̄) = σ²/n,  SE(p̂) = √(p(1 − p)/n),  SE(π̂) = 4·SE(p̂),  CLT: X̄ ≈ N(μ, σ²/n),  95% band: π ± 1.96·SE(π̂)' },
        { type: 'p', text: 'Because π̂ = 4p̂, the 95% band for π is π ± 1.96 SE(π̂). For p̂ the 95% interval has half-width 1.96 SE(p̂) and total width ' + V.ciWidthPct400 + ' at n = 400.' },
        { type: 'p', text: 'Interpretation matters: a 95% interval is about the procedure over repeated samples. In about 95% of samples of this size, the interval contains π. It is not a 95% probability that π lies inside one calculated interval.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 400: SE(p̂) = ' + V.seP400 + ', SE(π̂) = ' + V.seE400 + '.',
          '95% band for π: π ± 1.96 × ' + V.seE400 + ' = ' + V.ciLo400 + ' to ' + V.ciHi400 + '.',
          '95% width for p̂: 2 × 1.96 × ' + V.seP400 + ' = ' + V.ciWidthPct400 + ' at n = 400.',
          'Five seeded runs: gaps ' + V.gap20 + ', ' + V.gap100 + ', ' + V.gap400 + ' at 20, 100 and 400 darts; the seeded 400-dart estimate is ' + V.est400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A 95% interval is not a 95% chance that π lies inside this one interval. It says that about 95% of repeated samples of this size produce intervals that contain π.' },
      check: {
        prompt: 'A 95% interval for π from 400 darts is ' + V.ciLo400 + ' to ' + V.ciHi400 + '. What does 95% refer to?',
        options: [
          { text: 'About 95% of repeated samples of this size produce an interval that contains π', correct: true, feedback: 'Yes: 95% describes the long-run coverage of the method across repeated samples.' },
          { text: 'There is a 95% chance π lies between those two numbers', feedback: 'Once calculated, the interval either contains the fixed constant π or it does not. The 95% is about the procedure.' },
          { text: '95% of the darts landed inside the quarter circle', feedback: 'That is a hit share, not a confidence level.' },
          { text: 'π changes value on 5% of runs', feedback: 'π is a fixed constant; it never changes between runs.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&stream=1&from=mc-guide',
        label: 'Launch Live Stream in the Lab',
        hint: 'Watch the 95% guide settle around the estimate ±1.96 × SE and compare with ' + V.ciLo400 + ' to ' + V.ciHi400 + '.',
        experiment: 'Dartboard π → Live stream → Log X → inspect the 95% guide.'
      },
      mathFacts: [
        mcFact('mc-se-pi-prop', { n: 400, dp: 4 }),
        mcFact('mc-se-pi-est', { n: 400, dp: 4 }),
        mcFact('mc-ci-pi', { n: 400, z: 1.96, dp: 3 }),
        mcFact('mc-ci-prop-width-pi', { n: 400, z: 1.96, dp: 2 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 })
      ]
    },
    mc4: {
      title: 'Bias, Consistency and the Limits of Simulation',
      goal: 'Distinguish bias from variance and decide when simulation is valid versus an analytic formula.',
      predict: {
        prompt: 'A simulation throws darts only into the bottom-left 0.55 × 0.55 patch. As n → ∞, what happens to π̂ = 4X/n?',
        options: [
          { text: 'It tends to ' + V.coverEst + ', so the estimator is biased', ok: true, feedback: 'Yes: every point in the patch hits, so the hit share tends to 1 and π̂ tends to 4.' },
          { text: 'It tends to π because n → ∞', feedback: 'Consistency only holds when the estimator targets the right quantity. Poor coverage targets 4.' },
          { text: 'It tends to π/2', feedback: 'π/2 comes from a triangle model, not from the corner patch.' },
          { text: 'Its variance stays large forever', feedback: 'The variance tends to 0, but the bias stays at about ' + V.coverBias + '.' }
        ]
      },
      observe: {
        intro: 'Four experiments show the difference between bias and variance: fair sampling, poor coverage, a tiny sample and a wrong shape model.',
        steps: [
          { caption: 'Fair uniform darts: E(π̂) = π and Var(π̂) = 16p(1 − p)/n → 0. At 400 darts the seeded estimate is ' + V.est400 + '.' },
          { caption: 'Poor coverage: patch area is ' + V.coverShare + ' but hit share is 1, so π̂ → ' + V.coverEst + ' and bias = ' + V.coverEst + ' − π ≈ ' + V.coverBias + '.' },
          { caption: 'Tiny fair sample: ' + V.tinyInside + ' hits in 8 darts gives ' + V.tinyEst + '. The estimator is unbiased here; high variance causes the wobble.' },
          { caption: 'Wrong shape model: multiplier 2 targets a triangle of area 1/2, so estimates settle near π/2 ≈ ' + V.wrongLimit + '.' },
          { caption: 'Use simulation when the sampling model is right and an analytic formula is hard. When a closed form exists, it removes Monte Carlo error entirely.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Bias measures systematic error: Bias(π̂) = E(π̂) − π. Variance measures random spread. Mean squared error combines them: MSE = Bias² + Var. A biased estimator can have tiny variance and still be wrong.' },
        { type: 'formula', text: 'Bias(π̂) = E(π̂) − π,  MSE = Bias² + Var,  fair darts: E(π̂) = π,  Var(π̂) = 16p(1 − p)/n → 0' },
        { type: 'p', text: 'For fair darts with p = π/4, π̂ is unbiased and consistent: its variance falls to 0, so π̂ converges in probability to π. For the corner patch, π̂ converges to ' + V.coverEst + ' with bias about ' + V.coverBias + '. For the triangle model, it converges to ' + V.wrongLimit + '.' },
        { type: 'example', label: 'Worked example', lines: [
          'Fair darts at n = 400: Var(π̂) ≈ ' + V.estVar400 + '; bias 0; the seeded estimate is ' + V.est400 + '.',
          'Corner patch: hit share 1 gives π̂ = ' + V.coverEst + ', bias ≈ ' + V.coverBias + '.',
          'Tiny fair sample: ' + V.tinyInside + ' of 8 hits gives ' + V.tinyEst + '; variance is large, bias is 0.',
          'Wrong triangle model: estimate ' + V.wrongEst + ' here, limit ' + V.wrongLimit + '; the fair 400-dart 95% band is ' + V.ciLo400 + ' to ' + V.ciHi400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Consistency needs a valid sampling model. Making n huge only shrinks variance; a biased design converges to the wrong number.' },
      check: {
        prompt: 'A simulation uses a wrong triangle model with multiplier 2 instead of 4. With infinite darts, what does the estimate tend to?',
        options: [
          { text: 'π/2 ≈ ' + V.wrongLimit, correct: true, feedback: 'Yes: multiplying the hit share by 2 targets 2 × π/4 = π/2 ≈ ' + V.wrongLimit + ' instead of 4 × π/4 = π.' },
          { text: 'π', feedback: 'The correct quarter-circle multiplier is 4. Multiplier 2 targets half of π.' },
          { text: '4', feedback: '4 is the limit when every dart hits inside a restricted corner patch.' },
          { text: '0', feedback: 'The estimate does not collapse to 0; it converges to a non-zero biased value.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=4000&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with 4,000 Darts',
        hint: 'Run 4,000 fair darts and compare the error with the standard error at n = 4,000.',
        experiment: 'Dartboard π → 4,000 darts → Log X → inspect bias and spread.'
      },
      mathFacts: [
        mcFact('mc-const', { kind: 'half-pi', dp: 3 }),
        mcFact('mc-const', { kind: 'four-minus-pi', dp: 3 }),
        mcFact('mc-const', { kind: 'four', dp: 2 }),
        mcFact('mc-estimator-var-pi', { n: 400, dp: 4 }),
        mcFact('mc-ci-pi', { n: 400, z: 1.96, dp: 3 })
      ]
    }
  };
}
