/* LLN mc-content-gcse-f.js - GCSE Foundation Monte Carlo lesson prose (4 lessons, seeded exact facts). LF, Node-safe. */

import { S, V, mcFact } from './mc-content-shared.js';

export function gcseFContent() {
  return {
    mc1: {
      title: 'Experimental Probability on the Quarter Circle',
      goal: 'Estimate π from experimental probability and expected frequency.',
      predict: {
        prompt: 'A fair simulation throws 400 darts at the quarter-circle target. About how many hits do you expect?',
        options: [
          { text: 'About 100 hits', feedback: 'That is one quarter of 400. The quarter circle covers π/4 ≈ 0.785 of the square.' },
          { text: 'About 314 hits', ok: true, feedback: 'Yes: 400 × π/4 ≈ 314.2, so about 314 hits.' },
          { text: 'About 200 hits', feedback: 'That is half of 400. The quarter circle covers more than half of the square.' },
          { text: 'About 400 hits', feedback: 'Not every dart lands inside: the corners of the square are outside the quarter circle.' }
        ]
      },
      observe: {
        intro: 'Darts land fairly in the unit square. Green points are inside the quarter circle; amber points are outside.',
        steps: [
          { caption: 'The square has area 1 and the quarter circle has area π/4 ≈ 0.785. So the probability of a hit is about 0.785.' },
          { caption: '20 darts: ' + V.in20 + ' hits. Experimental probability = ' + V.in20 + ' ÷ 20 = 0.75, so the estimate of π is 4 × 0.75 = ' + V.est20 + '.' },
          { caption: '100 darts: ' + V.in100 + ' hits. Experimental probability = ' + V.relFreq100 + ' and 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.' },
          { caption: '400 darts: ' + V.in400 + ' hits. Experimental probability = ' + V.relFreq400 + ' and the estimate is ' + V.est400 + '.' },
          { caption: '1,600 darts: ' + V.in1600 + ' hits. The estimate is ' + V.est1600 + ', much steadier than the 20-dart guess.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Experimental probability is the number of successful trials divided by the total number of trials. Here a trial is one dart throw and a success is a landing inside the quarter circle.' },
        { type: 'formula', text: 'Experimental probability = hits ÷ trials        Expected hits = n × π/4        Estimate of π = 4 × hits ÷ n' },
        { type: 'p', text: 'If you know the probability, you can predict how many hits to expect in n trials by multiplying n by the probability. For 100 darts, expected hits = 100 × π/4 ≈ ' + V.expHits100 + '.' },
        { type: 'example', label: 'Worked example', lines: [
          '100 darts: expected hits ≈ ' + V.expHits100 + '. The seeded run got ' + V.in100 + ' hits, giving ' + V.est100 + '.',
          '400 darts: expected hits ≈ ' + V.expHits400 + '. The seeded run got ' + V.in400 + ' hits, giving ' + V.est400 + '.',
          '80 darts: expected hits ≈ ' + V.expHits80 + '.',
          'The expected count is an average; the actual count can be a little higher or lower.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Experimental probability compares hits with all throws. The expected count multiplies that probability by the number of throws. An expected count is not a guarantee.' },
      check: {
        prompt: 'A fair simulation throws 80 darts. Using P(hit) ≈ π/4, how many hits do you expect? Give your answer to 1 decimal place.',
        options: [
          { text: '62.8', correct: true, feedback: 'Yes: 80 × π/4 ≈ 62.8 hits.' },
          { text: '20', feedback: 'That is 80 ÷ 4, which treats the quarter circle as one quarter of the square.' },
          { text: '40', feedback: 'That is half of 80. The hit probability is about 0.785, not 0.5.' },
          { text: '78.5', feedback: 'That is 100 × π/4, not 80 × π/4.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=400&from=mc-guide',
        label: 'Launch Dartboard π in the Lab',
        hint: 'Run 400 darts and compare the number of hits with the expected ' + V.expHits400 + '.',
        experiment: 'Dartboard π → Quick add +100 four times.'
      },
      mathFacts: [
        mcFact('mc-expected-hits-pi', { n: 100, dp: 1 }),
        mcFact('mc-expected-hits-pi', { n: 400, dp: 1 }),
        mcFact('mc-expected-hits-pi', { n: 80, dp: 1 }),
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 })
      ]
    },
    mc2: {
      title: 'Quadruple the Darts, Halve the Typical Error',
      goal: 'Use the square-root rule to compare typical errors for different sample sizes.',
      predict: {
        prompt: 'A student increases the number of darts from 200 to 800. What happens to the typical error?',
        options: [
          { text: 'It becomes about half', ok: true, feedback: 'Yes: 800 is 4 × 200, so the typical error divides by √4 = 2.' },
          { text: 'It becomes about a quarter', feedback: 'You divided by 4. The square root of 4 is 2, so the typical error only halves.' },
          { text: 'It becomes four times smaller than before', feedback: 'Four times smaller would need 16 times as many darts.' },
          { text: 'It does not change', feedback: 'More darts reduce the typical error, although not in direct proportion.' }
        ]
      },
      observe: {
        intro: 'Three seeded runs compare typical error margins on one shared scale.',
        steps: [
          { caption: 'The shaded bars show the typical margin for 100, 400 and 1,600 darts. All three use the same error scale.' },
          { caption: '100 darts: typical margin ' + V.half100 + '. The seeded run missed by ' + V.err100 + '.' },
          { caption: '400 darts: typical margin ' + V.half400 + ', exactly half of the 100-dart margin. The seeded run missed by ' + V.err400 + '.' },
          { caption: '1,600 darts: typical margin ' + V.half1600 + ', one quarter of the first margin. The seeded run missed by ' + V.err1600 + '.' },
          { caption: 'Each time the darts are multiplied by 4, the typical margin halves: ' + V.half100 + ' → ' + V.half400 + ' → ' + V.half1600 + '.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The typical error of a Monte Carlo estimate shrinks like 1/√n. Multiplying the number of trials by 4 divides the typical error by 2. Multiplying by 9 divides it by 3.' },
        { type: 'formula', text: 'Typical error ∝ 1/√n        n → 4n divides typical error by 2        n → 16n divides typical error by 4' },
        { type: 'p', text: 'This is why chasing extra precision is expensive. Ten times the darts only shrinks the typical error by about ' + V.factor10 + ' times. To halve the error, plan for four times the darts.' },
        { type: 'example', label: 'Worked example', lines: [
          '100 darts → 400 darts: 4 times the darts, typical error ÷ 2 (from ' + V.half100 + ' to ' + V.half400 + ').',
          '400 darts → 1,600 darts: another ÷2 (from ' + V.half400 + ' to ' + V.half1600 + ').',
          '50 darts need 200 darts to halve the typical error.',
          'Seeded actual misses: ' + V.err100 + ', ' + V.err400 + ', ' + V.err1600 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Ten times the darts do not give ten times the accuracy. The typical error shrinks with the square root of the sample size.' },
      check: {
        prompt: 'A run uses 50 darts. How many darts give about half the typical error?',
        options: [
          { text: '100 darts', feedback: 'Doubling the darts only shrinks the typical error by √2 ≈ 1.41 times.' },
          { text: '200 darts', correct: true, feedback: 'Yes: 4 × 50 = 200 darts gives half the typical error.' },
          { text: '25 darts', feedback: 'Fewer darts increase the typical error.' },
          { text: '500 darts', feedback: 'That is 10 times the darts, which shrinks the typical error by about ' + V.factor10 + ' times.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=400&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with Log X',
        hint: 'Compare the 95% guide at 400 darts: its half-width is ' + V.half400 + '.',
        experiment: 'Dartboard π → +400 → Log X.'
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
      title: 'One Run Is Not Enough',
      goal: 'Judge a simulation by repeated runs and the spread between them.',
      predict: {
        prompt: 'Which evidence gives the strongest reason to trust an estimate of π?',
        options: [
          { text: 'One run with 20 darts that gives 3.14', feedback: 'A single small run can land near π by luck. It does not show the method is reliable.' },
          { text: 'Five runs with 400 darts whose estimates are close together', ok: true, feedback: 'Yes: repeated large runs with a small spread show the estimate is reliable.' },
          { text: 'Ten runs with 5 darts each', feedback: 'Small runs spread widely even when there are many of them.' },
          { text: 'Any run that uses the same seed twice', feedback: 'Repeating the same seed repeats the same sample; it does not test reliability.' }
        ]
      },
      observe: {
        intro: 'Five runs start together at one dart and grow to 400 darts. Watch the spread between the runs.',
        steps: [
          { caption: 'Each coloured path is a different seeded run of fair darts.' },
          { caption: 'At 20 darts the estimates range from ' + V.min20 + ' to ' + V.max20 + ', a spread of ' + V.gap20 + '.' },
          { caption: 'At 100 darts the spread is ' + V.gap100 + '. One run can look close to π while another is far away.' },
          { caption: 'At 400 darts the spread is ' + V.gap400 + '. All five paths have tightened around π ≈ ' + V.pi + '.' },
          { caption: 'A trustworthy method keeps repeated runs close together. One run on its own is weak evidence.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Repeating a simulation with different seeds shows how much the estimate can move. In a small sample the estimates spread widely. In a large sample they cluster near the true value.' },
        { type: 'formula', text: 'More darts → less spread between repeated runs' },
        { type: 'p', text: 'An estimate close to π from one short run might be luck. Check several runs at the same sample size and look at the spread.' },
        { type: 'example', label: 'Worked example', lines: [
          'Five runs at 20 darts: spread ' + V.gap20 + ' (from ' + V.min20 + ' to ' + V.max20 + ').',
          'Five runs at 100 darts: spread ' + V.gap100 + '. The seeded run with ' + V.in100 + ' hits gives ' + V.est100 + '.',
          'Five runs at 400 darts: spread ' + V.gap400 + '. The seeded run with ' + V.in400 + ' hits (' + V.relFreq400 + ' hit share) gives ' + V.est400 + '.',
          'Four hundred darts should give about ' + V.expHits400 + ' hits on average.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A single run can land near π by luck. Trust the pattern across repeated runs, not one lucky estimate.' },
      check: {
        prompt: 'Run A uses 20 darts and gives 3.4. Run B uses 400 darts and gives 3.12. Which run is more trustworthy?',
        options: [
          { text: 'Run B, because a larger sample has a smaller spread', correct: true, feedback: 'Yes: 400 darts gives a much tighter spread around π.' },
          { text: 'Run A, because 3.4 is higher', feedback: 'A higher estimate is not a better estimate. Large samples spread less.' },
          { text: 'Both equally, because both are seeded runs', feedback: 'Sample size controls the spread, not whether a seed is used.' },
          { text: 'Run A, because it used fewer darts', feedback: 'Fewer darts means more random spread, not more trust.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&stream=1&from=mc-guide',
        label: 'Launch Live Stream in the Lab',
        hint: 'Stream 400 darts, reset with a new seed and compare the two estimates.',
        experiment: 'Dartboard π → Live stream → Seed change → Reset → Live stream again.'
      },
      mathFacts: [
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-expected-hits-pi', { n: 400, dp: 1 }),
        mcFact('freq-percent', { k: S[400].inside, n: 400, dp: 1 })
      ]
    },
    mc4: {
      title: 'Fair Coverage and Honest Models',
      goal: 'Recognise poor coverage, tiny samples and wrong shape assumptions.',
      predict: {
        prompt: 'A simulation only throws darts into the bottom-left corner patch of the square. What goes wrong?',
        options: [
          { text: 'The estimate is biased because most of the square is never sampled', ok: true, feedback: 'Yes: missing regions make the hit probability wrong, and more darts will not fix it.' },
          { text: 'Nothing: more darts will fix it', feedback: 'Extra darts only reduce random wobble; the missing regions keep the estimate biased.' },
          { text: 'The estimate becomes 0', feedback: 'Every dart in that corner patch is inside the quarter circle, so the estimate is 4, not 0.' },
          { text: 'The estimate becomes π/4', feedback: 'The estimate of π is 4 × hit share. With every dart inside, it is 4.' }
        ]
      },
      observe: {
        intro: 'Compare a fair simulation with three faulty designs.',
        steps: [
          { caption: 'Fair design: 400 uniform darts give ' + V.in400 + ' inside, so the estimate is ' + V.est400 + ', near π ≈ ' + V.pi + '.' },
          { caption: 'Poor coverage: the 0.55 × 0.55 corner patch is only ' + V.coverShare + ' of the square, and every dart lands inside it, so the estimate is ' + V.coverEst + '.' },
          { caption: 'Tiny sample: 8 fair darts give ' + V.tinyInside + ' inside, so the estimate is ' + V.tinyEst + '. This is chance wobble, not bias.' },
          { caption: 'Wrong shape model: treating the target as a triangle and multiplying by 2 gives ' + V.wrongEst + ', heading for ' + V.wrongLimit + ' rather than π.' },
          { caption: 'Check the coverage, the sample size and the shape model before you trust a simulation.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Bias is a systematic error that pushes estimates away from the true value again and again. Poor coverage causes bias because whole regions never get sampled. A tiny sample is usually unbiased but has large random spread. A wrong shape model uses the wrong multiplier.' },
        { type: 'formula', text: 'Fair coverage + correct area model + large n → trustworthy estimate' },
        { type: 'p', text: 'The corner patch has area ' + V.coverShare + ' but contains only points inside the quarter circle, so the hit share is 1 and the estimate is ' + V.coverEst + '. That is ' + V.coverBias + ' above π. A triangle model multiplies the hit share by 2 and settles near ' + V.wrongLimit + '.' },
        { type: 'example', label: 'Worked example', lines: [
          'Corner patch area: 0.55 × 0.55 = ' + V.coverShare + '. Every dart hits, so π̂ = ' + V.coverEst + '.',
          'Bias: ' + V.coverEst + ' − π ≈ ' + V.coverBias + '. More darts do not remove it.',
          'Tiny sample: ' + V.tinyInside + ' of 8 inside gives ' + V.tinyEst + '; a larger fair sample settles down.',
          'Wrong shape model: 2 × hit share gives ' + V.wrongEst + ' here, tending to ' + V.wrongLimit + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A huge sample only shrinks random wobble. It cannot remove bias caused by poor coverage or a wrong shape model.' },
      check: {
        prompt: 'Every dart lands in the bottom-left corner patch. The simulation runs 1,000,000 darts and still returns ' + V.coverEst + '. Why?',
        options: [
          { text: 'Poor coverage makes the hit share always 1, so the estimate is biased', correct: true, feedback: 'Yes: 4 × 1 = ' + V.coverEst + ' every time, regardless of sample size.' },
          { text: 'The sample is too small', feedback: 'One million darts is large. The problem is the missing region, not the count.' },
          { text: 'The value of π is wrong', feedback: 'π is a fixed constant near ' + V.pi + '. The simulation design is wrong.' },
          { text: 'The random seed was unlucky', feedback: 'A new seed still lands only in the corner patch, so the bias stays.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=10000&scale=log&from=mc-guide',
        label: 'Launch 10,000 Fair Darts',
        hint: 'Run 10,000 uniform darts and check that the estimate stays near π ≈ ' + V.pi + '.',
        experiment: 'Dartboard π → run 10,000 → Log X → inspect the error.'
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
