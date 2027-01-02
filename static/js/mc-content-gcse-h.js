/* LLN mc-content-gcse-h.js - GCSE Higher Monte Carlo lesson prose (4 lessons, seeded exact facts). LF, Node-safe. */

import { S, V, mcFact } from './mc-content-shared.js';

export function gcseHContent() {
  return {
    mc1: {
      title: 'Relative Frequency, Geometry and Conditional Probability',
      goal: 'Connect area ratios, relative frequency and conditional probability on the quarter circle.',
      predict: {
        prompt: 'A point is chosen uniformly from the unit square and is known to satisfy y < x (below the diagonal). What is the probability it lies inside the quarter circle x² + y² ≤ 1?',
        options: [
          { text: 'π/4', ok: true, feedback: 'Yes: by symmetry the diagonal halves both the quarter circle and the square, so the conditional probability stays π/4.' },
          { text: '1/2', feedback: 'The triangle below the diagonal is half the square, but the probability inside the circle is the ratio of the two areas within that triangle: π/8 ÷ 1/2 = π/4.' },
          { text: 'π/2', feedback: 'That is double the correct conditional probability.' },
          { text: '2/π', feedback: 'That is the reciprocal of π/2. Use area of circle part ÷ area of triangle.' }
        ]
      },
      observe: {
        intro: 'Darts land uniformly in the unit square. Green hits are inside the quarter circle and the diagonal y = x is drawn.',
        steps: [
          { caption: 'Geometric probability is an area ratio: P(hit) = area(quarter circle) ÷ area(square) = (π/4) ÷ 1 = π/4.' },
          { caption: '100 seeded darts: ' + V.in100 + ' land inside, a relative frequency of ' + V.relFreq100 + '. The estimate is 4 × ' + V.in100 + ' ÷ 100 = ' + V.est100 + '.' },
          { caption: '400 seeded darts: ' + V.in400 + ' land inside, a relative frequency of ' + V.relFreq400 + ' and an estimate of ' + V.est400 + '.' },
          { caption: 'Condition on y < x: the half-square triangle has area 1/2 and the circle part inside it has area π/8, so P(hit | y < x) = (π/8) ÷ (1/2) = π/4.' },
          { caption: '1,600 seeded darts: ' + V.in1600 + ' land inside, giving ' + V.est1600 + '. Relative frequency approaches π/4 ≈ ' + V.q + '.' }
        ]
      },
      explain: [
        { type: 'p', text: 'For a uniform point in a region, probability equals area of the favourable region divided by total area. The quarter circle has area π/4 and the unit square has area 1, so P(hit) = π/4.' },
        { type: 'formula', text: 'P(hit) = (π/4) ÷ 1 = π/4        P(A | B) = P(A ∩ B) ÷ P(B)        P(hit | y < x) = (π/8) ÷ (1/2) = π/4' },
        { type: 'p', text: 'Relative frequency is the experimental estimate of a probability. If the hit share is f, then π ≈ 4f. Experimental relative frequency settles near the theoretical probability when the trials are fair and independent.' },
        { type: 'example', label: 'Worked example', lines: [
          '316 hits in 400 throws: relative frequency = 316 ÷ 400 = 0.79 = ' + V.relFreq400 + '.',
          'Estimate of π: 4 × 0.79 = ' + V.est400 + '.',
          'Given y < x inside the square: favourable area = half the quarter circle = π/8; conditioning area = 1/2; ratio = π/4.',
          'Given the point is inside the quarter circle, P(y < x) = 1/2 by symmetry.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'Do not flip the area ratio. The circle divided by the square is π/4; the square divided by the circle is 4/π. Estimate π with 4 × hit share.' },
      check: {
        prompt: 'A point is chosen uniformly from the unit square and is known to lie inside the quarter circle. What is P(y < x)?',
        options: [
          { text: '1/2', correct: true, feedback: 'Yes: swapping x and y maps the quarter circle to itself and swaps y < x with y > x, so by symmetry the probability is 1/2.' },
          { text: 'π/4', feedback: 'That is P(hit) without conditioning, or P(hit | y < x). Inside the circle, the diagonal splits it into two equal halves.' },
          { text: 'π/2', feedback: 'That is greater than 1, so it cannot be a probability; the diagonal splits the quarter circle into two equal halves, giving 1/2.' },
          { text: '1/4', feedback: 'That would be the corner square of area 1/4, not the half-circle defined by y < x.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=1000&from=mc-guide',
        label: 'Launch Dartboard π in the Lab',
        hint: 'Run 1,000 darts and compare the relative frequency with π/4 ≈ ' + V.q + '.',
        experiment: 'Dartboard π → run 1,000 → compare hits ÷ n with 0.785.'
      },
      mathFacts: [
        mcFact('freq-percent', { k: S[400].inside, n: 400, dp: 1 }),
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[1600].inside, total: 1600, dp: 3 }),
        mcFact('mc-symbol', { kind: 'pi/4' }),
        mcFact('mc-symbol', { kind: 'half' })
      ]
    },
    mc2: {
      title: 'Relative-Frequency Error and the 1/√n Law',
      goal: 'Use the square-root law to plan runs and interpret relative-frequency error.',
      predict: {
        prompt: 'A simulation multiplies its number of darts by 9. By what factor does the typical error shrink?',
        options: [
          { text: '3 times', ok: true, feedback: 'Yes: √9 = 3, so nine times the darts gives three times smaller typical error.' },
          { text: '2 times', feedback: 'That factor belongs to 4 times the darts, since √4 = 2.' },
          { text: '9 times', feedback: 'The error does not shrink in direct proportion to n. Take the square root.' },
          { text: '81 times', feedback: 'That squares 9 instead of taking its square root.' }
        ]
      },
      observe: {
        intro: 'The same seeded dart stream is shown at 100, 400 and 1,600 darts. The typical margin halves at each step.',
        steps: [
          { caption: 'Relative-frequency error is the gap between the hit share and π/4 ≈ ' + V.q + '.' },
          { caption: '100 darts: estimate ' + V.est100 + ', miss ' + V.err100 + ', typical margin ' + V.half100 + '.' },
          { caption: '400 darts: estimate ' + V.est400 + ', miss ' + V.err400 + ', typical margin ' + V.half400 + ' — half the 100-dart margin.' },
          { caption: '1,600 darts: estimate ' + V.est1600 + ', miss ' + V.err1600 + ', typical margin ' + V.half1600 + ' — one quarter of the 100-dart margin.' },
          { caption: 'A 25-times larger run shrinks typical error by √25 = 5 times. A 100-times larger run shrinks it by 10 times.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The typical error of a relative frequency or a Monte Carlo estimate scales as 1/√n. Multiplying the number of trials by m divides the typical error by √m.' },
        { type: 'formula', text: 'Typical error ∝ 1/√n        error factor = √(n₂ ÷ n₁)        ×9 darts → ÷3 error        ×16 darts → ÷4 error' },
        { type: 'p', text: 'The seeded actual errors are ' + V.err100 + ' at 100 darts, ' + V.err400 + ' at 400 and ' + V.err1600 + ' at 1,600. Individual runs can beat or miss the typical margin, but the margin itself halves when n is multiplied by 4.' },
        { type: 'example', label: 'Worked example', lines: [
          '100 → 400 darts: √(400 ÷ 100) = √4 = 2, so 2 times smaller typical error.',
          '400 → 1,600 darts: √4 = 2 again.',
          '100 → 1,600 darts: √16 = 4 times smaller typical error.',
          '×9 darts gives 3 times smaller; ×16 gives 4 times smaller; ×100 gives 10 times smaller.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'The error does not halve when n doubles. Halving the typical error needs four times as many darts.' },
      check: {
        prompt: 'A simulation multiplies its darts by 25. By what factor does the typical error shrink?',
        options: [
          { text: '5 times', correct: true, feedback: 'Yes: √25 = 5.' },
          { text: '25 times', feedback: 'That assumes error is inversely proportional to n. It is inversely proportional to √n.' },
          { text: '2.5 times', feedback: 'That is 25 ÷ 10, not the square root of 25.' },
          { text: '12.5 times', feedback: 'That is 25 ÷ 2. Take the square root of the multiplier.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=1000&scale=log&from=mc-guide',
        label: 'Launch Dartboard π with Log X',
        hint: 'Compare the 95% guide at 100 and at 1,600 darts: sixteen times the darts divides its width by 4.',
        experiment: 'Dartboard π → +100 → +1,000 → +500 → Log X.'
      },
      mathFacts: [
        mcFact('mc-error-factor', { nFrom: 1, nTo: 9, dp: 0 }),
        mcFact('mc-error-factor', { nFrom: 1, nTo: 16, dp: 0 }),
        mcFact('mc-error-factor', { nFrom: 100, nTo: 400, dp: 0 }),
        mcFact('mc-error-factor', { nFrom: 100, nTo: 1600, dp: 0 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 })
      ]
    },
    mc3: {
      title: 'Sampling Spread, Lucky Runs and Trust',
      goal: 'Read the spread of repeated relative frequencies and explain why one run can mislead.',
      predict: {
        prompt: 'One short run gives an estimate very close to π. What is the most reasonable conclusion?',
        options: [
          { text: 'It could be luck; repeat the run at the same and larger sizes to judge trust', ok: true, feedback: 'Yes: one run close to π might be lucky. Repeated runs show the real spread.' },
          { text: 'The method is proven to be exact', feedback: 'One short run cannot prove exactness; random variation can land near π by chance.' },
          { text: 'π must equal that estimate exactly', feedback: 'An estimate is not the true value. More runs and larger samples are needed.' },
          { text: 'The seed was special, so the result is more reliable', feedback: 'A seed only fixes which random sample you get. It does not make the estimate more accurate.' }
        ]
      },
      observe: {
        intro: 'Five seeded runs show how estimates spread and then tighten as n grows.',
        steps: [
          { caption: 'After 20 throws the five estimates span ' + V.gap20 + ', from ' + V.min20 + ' up to ' + V.max20 + '.' },
          { caption: 'At 100 darts the spread is ' + V.gap100 + '. One run can sit near π while another is well away.' },
          { caption: 'At 400 darts the spread is ' + V.gap400 + ', from ' + V.min400 + ' to ' + V.max400 + '.' },
          { caption: 'The seed that looked lucky at 20 darts is not guaranteed to look best at 400 darts.' },
          { caption: 'Trust the method when repeated large runs agree closely, not when one run happens to hit π.' }
        ]
      },
      explain: [
        { type: 'p', text: 'A relative frequency is a random variable: different seeds give different hit shares. The spread of repeated estimates tells you how precise the method is at that sample size.' },
        { type: 'formula', text: 'Repeated runs → distribution of estimates        larger n → smaller spread' },
        { type: 'p', text: 'A single estimate near π is weak evidence because luck can put one path close to the target. A single estimate far from π is also possible. Look at several runs and their spread.' },
        { type: 'example', label: 'Worked example', lines: [
          'Five runs at 20 darts: spread ' + V.gap20 + '.',
          'Five runs at 100 darts: spread ' + V.gap100 + '; the seeded run gives ' + V.est100 + ' (' + V.relFreq100 + ' hits).',
          'Five runs at 400 darts: spread ' + V.gap400 + '; the seeded run gives ' + V.est400 + ' (' + V.relFreq400 + ' hits).',
          'Compare the spread at 400 darts with the typical margin ' + V.half400 + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A run close to π can be lucky. A run far from π can be unlucky. One estimate is not proof of accuracy; repeated runs show the spread.' },
      check: {
        prompt: 'Run A uses 50 darts and gives 3.20. Run B uses 800 darts and gives 3.12. Which judgement is best?',
        options: [
          { text: 'Run B is more trustworthy because its larger sample has a smaller spread', correct: true, feedback: 'Yes: 800 darts has a much narrower spread than 50 darts.' },
          { text: 'Run A is better because 3.20 is closer to 3.2 than 3.12 is to π', feedback: '3.20 is not closer to π than 3.12 is, and sample size controls trust.' },
          { text: 'Both runs are equally reliable because both use fair darts', feedback: 'Fair darts do not remove sample-size differences. Larger samples are more reliable.' },
          { text: 'Neither run is useful without conditioning on y < x', feedback: 'Conditioning is a separate probability question; it is not needed to compare run sizes.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&stream=1&from=mc-guide',
        label: 'Launch Live Stream in the Lab',
        hint: 'Stream 400 darts, note the estimate, reset with a new seed and compare the two paths.',
        experiment: 'Dartboard π → Live stream → Seed change → Reset → Live stream again.'
      },
      mathFacts: [
        mcFact('mc-pi-estimate', { inside: S[100].inside, total: 100, dp: 3 }),
        mcFact('mc-pi-estimate', { inside: S[400].inside, total: 400, dp: 3 }),
        mcFact('freq-percent', { k: S[100].inside, n: 100, dp: 1 }),
        mcFact('freq-percent', { k: S[400].inside, n: 400, dp: 1 })
      ]
    },
    mc4: {
      title: 'Bias, Coverage and Model Assumptions',
      goal: 'Separate bias (systematic error) from chance and check sampling assumptions.',
      predict: {
        prompt: 'A simulation samples only the bottom-left 0.55 × 0.55 patch of the unit square. Every point in that patch is inside the quarter circle. What happens as n grows?',
        options: [
          { text: 'The estimate tends to 4, so it is biased', ok: true, feedback: 'Yes: the hit share tends to 1, so 4 × 1 = 4, not π.' },
          { text: 'The estimate tends to π because n grows', feedback: 'Large n removes random wobble, but missing regions bias the hit share.' },
          { text: 'The estimate tends to π/4', feedback: 'That is the true hit probability in the whole square. In the corner patch the hit share is 1.' },
          { text: 'The estimate has no limit', feedback: 'The hit share settles at 1, so the estimate settles at 4.' }
        ]
      },
      observe: {
        intro: 'Four experiments contrast a fair sample with biased coverage, a tiny sample and a wrong shape model.',
        steps: [
          { caption: 'Fair sample: 400 uniform darts give ' + V.in400 + ' hits, estimate ' + V.est400 + '.' },
          { caption: 'Restricted coverage: the 0.55 × 0.55 patch covers ' + V.coverShare + ' of the square and every dart is inside, so 4 × 1 = ' + V.coverEst + '.' },
          { caption: 'Bias of the restricted patch: ' + V.coverEst + ' − π ≈ ' + V.coverBias + '; it does not shrink as n grows.' },
          { caption: 'Tiny fair sample: 8 darts give ' + V.tinyInside + ' hits and estimate ' + V.tinyEst + '. This is chance error, not bias.' },
          { caption: 'Wrong shape model: multiplying by 2 gives ' + V.wrongEst + ', settling near ' + V.wrongLimit + ' instead of π.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Bias and variability are different. Bias is a systematic offset that remains even with huge samples. Variability is the random wobble that shrinks as n grows. Poor coverage and wrong models cause bias; a small fair sample causes variability.' },
        { type: 'formula', text: 'Estimated value = truth + bias + random wobble        larger n shrinks random wobble, not bias' },
        { type: 'p', text: 'Conditional probability also needs the right conditioning region. Sampling only the corner patch changes the conditional probability from π/4 to 1, because every sampled point is inside the circle.' },
        { type: 'example', label: 'Worked example', lines: [
          'Patch area: 0.55 × 0.55 = ' + V.coverShare + ', but hit share = 1, so π̂ = ' + V.coverEst + '.',
          'Bias of that patch: ' + V.coverEst + ' − π ≈ ' + V.coverBias + '.',
          'Tiny fair sample: ' + V.tinyInside + ' of 8 hits gives ' + V.tinyEst + '; more fair darts reduce this wobble.',
          'Triangle model: multiplier 2 gives ' + V.wrongEst + ', tending to ' + V.wrongLimit + '.'
        ] }
      ],
      trap: { label: 'Common trap', text: 'A huge sample only shrinks random wobble. It cannot remove bias caused by poor coverage or a wrong model.' },
      check: {
        prompt: 'A simulation samples only the bottom-left 0.55 × 0.55 patch. Every sampled point is inside the quarter circle. As n → ∞, what does 4 × hits ÷ n tend to?',
        options: [
          { text: '4', correct: true, feedback: 'Yes: the hit share tends to 1, so 4 × 1 = 4.' },
          { text: 'π', feedback: 'π is the target only when the whole square is sampled fairly.' },
          { text: 'π/4', feedback: 'π/4 is the hit share in the whole square, not in a patch where every point hits.' },
          { text: '2', feedback: '2 would come from a triangle multiplier, not from a patch with hit share 1.' }
        ]
      },
      launch: {
        href: './montecarlo.html?mode=dartboard&run=10000&scale=log&from=mc-guide',
        label: 'Launch 10,000 Fair Darts',
        hint: 'Check that fair uniform darts settle near π ≈ ' + V.pi + ', unlike the biased corner patch at ' + V.coverEst + '.',
        experiment: 'Dartboard π → 10,000 darts → Log X → inspect the error and 95% guide.'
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
