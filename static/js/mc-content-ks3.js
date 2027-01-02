/* LLN mc-content-ks3.js - KS3 Monte Carlo lesson prose (4 lessons, seeded exact facts). LF, Node-safe. */

import { S, V, mcFact } from './mc-content-shared.js';

export function ks3Content() {
  return {
    mc1: {
      title: 'Darts, Squares and a First Guess at π',
      goal: 'Use a quarter-circle dartboard to turn an area share into an experimental probability and estimate π.',
      predict: {
        prompt: 'You throw 20 darts at a unit square with a quarter-circle target. About how many should land inside?',
        options: [
          { text: 'About 5 darts', feedback: 'That is one quarter of the square. The quarter circle covers more than that.' },
          { text: 'About 15 or 16 darts', ok: true, feedback: 'Yes: the quarter circle covers π/4 ≈ 0.785 of the square, so about 15 or 16 of 20 darts should land inside.' },
          { text: 'All 20 darts', feedback: 'No: the corners of the square are outside the quarter circle.' },
          { text: 'About 1 dart', feedback: 'Much more than 1 dart lands inside: the target covers most of the square.' }
        ]
      },
      observe: {
        intro: 'Watch random darts land in a unit square. Inside hits turn green so the running estimate of π appears.',
        steps: [
          { caption: 'Here is a unit square with a quarter circle drawn inside it. The circle covers a bit more than three quarters of the square.' },
          { caption: 'Twenty darts land at random. ' + V.in20 + ' land inside, so the hit share is ' + V.in20 + '/20 = 0.75.' },
          { caption: 'At 100 darts, ' + V.in100 + ' land inside. The hit share is ' + V.relFreq100 + ' and 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.' },
          { caption: 'At 400 darts, ' + V.in400 + ' land inside. 4 × ' + V.in400 + ' ÷ 400 = ' + V.est400 + ', close to π ≈ ' + V.pi + '.' },
          { caption: 'At 1,600 darts, ' + V.in1600 + ' land inside. 4 × ' + V.in1600 + ' ÷ 1,600 = ' + V.est1600 + '. More darts give a steadier guess.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Throwing darts fairly gives every part of the square the same chance. The chance of landing inside the quarter circle is the circle area divided by the square area: π/4. Since π is about 3.14, that share is about 0.785.' },
        { type: 'formula', text: 'Estimate of π = 4 × darts inside ÷ total darts' },
        { type: 'p', text: 'Multiplying the hit share by 4 turns an estimate of π/4 into an estimate of π. A small number of darts can give a rough answer; more darts make the share steadier.' },
        { type: 'example', label: 'Worked example from the seeded run', lines: [
          '20 darts: ' + V.in20 + ' inside, so 4 × ' + V.in20 + ' ÷ 20 = ' + V.est20 + '.',
          '100 darts: ' + V.in100 + ' inside, so 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.',
          '400 darts: ' + V.in400 + ' inside, so 4 × ' + V.in400 + ' ÷ 400 = ' + V.est400 + '.',
          '1,600 darts: ' + V.in1600 + ' inside, so 4 × ' + V.in1600 + ' ÷ 1,600 = ' + V.est1600 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'The quarter circle is π/4 of the square, not one quarter. A quarter of the square would give a hit share of 0.25. Multiply the hit share by 4 to estimate π.' },
      check: {
        prompt: 'A simulation throws 50 darts. 39 land inside the quarter circle. Using 4 × inside ÷ total, what is the estimate of π?',
        options: [
          { text: '3.12', correct: true, feedback: 'Yes: 4 × 39 ÷ 50 = 156 ÷ 50 = 3.12.' },
          { text: '0.78', feedback: 'That is the hit share 39 ÷ 50. Multiply by 4 to estimate π.' },
          { text: '3.9', feedback: 'You multiplied the share by 5. The quarter circle is π/4 of the square, so multiply by 4.' },
          { text: '2.5', feedback: 'That is 50 ÷ 20, not the dart rule. Use 4 × inside ÷ total.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=100&from=mc-guide',
        label: 'Launch Dartboard π in the Lab',
        hint: 'Start with 100 darts, then add 100 more and watch the estimate move.',
        experiment: 'Dartboard π → Quick add +100 twice.'
      },
      mathFacts: [
        mcFact('mc-pi-estimate', { inside: S[20].inside, total: 20, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[1600].inside, total: 1600, dp: 3 }),
        mcFact('mc-symbol', { kind: 'pi/4' })
      ]
    },
    mc2: {
      title: 'More Darts, Smaller Misses',
      goal: 'See why four times as many darts only halves the typical miss.',
      predict: {
        prompt: 'You quadruple the darts from 100 to 400. What happens to the typical error?',
        options: [
          { text: 'It becomes about half', ok: true, feedback: 'Yes: the typical error shrinks like 1/√n, so four times the darts halves the typical error.' },
          { text: 'It becomes about a quarter', feedback: 'You divided by 4. The square root of 4 is 2, so the typical error only halves.' },
          { text: 'It stays exactly the same', feedback: 'More darts do reduce the typical miss, just not in proportion to the number of darts.' },
          { text: 'It becomes four times bigger', feedback: 'More darts make the estimate steadier, not worse.' }
        ]
      },
      observe: {
        intro: 'Three runs (100, 400 and 1,600 darts) are compared on the same error ruler. The shaded bar shows the typical margin and the coloured bar shows the actual miss.',
        steps: [
          { caption: 'All three runs use the same fair dartboard, so any difference comes from the number of darts.' },
          { caption: 'At 100 darts the seeded run gives ' + V.est100 + ', a miss of ' + V.err100 + ' from π.' },
          { caption: 'At 400 darts the estimate is ' + V.est400 + ', a miss of ' + V.err400 + '. The typical margin has shrunk from ' + V.half100 + ' to ' + V.half400 + ' — about half.' },
          { caption: 'At 1,600 darts the estimate is ' + V.est1600 + ', a miss of ' + V.err1600 + '. The typical margin is ' + V.half1600 + ', one quarter of the 100-dart margin.' },
          { caption: 'Four times the darts halve the typical miss. Ten times the darts only shrink it by about ' + V.factor10 + ' times, not 10 times.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Random errors do not cancel neatly when you add darts. The typical size of the error shrinks like 1/√n. Quadrupling the darts multiplies n by 4, so the typical error divides by √4 = 2.' },
        { type: 'formula', text: 'Typical error ∝ 1/√n:  ×4 darts → typical error ÷ 2 (2 times smaller)' },
        { type: 'p', text: 'Going from 100 to 1,600 darts is 16 times as many darts, so the typical error is 4 times smaller. Ten times the darts gives only about ' + V.factor10 + ' times smaller typical error.' },
        { type: 'example', label: 'Worked example', lines: [
          '100 → 400 darts: 2 times smaller typical error. In the seeded run the actual misses were ' + V.err100 + ' and ' + V.err400 + '.',
          '400 → 1,600 darts: another 2 times smaller. The seeded miss at 1,600 was ' + V.err1600 + '.',
          '100 → 1,600 darts: 4 times smaller typical error.',
          '10 times the darts: √10 ≈ ' + V.factor10 + ' times smaller typical error, not 10 times.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Ten times the darts do not give ten times the accuracy. Error shrinks with the square root of the sample size, so ×4 darts only halves the typical miss.' },
      check: {
        prompt: 'A simulation uses 50 darts. How many darts are needed to halve the typical error?',
        options: [
          { text: '100 darts', feedback: 'Doubling the darts only multiplies the typical error by 1/√2, which is about 0.71, not 0.5.' },
          { text: '200 darts', correct: true, feedback: 'Yes: 4 × 50 = 200 darts gives √4 = 2 times smaller typical error.' },
          { text: '25 darts', feedback: 'Fewer darts make the typical error larger.' },
          { text: '500 darts', feedback: 'That is 10 times the darts, which shrinks typical error by about 3.16 times.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=400&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with Log X',
        hint: 'Run 400 darts, then add 1,200 more to reach 1,600 and compare the error.',
        experiment: 'Dartboard π → +400 → +1,000 → +100 → +100.'
      },
      mathFacts: [
        mcFact('mc-error-factor', { nFrom: 100, nTo: 400, dp: 0 }),
        mcFact('mc-error-factor', { nFrom: 400, nTo: 1600, dp: 0 }),
        mcFact('mc-error-factor', { nFrom: 100, nTo: 1600, dp: 0 }),
        mcFact('mc-samples-needed', { factor: 2, base: 50 }),
        mcFact('mc-const', { kind: 'sqrt10', dp: 2 })
      ]
    },
    mc3: {
      title: 'Many Runs Are Better Than One',
      goal: 'Compare several seeds and see why one lucky run does not prove a value.',
      predict: {
        prompt: 'Five students each run 20 darts. Their estimates are 2.4, 2.6, 3.0, 3.2 and 3.4. Which conclusion is best?',
        options: [
          { text: 'The spread is wide because 20 darts is a small run', ok: true, feedback: 'Yes: small runs fan out widely, so one run cannot settle the value.' },
          { text: 'The true value must be 2.4', feedback: 'That is the lowest run. One low run does not fix the true value.' },
          { text: 'The true value must be 3.4', feedback: 'That is the highest run. A single high run can be luck too.' },
          { text: 'The students must have made mistakes', feedback: 'Random samples vary naturally. Wide spread at n = 20 is expected.' }
        ]
      },
      observe: {
        intro: 'Five seeded runs run side by side. Each path is a separate estimate of π from the same fair dartboard.',
        steps: [
          { caption: 'At the start the five runs are close together. Wait until each run has more darts.' },
          { caption: 'At 20 darts the five estimates run from ' + V.min20 + ' to ' + V.max20 + ', a spread of ' + V.gap20 + '.' },
          { caption: 'At 100 darts the spread narrows to ' + V.gap100 + '. One run can still sit near π by luck.' },
          { caption: 'At 400 darts the spread is ' + V.gap400 + ', from ' + V.min400 + ' to ' + V.max400 + '. The paths have tightened around π.' },
          { caption: 'Trust comes from many runs agreeing closely, not from one path that happens to hit π.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Each run uses a different random seed, so each run is a different sample. In a small sample the estimates can be far apart. As the sample grows, all the paths move closer to π.' },
        { type: 'formula', text: 'More darts → less spread between runs' },
        { type: 'p', text: 'A single run near π could be a lucky run, and a single run far from π could be an unlucky one. Compare several runs and check whether their spread is small.' },
        { type: 'example', label: 'Worked example', lines: [
          'Five runs at 20 darts: spread ' + V.gap20 + ' (from ' + V.min20 + ' to ' + V.max20 + ').',
          'Five runs at 100 darts: spread ' + V.gap100 + '. One seeded run gives ' + V.est100 + ' from ' + V.in100 + ' hits.',
          'Five runs at 400 darts: spread ' + V.gap400 + '. One seeded run gives ' + V.est400 + ' from ' + V.in400 + ' hits.',
          'Twenty darts should give about ' + V.expHits20 + ' hits on average; the five runs still disagree.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A single run near π can be luck. A run far from π can also happen with small n. Judge the method by repeated runs and their spread.' },
      check: {
        prompt: 'Run A uses 20 darts and gives 3.4. Run B uses 400 darts and gives 3.12. Which run should you trust more?',
        options: [
          { text: 'Run B, because 400 darts has a much smaller spread', correct: true, feedback: 'Yes: larger samples tighten the spread around π, so Run B is more trustworthy.' },
          { text: 'Run A, because 3.4 is higher', feedback: 'Higher does not mean more accurate. Large samples have less spread.' },
          { text: 'Both runs are equally trustworthy', feedback: 'Sample size matters: 20 darts spreads much more widely than 400 darts.' },
          { text: 'Neither run tells us anything about π', feedback: 'Both are estimates from a fair model; Run B is simply more reliable.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&stream=1&from=mc-guide',
        label: 'Launch Live Stream in the Lab',
        hint: 'Change the seed, reset, and compare two runs with the same number of darts.',
        experiment: 'Dartboard π → Live stream → change Seed → Reset → Live stream again.'
      },
      mathFacts: [
        mcFact('mc-pi-estimate', { inside: S[20].inside, total: 20, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-expected-hits-pi', { n: 20, dp: 1 })
      ]
    },
    mc4: {
      title: 'When a Simulation Can Mislead',
      goal: 'Spot poor coverage, tiny samples and wrong target shapes.',
      predict: {
        prompt: 'A dartboard simulation only throws darts into the bottom-left corner of the square. What happens to the estimate?',
        options: [
          { text: 'It is biased: some parts of the square are never sampled', ok: true, feedback: 'Yes: poor coverage means the sample does not represent the whole square.' },
          { text: 'It is fine once you use enough darts', feedback: 'More darts shrink random wobble, but they cannot fix a region that is never sampled.' },
          { text: 'It becomes exactly π', feedback: 'Only fair coverage of the whole square can target π.' },
          { text: 'Only the random seed is affected', feedback: 'The seed changes the wobble, not the missing region. Coverage is the problem.' }
        ]
      },
      observe: {
        intro: 'Four dartboard experiments run side by side: fair uniform darts, a tiny corner patch, a tiny sample and a wrong shape model.',
        steps: [
          { caption: 'Fair uniform darts with 400 throws: ' + V.in400 + ' land inside, giving ' + V.est400 + ', close to π ≈ ' + V.pi + '.' },
          { caption: 'Poor coverage: darts only land in a 0.55 × 0.55 corner patch. The patch covers ' + V.coverShare + ' of the square and every dart is inside, so the estimate is 4 × 1 = ' + V.coverEst + '.' },
          { caption: 'Tiny sample: just 8 fair darts give ' + V.tinyInside + ' inside, so 4 × ' + V.tinyInside + ' ÷ 8 = ' + V.tinyEst + '. That is a large random wobble, not proof that the method is biased.' },
          { caption: 'Wrong shape model: treating the target as a triangle and multiplying by 2 gives ' + V.wrongEst + ', heading for π/2 ≈ ' + V.wrongLimit + ' instead of π.' },
          { caption: 'A trustworthy simulation needs fair coverage, a large enough sample and the right area model. Otherwise fix the design or use a known formula.' }
        ]
      },
      explain: [
        { type: 'p', text: 'A simulation can go wrong in three different ways. Poor coverage misses whole regions, so the hit share settles on the wrong value even with many darts. A tiny sample is unbiased on average but wobbles a lot. A wrong shape model multiplies the hit share by the wrong number.' },
        { type: 'formula', text: 'Trustworthy estimate = fair coverage + correct area model + large enough n' },
        { type: 'p', text: 'In the corner patch all darts land inside because 0.55² + 0.55² is less than 1. The estimate is therefore ' + V.coverEst + ', which is ' + V.coverBias + ' above π. A triangle model multiplies the hit share by 2 and settles near ' + V.wrongLimit + '.' },
        { type: 'example', label: 'Worked example', lines: [
          'Corner patch area share: 0.55 × 0.55 = ' + V.coverShare + ', yet every dart hits, so π̂ = ' + V.coverEst + '.',
          'Bias of that corner patch: ' + V.coverEst + ' − π ≈ ' + V.coverBias + '.',
          'Tiny sample: ' + V.tinyInside + ' of 8 darts inside gives ' + V.tinyEst + '. More darts would settle this random wobble.',
          'Wrong triangle model: multiplying by 2 gives ' + V.wrongEst + ' with 400 darts, tending to ' + V.wrongLimit + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Many darts cannot rescue a biased design. If some areas are never sampled, the estimate settles on the wrong value no matter how large n becomes.' },
      check: {
        prompt: 'A simulation throws every dart into the bottom-left corner patch. It runs 1,000,000 darts and still returns ' + V.coverEst + '. What is the main problem?',
        options: [
          { text: 'Poor coverage biases the estimate', correct: true, feedback: 'Yes: only one patch is sampled, so the hit share is always 1 and 4 × 1 = ' + V.coverEst + '.' },
          { text: 'Too few darts were used', feedback: 'One million darts is huge. The problem is where the darts land, not how many.' },
          { text: 'π is actually 4', feedback: 'π is about ' + V.pi + '. A biased corner patch cannot change the value of π.' },
          { text: 'The random seed is unlucky', feedback: 'Changing the seed still leaves every dart inside the corner patch, so the estimate stays 4.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=10000&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with 10,000 Darts',
        hint: 'Run 10,000 fair darts and compare with the biased corner-patch result of ' + V.coverEst + '.',
        experiment: 'Dartboard π → run 10,000 → Log X → check the error.'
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
