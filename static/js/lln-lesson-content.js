/* LLN lln-lesson-content.js - UK-English lesson content for 4 LLN lessons x 5 curriculum levels.
   Every level rewrites prose, vocabulary, notation, formulas, worked examples, animation captions,
   predict/check questions and playground launch hints. English-only content (rendered inside lang="en" dir="ltr").
   mathFacts lists numeric claims in the lesson copy so tests can verify them independently. */

export const LESSON_META = [
  { id: 'lesson1', num: 1, title: 'Probability & Relative Frequency' },
  { id: 'lesson2', num: 2, title: 'Small-Sample Noise & Dilution' },
  { id: 'lesson3', num: 3, title: "Gambler's Fallacy vs Independence" },
  { id: 'lesson4', num: 4, title: 'The 95% Band, Fairness & Convergence' }
];

export const LLN_LESSONS = {
  'ks3': {
    lesson1: {
      title: 'Probability and Relative Frequency',
      goal: 'Read probability on the 0–1 scale, list equally likely outcomes and estimate relative frequency.',
      predict: {
        prompt: 'A fair coin has landed Heads 4 times in a row. What is the chance of Heads on the next flip?',
        options: [
          { text: '1/2 — a fair coin stays 50/50 on every flip.', ok: true, feedback: 'Yes: each flip has two equally likely faces, so the chance stays 1/2.' },
          { text: '1 — Heads is on a run.', feedback: 'A run does not make the next flip certain.' },
          { text: '1/4 — the chance is shrinking.', feedback: 'The coin has no memory, so the chance does not shrink.' },
          { text: '0 — Tails must come next.', feedback: 'Nothing forces Tails to come next.' }
        ]
      },
      observe: {
        intro: 'Step through the 0–1 scale, a 10-flip experiment and the expected count.',
        steps: [
          { caption: 'Start: a fair coin has 2 equally likely outcomes, Heads and Tails. P(Heads) = 1/2.' },
          { caption: 'Flip 10 times: 6 Heads gives relative frequency 6/10 = 60%.' },
          { caption: 'Expected Heads in 10 flips = 10 × 1/2 = 5. Real flips can land above or below 5.' },
          { caption: 'On the 0–1 scale: 0 is impossible, 1/2 is an even chance and 1 is certain.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Probability measures how likely an event is. For equally likely outcomes, P(event) = number of matching outcomes ÷ total number of outcomes. Every probability sits between 0 and 1: 0 means impossible and 1 means certain.' },
        { type: 'formula', text: 'P(event) = favourable outcomes ÷ all equally likely outcomes        0 ≤ P ≤ 1' },
        { type: 'p', text: 'Relative frequency uses real data: relative frequency = successes ÷ trials. On a fair coin the relative frequency usually moves closer to 1/2 as the number of flips grows.' },
        { type: 'example', label: 'Worked example', lines: [
          'A fair six-sided die is rolled 60 times. Expected number of sixes = 60 × 1/6 = 10.',
          'In one experiment, 60 rolls give 13 sixes: relative frequency = 13/60 ≈ 21.7%.',
          '13 is close to the expected 10, so the die looks fair.'
        ] },
        { type: 'p', text: 'Probability predicts what should happen; relative frequency records what did happen.' }
      ],
      trap: { label: 'Common trap', text: 'A short run does not have to match the probability. 4 flips can show 3 Heads (75%), and that is still normal for a fair coin.' },
      check: {
        prompt: 'A fair spinner has 8 equal sectors: 3 Red and 5 Blue. What is P(Red)?',
        options: [
          { text: '3/8', correct: true, feedback: 'Yes: 3 Red sectors out of 8 equal sectors.' },
          { text: '5/8', feedback: 'That is P(Blue): count the Red sectors, not Blue.' },
          { text: '3/5', feedback: 'The denominator is all 8 sectors, not just Blue.' },
          { text: '1/3', feedback: 'Divide Red sectors by all sectors: 3 ÷ 8.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&spin=10',
        label: 'Launch Fair coin: Quick flip ×10',
        hint: 'Flip ×10: watch the share jump away from 50%.',
        experiment: 'Fair coin → Quick flip ×10.'
      },
      mathFacts: [
        { type: 'prob-frac', num: 1, den: 2, display: '1/2' },
        { type: 'prob-percent', num: 3, den: 5, display: '60%' },
        { type: 'expected-count', num: 1, den: 6, n: 60, dp: 0, display: '10' },
        { type: 'freq-percent', k: 13, n: 60, dp: 1, display: '21.7%' },
        { type: 'prob-frac', num: 3, den: 8, display: '3/8' }
      ]
    },
    lesson2: {
      title: 'Small Samples Jump Around',
      goal: 'See why one extra result moves a small sample far more than a large one.',
      predict: {
        prompt: 'You flip a fair coin 4 times and get 3 Heads (75%). What happens if you flip 996 more times, splitting exactly 50/50?',
        options: [
          { text: 'It finishes near 50%: the extra 996 flips dilute the surplus.', ok: true, feedback: 'Yes: 495 more Heads gives 498 Heads in 1,000 flips: 49.8%.' },
          { text: 'It finishes near 75%: early luck stays in charge.', feedback: 'New flips add to the total, so the early share fades.' },
          { text: 'It finishes above 75%: the coin must repay Heads.', feedback: 'Coins do not repay; new flips simply dilute the lead.' },
          { text: 'It finishes near 25%: Tails catches up.', feedback: 'Tails does not catch up; the share moves towards 50%.' }
        ]
      },
      observe: {
        intro: 'Compare one extra Head at n = 4 and n = 400, then dilute 8 Heads in 10 flips.',
        steps: [
          { caption: 'n = 4 flips: one extra Head adds 1/4 = 25 percentage points.' },
          { caption: 'n = 400 flips: one extra Head adds only 1/400 = 0.25 percentage points.' },
          { caption: 'Start with 8 Heads in 10 flips: the share is 80%.' },
          { caption: 'Add 990 fair flips (495 Heads): 503/1,000 = 50.3%. The surplus was diluted, not repaid.' }
        ]
      },
      explain: [
        { type: 'p', text: 'One result carries weight 1/n. When n = 4, a single flip moves the share by 25 percentage points. When n = 400, a single flip moves it by just 0.25 percentage points. Small samples jump; large samples move in small steps.' },
        { type: 'formula', text: 'One extra success moves the share by 100 ÷ n percentage points        50.3% = 503 ÷ 1,000' },
        { type: 'p', text: 'Dilution, not repayment: 8 Heads in 10 flips is 80%. If the next 990 flips split exactly 50/50, they add 495 Heads. The total becomes 503 Heads in 1,000 flips: 50.3%.' },
        { type: 'example', label: 'Worked example', lines: [
          'After 4 flips, one extra Head moves the share by 100 ÷ 4 = 25 percentage points.',
          'After 400 flips, one extra Head moves the share by 100 ÷ 400 = 0.25 percentage points.',
          '8 Heads in 10 flips, then 495 Heads in 990 flips: (8 + 495) ÷ 1,000 = 50.3%.'
        ] },
        { type: 'p', text: 'The early surplus did not disappear. The 3 extra Heads are still there, but 990 new flips make them tiny compared with the total.' }
      ],
      trap: { label: 'Common trap', text: 'Do not expect a fair coin to cancel an early lead. It dilutes the lead with new flips.' },
      check: {
        prompt: 'A fair coin gives 9 Heads in 10 flips. If the next 90 flips are exactly 50/50, what is the overall percentage of Heads?',
        options: [
          { text: '54%: (9 + 45) ÷ 100 = 54%', correct: true, feedback: 'Yes: 9 + 45 = 54 Heads in 100 flips.' },
          { text: '90%: the early share continues', feedback: 'The 90 new flips join the total, so the share falls.' },
          { text: '50%: the coin must repay the 4 extra Heads exactly', feedback: 'Repayment is not needed; the surplus is diluted to 54%.' },
          { text: '45%: Tails catches up', feedback: 'The share moves towards 50%, not below it.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Watch the jagged start flatten as n grows.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'extra-pp', n: 4, dp: 0, display: '25' },
        { type: 'extra-pp', n: 400, dp: 2, display: '0.25' },
        { type: 'dilution-pct', h1: 8, n1: 10, h2: 495, n2: 990, dp: 1, display: '50.3%' },
        { type: 'dilution-pct', h1: 9, n1: 10, h2: 45, n2: 90, dp: 0, display: '54%' }
      ]
    },
    lesson3: {
      title: 'Coins and Wheels Have No Memory',
      goal: 'Explain why independent trials keep the same probability, however long a run looks.',
      predict: {
        prompt: 'A fair coin has landed Heads 5 times in a row. What is P(Heads) on the next flip?',
        options: [
          { text: '1/2', ok: true, feedback: 'Yes: the coin has two equal faces and no memory.' },
          { text: '1/64', feedback: '1/64 is the chance of five Heads in a row, not the next flip.' },
          { text: 'Less than 1/2', feedback: 'A run does not push the chance down.' },
          { text: 'More than 1/2', feedback: 'A run does not push the chance up.' }
        ]
      },
      observe: {
        intro: 'Watch a 5-Heads run, reset the coin and compare it with a 20% wheel.',
        steps: [
          { caption: 'Five flips, five Heads: the chance of this exact run was (1/2)^5 = 1/32.' },
          { caption: 'Next flip: the coin still has 2 faces, 1 Head. P(Heads) is still 1/2.' },
          { caption: 'A wheel that wins 20% of the time still wins 20% after 6 losses.' },
          { caption: 'Reset: with replacement, every trial starts from the same chances. Runs are coincidence, not debt.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Independent trials do not affect each other. A coin has no memory of past flips, so after 5 Heads the next flip is still one Head out of two equal faces: 1/2. The same is true for a fair die (1/6 for a six) or a spinner.' },
        { type: 'formula', text: 'Independent trials: P(A then B) = P(A) × P(B)        P(next Heads after 5 Heads) = 1/2' },
        { type: 'p', text: 'Wanting Tails because “it is due” is the gambler’s fallacy. The wheel does not pay back losses. Over many spins the overall share settles near 20% because new spins dilute the past, not because the wheel remembers.' },
        { type: 'example', label: 'Worked example', lines: [
          'Five Heads in a row has probability (1/2)^5 = 1/32.',
          'That is unusual, but the next flip is still 1/2 for Heads.',
          'A wheel that wins 20% of the time is still at 20% on the next spin after 6 losses.'
        ] },
        { type: 'p', text: 'Check whether the situation is with or without replacement. Sampling without replacement is the one case where earlier results change the next chance.' }
      ],
      trap: { label: 'Common trap', text: 'A run of Heads or losses does not create a debt. Only sampling without replacement changes later probabilities.' },
      check: {
        prompt: 'A fair die has rolled no 6 for 8 rolls. What is P(6) on the next roll?',
        options: [
          { text: '1/6', correct: true, feedback: 'Yes: each roll still has one 6 out of six faces.' },
          { text: '1/3', feedback: 'The chance does not double after a run of misses.' },
          { text: '1/2', feedback: 'The die has no memory, so the chance stays 1/6.' },
          { text: '1/36', feedback: '1/36 is the chance of two sixes in a row, not the next roll.' }
        ]
      },
      launch: {
        href: './playground.html?preset=biased&spin=50',
        label: 'Launch Biased Coin: Quick flip ×50',
        hint: 'Spin ×50 and look for streaks: the wheel still has no memory.',
        experiment: 'Biased Coin → Quick flip ×50.'
      },
      mathFacts: [
        { type: 'prob-frac', num: 1, den: 32, display: '1/32' },
        { type: 'prob-frac', num: 1, den: 6, display: '1/6' },
        { type: 'prob-percent', num: 1, den: 5, display: '20%' }
      ]
    },
    lesson4: {
      title: 'The 95% Band: Normal Luck',
      goal: 'Read a 95% band and see why it narrows as n grows.',
      predict: {
        prompt: 'A fair coin is flipped 10 times. Which range is a reasonable “normal luck” band for the share of Heads?',
        options: [
          { text: 'About 20% to 80%, wide because n = 10 is small.', ok: true, feedback: 'Yes: at n = 10 the 95% band is 20% to 80%.' },
          { text: 'About 49% to 51%.', feedback: 'That is the band for about 10,000 flips, not 10.' },
          { text: 'Exactly 50% every time.', feedback: 'Random variation makes an exact 50% share unlikely.' },
          { text: '0% to 25%.', feedback: 'The band is centred on 50%.' }
        ]
      },
      observe: {
        intro: 'Follow the 95% band as n grows from 10 to 10,000.',
        steps: [
          { caption: 'n = 10: the 95% band runs from 20% to 80%. Very wide for normal luck.' },
          { caption: 'n = 100: the band is 40.2% to 59.8%.' },
          { caption: 'n = 1,000: the band narrows to 46.9% to 53.1%.' },
          { caption: 'n = 10,000: the band is 49% to 51%. Many runs settle inside.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The shaded 95% band shows where the experimental share should land in about 95 out of 100 runs, if the spinner or coin is fair. It is wide for small n and narrows as n grows.' },
        { type: 'formula', text: '95% band for a fair coin: 20% to 80% at n = 10        49% to 51% at n = 10,000' },
        { type: 'p', text: 'A result inside the band is normal luck. A result outside the band is unusual, but it can still happen about 5 times in 100 runs. One amber row is not proof of a broken wheel.' },
        { type: 'example', label: 'Worked example', lines: [
          'At n = 10 the band is 20% to 80%: 7 Heads (70%) is inside.',
          'At n = 100 the band is 40.2% to 59.8%: 65 Heads (65%) is outside.',
          'At n = 10,000 the band is 49% to 51%: even small gaps look unusual.'
        ] },
        { type: 'p', text: 'Multiply n by 4 and the band halves: 10 → 100 makes the band roughly 3 times narrower, and 100 → 10,000 makes it 10 times narrower.' }
      ],
      trap: { label: 'Common trap', text: '95% is not a promise. About 1 run in 20 lands outside the band even when nothing is wrong.' },
      check: {
        prompt: 'At n = 100 the 95% band for a fair coin is 40.2% to 59.8%. Which result is outside the band?',
        options: [
          { text: '65 Heads (65%)', correct: true, feedback: 'Yes: 65% is above 59.8%, so it is outside.' },
          { text: '45 Heads (45%)', feedback: '45% is inside the band.' },
          { text: '50 Heads (50%)', feedback: '50% is the centre of the band.' },
          { text: '58 Heads (58%)', feedback: '58% is just inside the upper edge.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Read the band at n = 10 and n = 100: it narrows quickly.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'band-exact', n: 10, pNum: 1, pDen: 2, display: '20% to 80%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 100, z: 1.96, dp: 1, display: '40.2% to 59.8%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 1000, z: 1.96, dp: 1, display: '46.9% to 53.1%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 10000, z: 1.96, dp: 1, display: '49% to 51%' }
      ]
    }
  },
  'gcse-f': {
    lesson1: {
      title: 'Experimental and Theoretical Probability',
      goal: 'Compare experimental and theoretical probability, and compute expected frequency n × p.',
      predict: {
        prompt: 'A spinner shows Red 28 times in 40 spins (70%). The theoretical probability is 50%. Which statement is best?',
        options: [
          { text: 'The experimental probability is 70%; more spins should bring it closer to 50%.', ok: true, feedback: 'Yes: 40 spins are noisy; more spins reduce the gap.' },
          { text: 'The theoretical probability has changed to 70%.', feedback: 'Theoretical probability stays fixed at 50%.' },
          { text: 'The spinner is definitely biased.', feedback: 'One small experiment is weak evidence.' },
          { text: 'The next spin must be Blue to catch up.', feedback: 'Spins are independent: no catching up.' }
        ]
      },
      observe: {
        intro: 'Compare the theoretical 25%, a 10-spin experiment and the expected count in 80 spins.',
        steps: [
          { caption: 'Theoretical probability: P(Red) = 1/4 = 25% for a fair 4-colour spinner.' },
          { caption: 'Experimental probability after 10 spins: 4 Red gives 4/10 = 40%.' },
          { caption: 'Expected frequency in 80 spins: 80 × 1/4 = 20 Red.' },
          { caption: 'After 1,000 spins the experimental share settles close to 25%.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Theoretical probability comes from equally likely outcomes, such as P(Red) = 1/4 = 25% on a fair 4-colour spinner. Experimental probability comes from data: successes ÷ trials.' },
        { type: 'formula', text: 'Experimental probability = successes ÷ trials        Expected frequency = n × p' },
        { type: 'p', text: 'Expected frequency tells you what to expect on average over many repeats. It is not a guarantee for one experiment: the actual count can be above or below it.' },
        { type: 'example', label: 'Worked example', lines: [
          'A fair die is rolled 300 times. Expected sixes = 300 × 1/6 = 50.',
          'One experiment gives 58 sixes: experimental probability = 58/300 ≈ 19.3%.',
          '58 is reasonably close to the expected 50, so the die is consistent with being fair.'
        ] },
        { type: 'p', text: 'As the number of trials grows, the experimental probability usually gets closer to the theoretical probability.' }
      ],
      trap: { label: 'Common trap', text: 'Expected does not mean guaranteed. A run of 300 rolls can give 58 sixes and still be fair.' },
      check: {
        prompt: 'A biased coin lands Heads 36 times in 60 flips. What is the experimental probability as a percentage?',
        options: [
          { text: '60%', correct: true, feedback: 'Yes: 36 ÷ 60 = 0.6 = 60%.' },
          { text: '40%', feedback: 'That is the share of Tails.' },
          { text: '50%', feedback: 'That is the theoretical value for a fair coin, not this experiment.' },
          { text: '36%', feedback: 'Divide by the 60 trials, not keep 36 as a percentage.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&spin=100',
        label: 'Launch Fair coin: Quick flip ×100',
        hint: 'Flip ×100, then ×1,000 and compare the share with 50%.',
        experiment: 'Fair coin → Quick flip ×100, then ×1,000.'
      },
      mathFacts: [
        { type: 'prob-percent', num: 1, den: 4, display: '25%' },
        { type: 'prob-percent', num: 4, den: 10, display: '40%' },
        { type: 'expected-count', num: 1, den: 4, n: 80, dp: 0, display: '20' },
        { type: 'expected-count', num: 1, den: 6, n: 300, dp: 0, display: '50' },
        { type: 'freq-percent', k: 58, n: 300, dp: 1, display: '19.3%' },
        { type: 'freq-percent', k: 36, n: 60, dp: 0, display: '60%' }
      ]
    },
    lesson2: {
      title: 'Expected Frequency and Sampling',
      goal: 'Use expected frequency n × p and judge whether a result is surprising.',
      predict: {
        prompt: 'A fair die is rolled 60 times. How many sixes do you expect?',
        options: [
          { text: '10', ok: true, feedback: 'Yes: 60 × 1/6 = 10.' },
          { text: '6', feedback: 'Divide by the 6 faces after multiplying: 60 × 1/6 = 10.' },
          { text: '60', feedback: 'That is the number of rolls, not the expected sixes.' },
          { text: '1', feedback: 'That is the probability of one six, not a count.' }
        ]
      },
      observe: {
        intro: 'Compare the expected count with two real runs, then scale up to 600 rolls.',
        steps: [
          { caption: 'n = 60, p = 1/6: expected sixes = 60 × 1/6 = 10.' },
          { caption: 'A real run gives 7 sixes: the experimental share is 7/60 ≈ 11.7%.' },
          { caption: 'Another run gives 14 sixes: 14/60 ≈ 23.3%. Both runs are plausible.' },
          { caption: 'More trials: expected sixes in 600 rolls = 100, and the share lands closer to 16.7%.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Expected frequency = number of trials × probability. It is the average count over many repeats, so one run can land above or below it. Typical gaps shrink as the number of trials grows.' },
        { type: 'formula', text: 'Expected frequency = n × p        Relative frequency = successes ÷ trials' },
        { type: 'p', text: 'A trustworthy estimate needs a large sample that represents the whole group. A big sample from one narrow group is still biased.' },
        { type: 'example', label: 'Worked example', lines: [
          'A game is won with probability 3/8. In 240 plays: expected wins = 240 × 3/8 = 90.',
          'One season gives 84 wins: 84/240 = 35%, close to the theoretical 37.5%.',
          'A poll of only 8 people is not representative of a town.'
        ] },
        { type: 'p', text: 'Use the expected count to judge whether a result is surprising, not to insist that it must happen.' }
      ],
      trap: { label: 'Common trap', text: 'A big sample from the wrong group is still biased. Size and representativeness both matter.' },
      check: {
        prompt: 'A spinner lands on Red with probability 0.3. It is spun 250 times. What is the expected number of Red results?',
        options: [
          { text: '75', correct: true, feedback: 'Yes: 250 × 0.3 = 75.' },
          { text: '30', feedback: 'That is 0.3 × 100, not 0.3 × 250.' },
          { text: '83', feedback: 'Multiply 250 by 0.3 exactly.' },
          { text: '250', feedback: 'That is the number of spins.' }
        ]
      },
      launch: {
        href: './playground.html?preset=die&spin=60',
        label: 'Launch Fair die: Quick flip ×60',
        hint: 'Roll ×60 and compare the sixes with the expected 10.',
        experiment: 'Fair die → Quick flip ×60.'
      },
      mathFacts: [
        { type: 'expected-count', num: 1, den: 6, n: 60, dp: 0, display: '10' },
        { type: 'freq-percent', k: 7, n: 60, dp: 1, display: '11.7%' },
        { type: 'freq-percent', k: 14, n: 60, dp: 1, display: '23.3%' },
        { type: 'expected-count', num: 1, den: 6, n: 600, dp: 0, display: '100' },
        { type: 'prob-percent', num: 1, den: 6, dp: 1, display: '16.7%' },
        { type: 'expected-count', num: 3, den: 8, n: 240, dp: 0, display: '90' },
        { type: 'freq-percent', k: 84, n: 240, dp: 0, display: '35%' },
        { type: 'expected-count', num: 3, den: 10, n: 250, dp: 0, display: '75' }
      ]
    },
    lesson3: {
      title: 'Reliability, Fairness and Sample Size',
      goal: 'Decide which evidence is trustworthy and what a fair result looks like.',
      predict: {
        prompt: 'One student gets 6 Heads in 10 flips. Another gets 54 Heads in 100 flips. Whose 50/50 claim is better supported?',
        options: [
          { text: 'The 100-flip student: bigger samples are more reliable.', ok: true, feedback: 'Yes: 100 flips reduce random variation.' },
          { text: 'The 10-flip student: 60% is stronger evidence.', feedback: '10 flips are too noisy to be strong evidence.' },
          { text: 'Both are equally strong.', feedback: 'Sample size decides reliability.' },
          { text: 'Neither says anything about the coin.', feedback: 'Both give evidence, but the larger sample is stronger.' }
        ]
      },
      observe: {
        intro: 'Compare 10 flips with 100 flips, then check fairness and sample bias.',
        steps: [
          { caption: 'n = 10: 6 Heads = 60%. Random noise can easily move the share by 10 points.' },
          { caption: 'n = 100: 54 Heads = 54%. The 95% band is 40.2% to 59.8%.' },
          { caption: 'Fair test: 60 rolls, each face between 7 and 13 times. Normal variation.' },
          { caption: 'Biased sample: asking only a chess club about sport gives a skewed picture.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Large samples give more reliable estimates than small ones because random variation matters less. A single lucky run in 10 flips can move the percentage by 10 points, while 100 flips move it much less.' },
        { type: 'formula', text: '95% band for a fair coin at n = 100: 40.2% to 59.8%        Expected frequency = n × p' },
        { type: 'p', text: 'Fairness means the results look like normal variation around the expected counts. Do not call a die unfair because one face appears 13 times in 60 rolls, and do not trust a large sample taken from one narrow group.' },
        { type: 'example', label: 'Worked example', lines: [
          'A fair die is rolled 60 times: expected 10 of each face.',
          'Counts between 7 and 13 are normal variation for a fair die.',
          'A survey of one club is biased even if it asks 200 members.'
        ] },
        { type: 'p', text: 'Ask two questions about any claim: how big was the sample, and was it representative?' }
      ],
      trap: { label: 'Common trap', text: 'Do not call a die unfair just because one face appears 13 times in 60 rolls; and do not trust a large sample from one narrow group.' },
      check: {
        prompt: 'A coin is flipped 50 times and gives 32 Heads (64%). Is this strong evidence of bias?',
        options: [
          { text: 'No: 32 Heads in 50 flips is unusual but plausible for a fair coin; it is not strong evidence of bias.', correct: true, feedback: 'Correct: 64% sits just outside the 95% band (36.1% to 63.9%). About 3 in 100 fair runs give 32 or more Heads (about 6 in 100 are this far from 25 in either direction), so this is not strong evidence of bias.' },
          { text: 'Yes: 64% is far above 50%.', feedback: 'A 50-flip sample is still noisy: 64% is not strong evidence.' },
          { text: 'Yes: a fair coin must give 25 Heads.', feedback: 'Expectation is 25, but counts vary around it.' },
          { text: 'No: coin flips can never show bias.', feedback: 'Enough flips can show bias; 50 is just not enough here.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Compare a 10-flip run with a 1,000-flip run on the same chart.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'prob-percent', num: 6, den: 10, display: '60%' },
        { type: 'prob-percent', num: 54, den: 100, display: '54%' },
        { type: 'freq-percent', k: 32, n: 50, display: '64%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 100, z: 1.96, dp: 1, display: '40.2% to 59.8%' }
      ]
    },
    lesson4: {
      title: 'Sampling Bands and Normal Luck',
      goal: 'Use the 95% band to decide whether a result is unusual.',
      predict: {
        prompt: 'The 95% band for n = 100 is 40.2% to 59.8%. A run gives 62 Heads. What does that mean?',
        options: [
          { text: 'It is outside the band: unusual, though about 1 run in 20 falls outside by chance.', ok: true, feedback: 'Yes: 62% is above 59.8%, so collect more data before doubting fairness.' },
          { text: 'The coin is definitely broken.', feedback: 'Outside the band is unusual, not proof.' },
          { text: 'The band must be wrong.', feedback: 'The band is calculated from p and n; one outside result does not break it.' },
          { text: 'It is inside the band.', feedback: '62% is above the upper edge of 59.8%.' }
        ]
      },
      observe: {
        intro: 'Watch the band narrow as n grows from 25 to 400.',
        steps: [
          { caption: 'n = 25: 95% band 30.4% to 69.6%.' },
          { caption: 'n = 100: 95% band 40.2% to 59.8%.' },
          { caption: 'n = 400: 95% band 45.1% to 54.9%.' },
          { caption: 'Quadrupling n halves the band width; outside results stay possible about 5% of the time.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The 95% band shows where the experimental share should land in about 95 out of 100 runs when the true probability is p. It is centred on p and is wider for small n.' },
        { type: 'formula', text: '95% band = p ± 1.96 × √(p(1 − p)/n)        Width ∝ 1/√n' },
        { type: 'p', text: 'A result outside the band is unusual, but it still happens about 5 times in 100 fair runs. Treat it as a reason to collect more data, not as proof that the spinner is broken.' },
        { type: 'example', label: 'Worked example', lines: [
          'p = 1/2, n = 100: the 95% band is 40.2% to 59.8%.',
          'A result of 62% is outside the band, so it is unusual.',
          'At n = 400 the band narrows to 45.1% to 54.9%.'
        ] },
        { type: 'p', text: 'The formula uses the standard error; multiplying n by 4 halves the margin because √n doubles.' }
      ],
      trap: { label: 'Common trap', text: 'An outside result is a signal to collect more data, not proof of a broken wheel.' },
      check: {
        prompt: 'A fair coin is flipped 400 times. Which 95% band is correct?',
        options: [
          { text: '45.1% to 54.9%', correct: true, feedback: 'Yes: the band at n = 400 is 45.1% to 54.9%.' },
          { text: '30.4% to 69.6%', feedback: 'That is the band for n = 25.' },
          { text: '40.2% to 59.8%', feedback: 'That is the band for n = 100.' },
          { text: '49% to 51%', feedback: 'That is the band for n = 10,000.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Read the band at n = 100 and n = 400: four times the trials halves the width.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'band-normal', pNum: 1, pDen: 2, n: 25, z: 1.96, dp: 1, display: '30.4% to 69.6%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 100, z: 1.96, dp: 1, display: '40.2% to 59.8%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 400, z: 1.96, dp: 1, display: '45.1% to 54.9%' }
      ]
    }
  },
  'gcse-h': {
    lesson1: {
      title: 'Set Notation, Conditional Probability and Independence',
      goal: 'Use P(A ∩ B), P(A ∪ B), P(A | B) and the independence test P(A ∩ B) = P(A) × P(B).',
      predict: {
        prompt: 'P(A) = 1/2, P(B) = 1/3 and A, B are independent. What is P(A ∩ B)?',
        options: [
          { text: '1/6', ok: true, feedback: 'Yes: for independent events P(A ∩ B) = 1/2 × 1/3 = 1/6.' },
          { text: '5/6', feedback: 'That is P(A ∪ B) = 1/2 + 1/3 − 1/6, not the intersection.' },
          { text: '2/5', feedback: 'Add fractions with a common denominator, do not add tops and bottoms.' },
          { text: '1/2', feedback: 'P(A ∩ B) is smaller than P(A) when B is not certain.' }
        ]
      },
      observe: {
        intro: 'Step through the intersection, the union, a conditional probability and the independence test.',
        steps: [
          { caption: 'P(A) = 1/2, P(B) = 1/3, independent: P(A ∩ B) = 1/2 × 1/3 = 1/6.' },
          { caption: 'P(A ∪ B) = 1/2 + 1/3 − 1/6 = 2/3. Subtract the overlap so it is not counted twice.' },
          { caption: 'Conditional probability restricts the sample space to B: P(A | B) = P(A ∩ B) ÷ P(B).' },
          { caption: 'Independence test: P(A ∩ B) equals P(A) × P(B) only when the events are independent.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Set notation describes events: A ∩ B means both events happen, A ∪ B means at least one happens, and A | B means A given that B has happened. Adding the two probabilities counts the overlap twice, so subtract P(A ∩ B).' },
        { type: 'formula', text: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)        P(A | B) = P(A ∩ B) ÷ P(B)        Independent: P(A ∩ B) = P(A) × P(B)' },
        { type: 'p', text: 'A conditional probability divides by the condition group after the bar. Use a two-way table or a Venn diagram to count the restricted group carefully, and test independence by comparing the product P(A) × P(B) with P(A ∩ B).' },
        { type: 'example', label: 'Worked example', lines: [
          'In a two-way table, 14 of 20 Year 10 students walk to school: P(Walk | Year 10) = 14/20 = 7/10.',
          'P(A) = 1/2, P(B) = 1/3 and P(A ∩ B) = 1/6 = 1/2 × 1/3, so A and B are independent.',
          'P(A) = 2/3, P(B) = 3/4, P(A ∩ B) = 1/3: P(A) × P(B) = 1/2 ≠ 1/3, so A and B are not independent.'
        ] },
        { type: 'p', text: 'Check independence with numbers every time: a small difference means the events are not independent, exactly as the definition requires.' }
      ],
      trap: { label: 'Common trap', text: 'P(A | B) is not P(B | A): divide by the condition group that comes after the bar.' },
      check: {
        prompt: 'In a two-way table, 12 of 20 boys like cats, and 30 people in total like cats. What is P(Boys | Cats)?',
        options: [
          { text: '12/30 = 2/5', correct: true, feedback: 'Yes: restrict to the 30 people who like cats; 12 of them are boys.' },
          { text: '12/20 = 3/5', feedback: 'That is P(Cats | Boys): divide by the 30 cat-lovers instead.' },
          { text: '18/30 = 3/5', feedback: '18 is the number of cat-lovers who are not boys.' },
          { text: '12/50 = 6/25', feedback: '50 is the whole group; the condition restricts us to 30.' }
        ]
      },
      launch: {
        href: './playground.html?preset=biased&stream=1&scale=log',
        label: 'Launch Biased Coin Live stream',
        hint: 'With Log X, watch the experimental share settle near the wheel’s true probability.',
        experiment: 'Biased Coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'prob-frac', num: 14, den: 20, display: '7/10' },
        { type: 'prob-frac', num: 1, den: 2, display: '1/2' },
        { type: 'prob-frac', num: 1, den: 3, display: '1/3' },
        { type: 'prob-frac', num: 1, den: 6, display: '1/6' },
        { type: 'prob-frac', num: 2, den: 3, display: '2/3' },
        { type: 'prob-frac', num: 12, den: 30, display: '2/5' }
      ]
    },
    lesson2: {
      title: 'Dilution, Expected Frequency and Without-Replacement Contrast',
      goal: 'Separate with-replacement independence from without-replacement dependence, and dilute early noise.',
      predict: {
        prompt: 'A bag has 6 red and 4 blue counters. You draw one red counter and do not replace it. What is P(red) on the second draw?',
        options: [
          { text: '5/9', ok: true, feedback: 'Yes: 5 red counters remain out of 9 counters in total.' },
          { text: '6/10', feedback: 'That would be right with replacement.' },
          { text: '1/2', feedback: 'Count what remains: 5 red out of 9.' },
          { text: '6/9', feedback: 'The red count drops too: it becomes 5, not 6.' }
        ]
      },
      observe: {
        intro: 'Dilute 8 Heads in 10 flips, then compare with- and without-replacement counters.',
        steps: [
          { caption: '8 Heads in 10 flips: 80%. The 3 extra Heads are not repaid.' },
          { caption: 'Add 990 fair flips: 503/1,000 = 50.3%. Dilution, not repayment.' },
          { caption: 'With replacement: after a red counter, P(red) stays 6/10.' },
          { caption: 'Without replacement: after a red counter, P(red) = 5/9 ≈ 55.6%.' }
        ]
      },
      explain: [
        { type: 'p', text: 'With replacement, trials are independent and the probability stays fixed. Without replacement, both the number of matching items and the total shrink, so later probabilities change. For 6 red and 4 blue, after a red is removed there are 5 red out of 9 left.' },
        { type: 'formula', text: 'Expected frequency = n × p        Without replacement: P(second red | first red) = (r − 1)/(n − 1)' },
        { type: 'p', text: 'For two draws without replacement, multiply along the branches: P(both red) = 6/10 × 5/9. With replacement the branches keep the same probability: 6/10 × 6/10.' },
        { type: 'example', label: 'Worked example', lines: [
          '6 red and 4 blue: P(both red) = 6/10 × 5/9 = 1/3.',
          'With replacement: P(both red) = 6/10 × 6/10 = 9/25.',
          '8 Heads in 10 flips, then 495 Heads in 990 flips: (8 + 495)/1,000 = 50.3%.'
        ] },
        { type: 'p', text: 'Early noise is diluted by new independent trials. It is not repaid: the 80% start became 50.3% because 990 new flips swamped the 3-Head surplus.' }
      ],
      trap: { label: 'Common trap', text: 'Removing a counter changes both the total and the colour count: without replacement is not independent.' },
      check: {
        prompt: 'A bag has 5 red and 3 blue counters. Two are drawn without replacement. What is P(both red)?',
        options: [
          { text: '5/14', correct: true, feedback: 'Yes: 5/8 × 4/7 = 20/56 = 5/14.' },
          { text: '25/64', feedback: 'That is the with-replacement answer: 5/8 × 5/8.' },
          { text: '5/8', feedback: 'That is only the first draw; multiply by 4/7 for the second.' },
          { text: '4/7', feedback: 'That is only the second draw given the first was red.' }
        ]
      },
      launch: {
        href: './playground.html?preset=biased&stream=1&mode=gap',
        label: 'Launch Biased Coin with Gap (pp)',
        hint: 'Gap (pp) shows the gap to the true probability shrinking unevenly.',
        experiment: 'Biased Coin → Live stream → Gap (pp).'
      },
      mathFacts: [
        { type: 'prob-frac', num: 5, den: 9, display: '5/9' },
        { type: 'prob-frac', num: 20, den: 56, display: '5/14' },
        { type: 'prob-frac', num: 30, den: 90, display: '1/3' },
        { type: 'prob-frac', num: 36, den: 100, display: '9/25' },
        { type: 'freq-percent', k: 5, n: 9, dp: 1, display: '55.6%' },
        { type: 'dilution-pct', h1: 8, n1: 10, h2: 495, n2: 990, dp: 1, display: '50.3%' }
      ]
    },
    lesson3: {
      title: 'Independence, Conditioning and Base Rates',
      goal: 'Use conditional probability, independence tests and base rates to judge claims.',
      predict: {
        prompt: 'A test is 90% sensitive with a 5% false positive rate, and 2% of people have the condition. A person tests positive. Are they more likely to have it than not?',
        options: [
          { text: 'No: most positives come from the larger unaffected group.', ok: true, feedback: 'Yes: the healthy majority creates more false positives than true positives here.' },
          { text: 'Yes: 90% sensitivity means a 90% chance of the condition.', feedback: 'That confuses P(Positive | Condition) with P(Condition | Positive).' },
          { text: 'Yes: a 5% false positive rate is small.', feedback: 'Compare 5% of the many healthy people with 90% of the few affected.' },
          { text: 'It is exactly 50/50.', feedback: 'The base rate decides; here the condition is too rare for 50/50.' }
        ]
      },
      observe: {
        intro: 'Compare runs with and without replacement, then split a population into condition and test results.',
        steps: [
          { caption: 'Five Heads in a row: the chance of this exact run is 1/32, but the next flip is still 1/2.' },
          { caption: 'Independent events: P(A ∩ B) = P(A) × P(B).' },
          { caption: 'Without replacement from 20 counters (10 H, 10 T): after 5 Heads, P(H) = 5/15 = 1/3.' },
          { caption: 'Base rates: 10,000 people, 1% affected, 95% detected and 5% false positives gives 95/590 ≈ 16.1%.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Runs feel special, but independent trials keep the same probability. If sampling is without replacement, the next probability depends on what is left: from 10 Heads and 10 Tails, after 5 Heads there are 5 Heads left out of 15.' },
        { type: 'formula', text: 'P(A | B) = P(A ∩ B) ÷ P(B)        Without replacement: P(next H | 5 Heads drawn) = 5/15 = 1/3' },
        { type: 'p', text: 'Conditional probability also explains medical tests. When a condition is rare, most positive tests come from the large healthy group, so P(condition | positive) can be low even when the test is accurate.' },
        { type: 'example', label: 'Worked example', lines: [
          'With replacement: P(Heads) stays 1/2 after any run.',
          'Without replacement (10 H, 10 T): after 5 Heads, 5/15 = 1/3.',
          'Rare condition: 100 affected of 10,000, 95 detected; 495 of 9,900 healthy falsely flagged: 95/590 ≈ 16.1%.'
        ] },
        { type: 'p', text: 'Always write the condition after the bar first, then count the restricted group. That single habit prevents most conditional-probability errors.' }
      ],
      trap: { label: 'Common trap', text: 'A positive test in a rare condition often comes from the healthy majority; always condition on the positive test.' },
      check: {
        prompt: 'A fair coin has landed Tails 4 times in a row. What is P(Heads) on the next flip?',
        options: [
          { text: '1/2', correct: true, feedback: 'Yes: each flip of a fair coin is independent with P(Heads) = 1/2.' },
          { text: '1/32', feedback: 'That is the chance of the 4-Tails run, not the next flip.' },
          { text: '1/5', feedback: 'The coin has no memory, so past results do not enter the denominator.' },
          { text: '5/6', feedback: 'A run of Tails does not make Heads more likely.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&spin=100',
        label: 'Launch Fair coin: Quick flip ×100',
        hint: 'Flip ×100 and look for streaks: a 5-flip run is not a debt.',
        experiment: 'Fair coin → Quick flip ×100.'
      },
      mathFacts: [
        { type: 'prob-frac', num: 1, den: 32, display: '1/32' },
        { type: 'prob-frac', num: 5, den: 15, display: '1/3' },
        { type: 'freq-percent', k: 95, n: 590, dp: 1, display: '16.1%' },
        { type: 'prob-frac', num: 1, den: 2, display: '1/2' }
      ]
    },
    lesson4: {
      title: '95% Bands, Two-Tail Reasoning and Unusual Results',
      goal: 'Connect 95% bands to 1/√n scaling and decide when a result is unusual.',
      predict: {
        prompt: 'The 95% band at n = 100 is 40.2% to 59.8%. A result of 62% is observed. What is the best response?',
        options: [
          { text: 'Unusual: check with more trials before doubting the model.', ok: true, feedback: 'Yes: 62% is outside the band, so collect more data.' },
          { text: 'Proof the model is wrong.', feedback: 'About 5% of fair runs land outside the band.' },
          { text: 'Impossible under any fair model.', feedback: 'Unusual, not impossible.' },
          { text: 'Ignore it: bands never matter.', feedback: 'Bands are exactly how we flag unusual results.' }
        ]
      },
      observe: {
        intro: 'Relate the band width to 1/√n, then step through a two-tail binomial check.',
        steps: [
          { caption: 'p = 0.5, n = 100: SE = 0.05, band = 40.2% to 59.8%.' },
          { caption: 'Multiply n by 4 to 400: SE halves to 0.025, band = 45.1% to 54.9%.' },
          { caption: 'H0: p = 0.5, n = 20, X = 15. P(X ≥ 15) ≈ 0.0207; two-tail ≈ 0.0414.' },
          { caption: '0.0414 < 0.05, so reject H0 at the 5% level: there is evidence that p ≠ 0.5.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The 95% band is p ± 1.96 × √(p(1 − p)/n). Because the width is proportional to 1/√n, multiplying n by 4 halves the band. Rare outside results are expected about 5% of the time under a fair model.' },
        { type: 'formula', text: '95% band = p ± 1.96 × √(p(1 − p)/n)        Width ∝ 1/√n        P(X ≥ 15) for B(20, 0.5) ≈ 0.0207' },
        { type: 'p', text: 'A two-tail binomial check asks whether the observed count is unusually high or low. Double the smaller tail. For B(20, 0.5), 15 Heads gives a one-tail probability of about 0.0207, so the two-tail p-value is about 0.0414.' },
        { type: 'example', label: 'Worked example', lines: [
          'n = 100: 1.96 × 0.05 = 0.098, so the band is 40.2% to 59.8%.',
          'n = 400: 1.96 × 0.025 = 0.049, so the band is 45.1% to 54.9%.',
          '15 Heads in 20 flips: two-tail p-value ≈ 0.0414 < 0.05, so reject H0 at the 5% level.'
        ] },
        { type: 'p', text: 'State the conclusion in context and remember that a binomial test uses an exact discrete distribution, so its tail probabilities are approximate in decimal form.' }
      ],
      trap: { label: 'Common trap', text: 'Falling outside a 95% band is unusual, not proof: about 5% of fair runs land outside.' },
      check: {
        prompt: 'For B(20, 0.5), P(X ≥ 15) ≈ 0.0207. What is the two-tail p-value and verdict at the 5% level?',
        options: [
          { text: '0.0414: reject H0', correct: true, feedback: 'Yes: double 0.0207 and compare with 0.05.' },
          { text: '0.0207: do not reject H0', feedback: 'That is the one-tail value, and 0.0207 < 0.05.' },
          { text: '0.0414: do not reject H0', feedback: '0.0414 is less than 0.05, so reject H0.' },
          { text: '0.0207: reject H0', feedback: 'You need the two-tail value first: 2 × 0.0207.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&spin=100&scale=log',
        label: 'Launch Fair coin: Quick flip ×100',
        hint: 'Flip 100 times, then 400 times, and compare the gap with the band.',
        experiment: 'Fair coin → Quick flip ×100, then ×400.'
      },
      mathFacts: [
        { type: 'band-normal', pNum: 1, pDen: 2, n: 100, z: 1.96, dp: 1, display: '40.2% to 59.8%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 400, z: 1.96, dp: 1, display: '45.1% to 54.9%' },
        { type: 'binom-tail-ge', n: 20, k: 15, pNum: 1, pDen: 2, dp: 4, display: '0.0207' },
        { type: 'binom-pvalue', n: 20, k: 15, pNum: 1, pDen: 2, tails: 2, dp: 4, display: '0.0414' }
      ]
    }
  },
  'alevel-maths': {
    lesson1: {
      title: 'The Binomial Distribution B(n, p)',
      goal: 'Use X ~ B(n, p), compute probabilities and recall E(X) = np and Var(X) = np(1 − p).',
      predict: {
        prompt: 'X ~ B(10, 0.3). What is E(X)?',
        options: [
          { text: '3', ok: true, feedback: 'Yes: E(X) = np = 10 × 0.3 = 3.' },
          { text: '2.1', feedback: 'That is Var(X) = np(1 − p), not the mean.' },
          { text: '0.3', feedback: 'That is p; multiply by n for the mean.' },
          { text: '7', feedback: 'That is n(1 − p) = 7, the expected number of failures, not E(X).' }
        ]
      },
      observe: {
        intro: 'Explore the probability bars of B(10, 0.5), its mean and variance, and cumulative probabilities.',
        steps: [
          { caption: '10 independent trials with p = 0.5: X ~ B(10, 0.5). Each bar height is P(X = k).' },
          { caption: 'E(X) = np = 10 × 0.5 = 5 and Var(X) = np(1 − p) = 2.5.' },
          { caption: 'P(X = 6) = 210 × 0.5^10 ≈ 0.2051.' },
          { caption: 'Cumulative probability P(X ≤ 2) ≈ 0.0547: add the heights for 0, 1 and 2.' }
        ]
      },
      explain: [
        { type: 'p', text: 'A binomial variable X counts successes in n independent trials, each with the same probability p of success, and X ~ B(n, p). The binomial coefficient nCk counts how many orders the k successes can take.' },
        { type: 'formula', text: 'X ~ B(n, p): P(X = k) = nCk p^k (1 − p)^(n − k)        E(X) = np        Var(X) = np(1 − p)' },
        { type: 'p', text: 'Cumulative probabilities add the bars you need: P(X ≤ k) sums from 0 to k. Use the complement for upper tails: P(X ≥ k) = 1 − P(X ≤ k − 1).' },
        { type: 'example', label: 'Worked example', lines: [
          'X ~ B(10, 0.3): E(X) = 10 × 0.3 = 3 and Var(X) = 10 × 0.3 × 0.7 = 2.1.',
          'P(X = 4) = 210 × 0.3^4 × 0.7^6 = 0.2001 (4 d.p.).',
          'P(X ≤ 2) = P(0) + P(1) + P(2) ≈ 0.3828.'
        ] },
        { type: 'p', text: 'Check the four conditions before using B(n, p): a fixed number of trials, two outcomes, constant p, and independent trials.' }
      ],
      trap: { label: 'Common trap', text: 'B(n, p) needs fixed n, two outcomes, constant p and independent trials.' },
      check: {
        prompt: 'X ~ B(12, 0.25). What is Var(X)?',
        options: [
          { text: '2.25', correct: true, feedback: 'Yes: Var(X) = 12 × 0.25 × 0.75 = 2.25.' },
          { text: '3', feedback: 'That is E(X) = 12 × 0.25.' },
          { text: '0.5625', feedback: 'That is (1 − p)² = 0.75², not np(1 − p).' },
          { text: '9', feedback: 'That is n(1 − p) = 9, not np(1 − p).' }
        ]
      },
      launch: {
        href: './playground.html?preset=die&mean=1&spin=1000',
        label: 'Launch Fair die: Sample Mean ×1,000',
        hint: 'The running mean settles near E(X) = 3.5 for a fair die.',
        experiment: 'Fair die → Sample Mean → flip ×1,000.'
      },
      mathFacts: [
        { type: 'binom-mean', n: 10, pNum: 3, pDen: 10, dp: 0, display: '3' },
        { type: 'binom-var', n: 10, pNum: 3, pDen: 10, dp: 1, display: '2.1' },
        { type: 'binom-pmf', n: 10, k: 4, pNum: 3, pDen: 10, dp: 4, display: '0.2001' },
        { type: 'binom-cdf', n: 10, k: 2, pNum: 3, pDen: 10, dp: 4, display: '0.3828' },
        { type: 'binom-mean', n: 10, pNum: 1, pDen: 2, dp: 0, display: '5' },
        { type: 'binom-var', n: 10, pNum: 1, pDen: 2, dp: 1, display: '2.5' },
        { type: 'binom-pmf', n: 10, k: 6, pNum: 1, pDen: 2, dp: 4, display: '0.2051' },
        { type: 'binom-cdf', n: 10, k: 2, pNum: 1, pDen: 2, dp: 4, display: '0.0547' },
        { type: 'binom-var', n: 12, pNum: 1, pDen: 4, dp: 2, display: '2.25' }
      ]
    },
    lesson2: {
      title: 'Variance, Sample Size and the 1/√n Law',
      goal: 'Explain why averages of more trials vary less: Var(p̂) = p(1 − p)/n and SE(p̂) = √(p(1 − p)/n).',
      predict: {
        prompt: 'A proportion p̂ comes from n = 100 independent trials with p = 0.5. What is the standard deviation of p̂?',
        options: [
          { text: '0.05', ok: true, feedback: 'Yes: Var(p̂) = 0.25/100 = 0.0025 and √0.0025 = 0.05.' },
          { text: '0.5', feedback: 'That is the standard deviation of one trial, not of p̂.' },
          { text: '0.005', feedback: 'Divide the variance by n before taking the square root.' },
          { text: '0.25', feedback: 'That is p(1 − p), before dividing by n.' }
        ]
      },
      observe: {
        intro: 'See one extra success lose weight, then compute Var(p̂) and SE(p̂) at n = 100 and n = 400.',
        steps: [
          { caption: 'One extra success moves p̂ by 1/n: 25 percentage points at n = 4, 0.25 percentage points at n = 400.' },
          { caption: 'Var(p̂) = p(1 − p)/n: for p = 0.5 and n = 100, Var(p̂) = 0.0025.' },
          { caption: 'SE(p̂) = √0.0025 = 0.05, which is 5 percentage points.' },
          { caption: 'At n = 400, SE(p̂) = 0.025: four times the trials halves the standard error.' }
        ]
      },
      explain: [
        { type: 'p', text: 'For n independent trials the proportion p̂ has variance p(1 − p)/n. Dividing by n makes the spread shrink as the sample grows, and taking the square root gives the standard error.' },
        { type: 'formula', text: 'Var(p̂) = p(1 − p)/n        SE(p̂) = √(p(1 − p)/n)        SE ∝ 1/√n' },
        { type: 'p', text: 'Variance falls like 1/n, but standard error falls only like 1/√n. Quadrupling the sample size halves the standard error. That is why small samples are noisy and why extra precision gets expensive.' },
        { type: 'example', label: 'Worked example', lines: [
          'p = 0.5, n = 100: Var(p̂) = 0.25/100 = 0.0025 and SE(p̂) = 0.05.',
          'n = 400: SE(p̂) = √(0.25/400) = 0.025.',
          '8 Heads in 10 flips, then 495 Heads in 990 flips: 503/1,000 = 50.3%.'
        ] },
        { type: 'p', text: 'Early noise is diluted, not repaid: each new trial adds 1/n of weight to the running proportion, so old surprises fade as n grows.' }
      ],
      trap: { label: 'Common trap', text: 'Variance falls like 1/n; standard error falls like 1/√n, so quadrupling n only halves the spread.' },
      check: {
        prompt: 'A proportion is estimated from 400 independent trials with p = 0.2. What is Var(p̂)?',
        options: [
          { text: '0.0004', correct: true, feedback: 'Yes: 0.2 × 0.8 = 0.16 and 0.16 ÷ 400 = 0.0004.' },
          { text: '0.02', feedback: 'That is SE(p̂), the square root of the variance.' },
          { text: '0.016', feedback: 'You divided 0.16 by 10 instead of 400.' },
          { text: '0.0002', feedback: 'Use p(1 − p) = 0.16, not 0.08.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Log X makes the shrinking spread at large n easy to see.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'extra-pp', n: 4, dp: 0, display: '25' },
        { type: 'extra-pp', n: 400, dp: 2, display: '0.25' },
        { type: 'var-prop', pNum: 1, pDen: 2, n: 100, dp: 4, display: '0.0025' },
        { type: 'se-prob-dec', pNum: 1, pDen: 2, n: 100, dp: 2, display: '0.05' },
        { type: 'se-prob-dec', pNum: 1, pDen: 2, n: 400, dp: 3, display: '0.025' },
        { type: 'var-prop', pNum: 1, pDen: 5, n: 400, dp: 4, display: '0.0004' },
        { type: 'dilution-pct', h1: 8, n1: 10, h2: 495, n2: 990, dp: 1, display: '50.3%' }
      ]
    },
    lesson3: {
      title: 'Independence, Runs and the Binomial Model',
      goal: 'Use independence, P(A ∩ B) = P(A)P(B) and without-replacement contrast in binomial settings.',
      predict: {
        prompt: 'A coin is tossed 5 times and gives 5 Heads. If the trials are independent, what is P(Heads) on toss 6?',
        options: [
          { text: '1/2', ok: true, feedback: 'Yes: independence means the past cannot change the next probability.' },
          { text: '1/64', feedback: 'That is the chance of the 6-Heads run, not the next toss alone.' },
          { text: 'Less than 1/2', feedback: 'Independence keeps P(Heads) at 1/2.' },
          { text: '1', feedback: 'No coin is certain on the next toss.' }
        ]
      },
      observe: {
        intro: 'Compare independent tosses with dependent draws from a small population.',
        steps: [
          { caption: 'Independent tosses: each outcome has probability 1/2, so (1/2)^5 = 1/32 for the run.' },
          { caption: 'Independence: P(A ∩ B) = P(A) × P(B), and P(A | B) = P(A).' },
          { caption: 'Without replacement from 10 H and 10 T: after 5 Heads, P(next H) = 5/15 = 1/3, so trials are dependent.' },
          { caption: 'Binomial models assume independence with constant p: a fair coin has no memory.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The binomial distribution assumes independent trials with constant p. A run of Heads does not change the next probability, and the gambler’s fallacy is the mistaken belief that it must.' },
        { type: 'formula', text: 'Independent: P(A ∩ B) = P(A)P(B) and P(A | B) = P(A)        B(n, p) needs independent trials with constant p' },
        { type: 'p', text: 'Sampling without replacement breaks independence. From 10 Heads and 10 Tails, after 5 Heads have been drawn there are 5 Heads left in 15 cards, so P(next H) = 5/15 = 1/3, not 1/2. A binomial model would be wrong here.' },
        { type: 'example', label: 'Worked example', lines: [
          'With replacement: P(HH) = 1/2 × 1/2 = 1/4.',
          'Without replacement from 10 H and 10 T: P(first two are H) = 10/20 × 9/19 = 9/38 ≈ 23.7%.',
          'After 5 Heads without replacement: 5/15 = 1/3.'
        ] },
        { type: 'p', text: 'Before writing X ~ B(n, p), check that p cannot change between trials. If items are removed, the trials are not independent.' }
      ],
      trap: { label: 'Common trap', text: 'If the probability changes after a trial, the trials are not independent and the binomial model does not apply.' },
      check: {
        prompt: 'A bag has 10 Heads and 10 Tails cards. Two are drawn without replacement. What is P(both Heads)?',
        options: [
          { text: '9/38', correct: true, feedback: 'Yes: 10/20 × 9/19 = 90/380 = 9/38.' },
          { text: '1/4', feedback: 'That is the with-replacement value 1/2 × 1/2.' },
          { text: '1/2', feedback: 'That is only the first draw; multiply by 9/19.' },
          { text: '9/19', feedback: 'That is P(second H | first H), not both together.' }
        ]
      },
      launch: {
        href: './playground.html?preset=biased&spin=50',
        label: 'Launch Biased Coin: Quick flip ×50',
        hint: 'Look for streaks of 5 or 6 in 50 spins: they are ordinary, not debts.',
        experiment: 'Biased Coin → Quick flip ×50.'
      },
      mathFacts: [
        { type: 'prob-frac', num: 1, den: 32, display: '1/32' },
        { type: 'prob-frac', num: 1, den: 4, display: '1/4' },
        { type: 'prob-frac', num: 9, den: 38, display: '9/38' },
        { type: 'freq-percent', k: 9, n: 38, dp: 1, display: '23.7%' },
        { type: 'prob-frac', num: 5, den: 15, display: '1/3' }
      ]
    },
    lesson4: {
      title: '95% Bands, Hypothesis Tests and Fairness',
      goal: 'Run 1- and 2-tail binomial hypothesis tests and read critical regions, p-values and Normal suitability.',
      predict: {
        prompt: 'H0: p = 0.5, H1: p ≠ 0.5, n = 20, observed X = 15. The two-tail p-value is ≈ 0.0414. What is the verdict at the 5% level?',
        options: [
          { text: 'Reject H0', ok: true, feedback: 'Yes: 0.0414 < 0.05, so there is evidence against H0.' },
          { text: 'Do not reject H0', feedback: '0.0414 is below 0.05, so reject H0.' },
          { text: 'Accept H0', feedback: 'We never prove H0; here we reject it.' },
          { text: 'H1 is proven', feedback: 'We have evidence against H0, not proof of H1.' }
        ]
      },
      observe: {
        intro: 'Step through a two-tail binomial test for B(20, 0.5), its critical regions and Normal suitability.',
        steps: [
          { caption: 'X ~ B(20, 0.5), H0: p = 0.5, H1: p ≠ 0.5 at the 5% level: 2.5% in each tail.' },
          { caption: 'Upper tail: P(X ≥ 15) = 0.0207 ≤ 0.025, so X ≥ 15 is critical; P(X ≥ 14) = 0.0577 > 0.025.' },
          { caption: 'Lower critical region: X ≤ 5, because P(X ≤ 5) = 0.0207. Critical regions: X ≤ 5 or X ≥ 15.' },
          { caption: 'Observed X = 15 gives a two-tail p-value ≈ 0.0414 < 0.05: reject H0. Normal suitability needs np and n(1 − p) large with p near 0.5.' }
        ]
      },
      explain: [
        { type: 'p', text: 'A binomial hypothesis test states H0 (usually p = p0) and H1 (p < p0, p > p0 or p ≠ p0), assumes H0 and asks how unusual the observed count X is. For a two-tail test at 5%, split the significance between both tails.' },
        { type: 'formula', text: 'Two-tail p-value = 2 × P(X ≥ 15) ≈ 0.0414        Critical region: X ≤ 5 or X ≥ 15 for B(20, 0.5) at 5%' },
        { type: 'p', text: 'The Central Limit Theorem is not part of A-Level Maths; you meet it in A-Level Further Statistics. Here the binomial is handled exactly, and a Normal approximation is used only when n is large and p is close to 0.5, so np and n(1 − p) are both large.' },
        { type: 'example', label: 'Worked example', lines: [
          '1-tail: H0: p = 0.5, H1: p > 0.5, n = 10, X = 9: P(X ≥ 9) = 0.0107 < 0.05, so reject H0.',
          'Two-tail: n = 20, X = 14: P(X ≥ 14) = 0.0577, two-tail ≈ 0.1153 > 0.05, so do not reject H0.',
          'Normal suitability: B(100, 0.5) has np = 50 and n(1 − p) = 50, both large.'
        ] },
        { type: 'p', text: 'Write the conclusion in context: “There is evidence at the 5% level that the coin is biased.” The p-value is not the probability that H0 is true.' }
      ],
      trap: { label: 'Common trap', text: 'The p-value is not the probability that H0 is true; compare it with the significance level and state the conclusion in context.' },
      check: {
        prompt: 'For B(10, 0.5) at the 5% level with H1: p > 0.5, what is the critical region?',
        options: [
          { text: 'X ≥ 9', correct: true, feedback: 'Yes: P(X ≥ 9) = 0.0107 ≤ 0.05 while P(X ≥ 8) = 0.0547 > 0.05.' },
          { text: 'X ≥ 8', feedback: 'P(X ≥ 8) = 0.0547 is above 0.05, so 8 is not critical.' },
          { text: 'X ≤ 1', feedback: 'That is the lower tail, but H1 is p > 0.5, an upper-tail test.' },
          { text: 'X ≥ 10', feedback: 'X = 9 is already in the critical region, so the region starts at 9.' }
        ]
      },
      launch: {
        href: './playground.html?preset=die&until=band',
        label: 'Launch Fair die: simulate until all in 95% band',
        hint: 'Press the simulate-until control to watch every face enter its 95% band.',
        experiment: 'Fair die → Simulate until all in 95% band.'
      },
      mathFacts: [
        { type: 'binom-tail-ge', n: 20, k: 15, pNum: 1, pDen: 2, dp: 4, display: '0.0207' },
        { type: 'binom-pvalue', n: 20, k: 15, pNum: 1, pDen: 2, tails: 2, dp: 4, display: '0.0414' },
        { type: 'binom-tail-ge', n: 20, k: 14, pNum: 1, pDen: 2, dp: 4, display: '0.0577' },
        { type: 'binom-pvalue', n: 20, k: 14, pNum: 1, pDen: 2, tails: 2, dp: 4, display: '0.1153' },
        { type: 'binom-tail-ge', n: 10, k: 9, pNum: 1, pDen: 2, dp: 4, display: '0.0107' },
        { type: 'binom-cdf', n: 10, k: 8, pNum: 1, pDen: 2, tail: 'ge', dp: 4, display: '0.0547' },
        { type: 'binom-critical', n: 10, pNum: 1, pDen: 2, alphaNum: 5, alphaDen: 100, tails: 1, dir: 'upper', display: 'X ≥ 9' },
        { type: 'binom-critical', n: 20, pNum: 1, pDen: 2, alphaNum: 5, alphaDen: 100, tails: 2, dir: 'two', display: 'X ≤ 5 or X ≥ 15' }
      ]
    }
  },
  'further-stats': {
    lesson1: {
      title: 'Sample Mean, Bernoulli Variables and Standard Error',
      goal: 'Use X̄, Var(X̄) = σ²/n and SE(p̂) = √(p(1 − p)/n).',
      predict: {
        prompt: 'A population has variance σ² = 36. A sample of n = 9 independent observations is taken. What is Var(X̄)?',
        options: [
          { text: '4', ok: true, feedback: 'Yes: Var(X̄) = σ²/n = 36/9 = 4.' },
          { text: '36', feedback: 'That is Var(X) of one observation, not of the mean.' },
          { text: '12', feedback: 'Divide the variance by n = 9, not by 3.' },
          { text: '6', feedback: '6 is σ, the standard deviation; the variance is 4.' }
        ]
      },
      observe: {
        intro: 'Shrink the variance of a single observation to the variance of a sample mean, then read SE(p̂).',
        steps: [
          { caption: 'Single observation: variance σ² = 36.' },
          { caption: 'Mean of n = 9 observations: Var(X̄) = σ²/n = 36/9 = 4.' },
          { caption: 'Standard error: SE(X̄) = σ/√n = 6/3 = 2.' },
          { caption: 'For a proportion: Var(p̂) = p(1 − p)/n and SE(p̂) = √(p(1 − p)/n).' }
        ]
      },
      explain: [
        { type: 'p', text: 'The sample mean X̄ of n independent observations with mean μ and variance σ² has E(X̄) = μ and Var(X̄) = σ²/n. Its standard deviation is the standard error SE(X̄) = σ/√n.' },
        { type: 'formula', text: 'E(X̄) = μ        Var(X̄) = σ²/n        SE(X̄) = σ/√n        SE(p̂) = √(p(1 − p)/n)' },
        { type: 'p', text: 'A count X ~ Bin(n, p) is a sum of n independent Bernoulli(p) variables, so the sample proportion p̂ = X/n is their sample mean. Its variance is p(1 − p)/n and its standard error is the square root of that.' },
        { type: 'example', label: 'Worked example', lines: [
          'σ² = 36 and n = 9: Var(X̄) = 36/9 = 4 and SE(X̄) = 2.',
          'p = 0.2 and n = 400: Var(p̂) = 0.16/400 = 0.0004 and SE(p̂) = √(0.16/400) = 0.02.',
          'p = 0.5 and n = 100: SE(p̂) = 0.05.'
        ] },
        { type: 'p', text: 'Divide the variance by n first, then take the square root for the standard error. Standard error measures how far X̄ or p̂ typically sits from the true value.' }
      ],
      trap: { label: 'Common trap', text: 'Divide the variance by n, then take the square root for the standard error.' },
      check: {
        prompt: 'A proportion comes from 900 independent trials with p = 0.5. What is SE(p̂)?',
        options: [
          { text: '0.0167', correct: true, feedback: 'Yes: √(0.25/900) = 1/60 ≈ 0.0167.' },
          { text: '0.05', feedback: 'That is SE(p̂) for n = 100, not 900.' },
          { text: '0.000278', feedback: 'That is Var(p̂); take the square root for SE.' },
          { text: '0.3333', feedback: 'That is 1/3, from dividing by √n incorrectly.' }
        ]
      },
      launch: {
        href: './playground.html?preset=die&mean=1&spin=1000',
        label: 'Launch Fair die: Sample Mean ×1,000',
        hint: 'Watch X̄ settle near μ = 3.5 as the sample size grows.',
        experiment: 'Fair die → Sample Mean → flip ×1,000.'
      },
      mathFacts: [
        { type: 'var-mean', variance: 36, n: 9, dp: 0, display: '4' },
        { type: 'se-mean', sigma: 6, n: 9, dp: 0, display: '2' },
        { type: 'se-prob-dec', pNum: 1, pDen: 5, n: 400, dp: 2, display: '0.02' },
        { type: 'se-prob-dec', pNum: 1, pDen: 2, n: 100, dp: 2, display: '0.05' },
        { type: 'var-prop', pNum: 1, pDen: 5, n: 400, dp: 4, display: '0.0004' }
      ]
    },
    lesson2: {
      title: 'The 95% Band Derivation and Correct Reading',
      goal: 'Derive p ± 1.96·SE from the Normal model and interpret 95% bands correctly.',
      predict: {
        prompt: 'p = 0.2 and n = 400, so SE(p̂) = 0.02. What is the 95% band for p̂?',
        options: [
          { text: '16.08% to 23.92%', ok: true, feedback: 'Yes: 0.2 ± 1.96 × 0.02 gives 0.1608 to 0.2392.' },
          { text: '18% to 22%', feedback: 'That uses 1 × SE instead of 1.96 × SE.' },
          { text: '0% to 40%', feedback: 'That uses 10 × SE, far too wide.' },
          { text: '19.61% to 20.39%', feedback: 'That is 0.2 ± 0.00392, off by a factor of 10.' }
        ]
      },
      observe: {
        intro: 'Build the 95% band from the sampling distribution of p̂ step by step.',
        steps: [
          { caption: 'Start from the Normal model for p̂: p̂ ≈ N(p, p(1 − p)/n) for large n.' },
          { caption: 'SE(p̂) = √(p(1 − p)/n). For p = 0.2 and n = 400: SE(p̂) = 0.02.' },
          { caption: '95% band: p ± 1.96 × SE = 0.2 ± 0.0392, which is 16.08% to 23.92%.' },
          { caption: 'For a mean: x̄ ± 1.96σ/√n. The band shows where p̂ lands in 95% of repeated samples.' }
        ]
      },
      explain: [
        { type: 'p', text: 'For large n the sampling distribution of p̂ is approximately Normal with mean p and standard error √(p(1 − p)/n). About 95% of that Normal curve lies within 1.96 standard errors of the mean, which gives the 95% band p ± 1.96 × SE.' },
        { type: 'formula', text: 'p̂ ≈ N(p, p(1 − p)/n)        SE(p̂) = √(p(1 − p)/n)        p ± 1.96 × SE' },
        { type: 'p', text: 'Read the band carefully: it describes where the sample proportion p̂ falls in 95% of repeated samples of size n. It is not a 95% probability that p lies inside one interval.' },
        { type: 'example', label: 'Worked example', lines: [
          'p = 0.5 and n = 100: SE(p̂) = 0.05, band 40.2% to 59.8%.',
          'p = 0.2 and n = 400: SE(p̂) = 0.02, band 16.08% to 23.92%.',
          'Multiply n by 4 and the margin halves, because SE ∝ 1/√n.'
        ] },
        { type: 'p', text: 'For a sample mean the same reasoning gives x̄ ± 1.96σ/√n, with SE(X̄) = σ/√n replacing SE(p̂).' }
      ],
      trap: { label: 'Common trap', text: 'A 95% band is about the sample statistic over repeated samples, not a 95% chance that p lies inside one interval.' },
      check: {
        prompt: 'p = 0.5 and n = 400. Which 95% band is correct?',
        options: [
          { text: '45.1% to 54.9%', correct: true, feedback: 'Yes: SE = 0.025, so the band is 0.5 ± 0.049.' },
          { text: '40.2% to 59.8%', feedback: 'That is the band for n = 100.' },
          { text: '49% to 51%', feedback: 'That is the band for n = 10,000.' },
          { text: '30.4% to 69.6%', feedback: 'That is the band for n = 25.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'Compare the settled share at n = 400 with the 45.1% to 54.9% band.',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'se-prob-dec', pNum: 1, pDen: 5, n: 400, dp: 2, display: '0.02' },
        { type: 'band-normal', pNum: 1, pDen: 5, n: 400, z: 1.96, dp: 2, display: '16.08% to 23.92%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 100, z: 1.96, dp: 1, display: '40.2% to 59.8%' },
        { type: 'band-normal', pNum: 1, pDen: 2, n: 400, z: 1.96, dp: 1, display: '45.1% to 54.9%' }
      ]
    },
    lesson3: {
      title: 'Chebyshev, LLN Convergence and Without-Replacement Dependence',
      goal: 'Use Chebyshev’s inequality and the Law of Large Numbers; see why dependence breaks the binomial model.',
      predict: {
        prompt: 'By Chebyshev’s inequality, what is the upper bound for P(|X̄ − μ| ≥ 2 SE(X̄))?',
        options: [
          { text: '25%', ok: true, feedback: 'Yes: 1/k² with k = 2 gives 1/4 = 25%.' },
          { text: '50%', feedback: 'Chebyshev uses 1/k², not 1/k.' },
          { text: '12.5%', feedback: 'That would be k = 2√2; for k = 2 the bound is 1/4.' },
          { text: '75%', feedback: 'That is 1 − 1/4, the bound for being within 2 SE, not beyond.' }
        ]
      },
      observe: {
        intro: 'Read the Chebyshev bound for k = 2, 3 and 4, then see X̄ converge and dependence break independence.',
        steps: [
          { caption: 'Chebyshev: P(|X̄ − μ| ≥ k·SE(X̄)) ≤ 1/k². For k = 2 the bound is 25%.' },
          { caption: 'For k = 3 the bound is 11.1%. The bound shrinks like 1/k².' },
          { caption: 'LLN: Var(X̄) = σ²/n → 0, so X̄ converges to μ in probability.' },
          { caption: 'Without replacement from 10 H and 10 T: after 5 Heads, P(next H) = 5/15 = 1/3, not 1/2.' }
        ]
      },
      explain: [
        { type: 'p', text: 'Chebyshev’s inequality bounds how often X̄ can sit far from μ. For k standard errors the probability is at most 1/k². It needs no Normal assumption, but the bound is loose.' },
        { type: 'formula', text: 'P(|X̄ − μ| ≥ k·SE(X̄)) ≤ 1/k²,  SE(X̄) = σ/√n        X̄ → μ in probability as n → ∞' },
        { type: 'p', text: 'The Law of Large Numbers follows because Var(X̄) = σ²/n shrinks to 0: for any fixed gap, the chance that X̄ is further than that gap from μ tends to 0. Large samples converge; they do not repay early noise.' },
        { type: 'example', label: 'Worked example', lines: [
          'k = 2: 1/k² = 1/4 = 25%.',
          'k = 3: 1/k² = 1/9 ≈ 11.1%.',
          'k = 4: 1/k² = 1/16 ≈ 6.3%.',
          '10 H and 10 T without replacement: P(HH) = 10/20 × 9/19 = 9/38 ≈ 23.7%, not 25%.'
        ] },
        { type: 'p', text: 'Without replacement the trials are dependent: after 5 Heads from 10 H and 10 T, only 5 of 15 cards are Heads. Binomial and i.i.d. models need independence, so check the sampling method first.' }
      ],
      trap: { label: 'Common trap', text: 'Chebyshev gives a loose upper bound; it does not say the event happens with that probability.' },
      check: {
        prompt: 'For k = 3, what upper bound does Chebyshev’s inequality give for P(|X̄ − μ| ≥ 3 SE(X̄))?',
        options: [
          { text: '11.1%', correct: true, feedback: 'Yes: 1/9 ≈ 0.111 = 11.1%.' },
          { text: '33.3%', feedback: 'That is 1/k, not 1/k².' },
          { text: '88.9%', feedback: 'That is 1 − 1/9, the complement.' },
          { text: '3%', feedback: 'Chebyshev uses 1/k², not k/100.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&mode=gap',
        label: 'Launch Live stream with Gap (pp)',
        hint: 'Gap (pp) tracks |p̂ − p|: it shrinks towards 0 as n grows, but not smoothly.',
        experiment: 'Fair coin → Live stream → Gap (pp).'
      },
      mathFacts: [
        { type: 'chebyshev', k: 2, dp: 1, display: '25%' },
        { type: 'chebyshev', k: 3, dp: 1, display: '11.1%' },
        { type: 'chebyshev', k: 4, dp: 1, display: '6.3%' },
        { type: 'prob-frac', num: 9, den: 38, display: '9/38' },
        { type: 'freq-percent', k: 9, n: 38, dp: 1, display: '23.7%' },
        { type: 'prob-frac', num: 5, den: 15, display: '1/3' }
      ]
    },
    lesson4: {
      title: 'Central Limit Theorem and the 1.96 Multiplier',
      goal: 'Use the CLT X̄ ≈ N(μ, σ²/n) to compute probabilities, and see how 1.96 arises.',
      predict: {
        prompt: 'μ = 20, σ = 10 and n = 25. What is SE(X̄)?',
        options: [
          { text: '2', ok: true, feedback: 'Yes: SE(X̄) = σ/√n = 10/5 = 2.' },
          { text: '10', feedback: 'That is σ, the standard deviation of one observation.' },
          { text: '0.4', feedback: 'That is σ/n, not σ/√n.' },
          { text: '4', feedback: 'That is Var(X̄) = σ²/n; take the square root for SE.' }
        ]
      },
      observe: {
        intro: 'Apply the Central Limit Theorem to a sample mean, standardise and read a tail probability.',
        steps: [
          { caption: 'Population: mean μ and standard deviation σ. The sample mean of n draws has SE(X̄) = σ/√n.' },
          { caption: 'CLT: X̄ ≈ N(μ, σ²/n) for large n, whatever the shape of the population.' },
          { caption: 'For μ = 20, σ = 10 and n = 25: SE = 2 and X̄ ≈ N(20, 4).' },
          { caption: 'P(X̄ > 23): z = (23 − 20)/2 = 1.5, so 1 − Φ(1.5) = 0.0668.' }
        ]
      },
      explain: [
        { type: 'p', text: 'The Central Limit Theorem says that for large n the sample mean X̄ is approximately Normal with mean μ and variance σ²/n, whatever the shape of the population. It describes the distribution of X̄, not of a single observation.' },
        { type: 'formula', text: 'X̄ ≈ N(μ, σ²/n)        z = (x̄ − μ)/(σ/√n)        P(Z > 1.96) ≈ 0.025' },
        { type: 'p', text: 'The 1.96 multiplier comes from the standard Normal distribution: 95% of its area lies between −1.96 and 1.96, leaving 0.025 in each tail. That is where the 95% band x̄ ± 1.96σ/√n and p ± 1.96√(p(1 − p)/n) come from.' },
        { type: 'example', label: 'Worked example', lines: [
          'μ = 20, σ = 10, n = 25: SE = 2, z = 1.5 and P(X̄ > 23) = 0.0668.',
          '95% band for X̄: 20 ± 1.96 × 2, which is 16.08 to 23.92.',
          'A single observation is not made Normal by the CLT.'
        ] },
        { type: 'p', text: 'Standardise with the standard error of the mean: z = (x̄ − μ) ÷ SE. Then read the tail probability from the standard Normal distribution.' }
      ],
      trap: { label: 'Common trap', text: 'Standardise with SE = σ/√n; the CLT is about X̄, never one trial.' },
      check: {
        prompt: 'μ = 50, σ = 12 and n = 36. Using the CLT, find P(X̄ > 52) to 4 d.p.',
        options: [
          { text: '0.1587', correct: true, feedback: 'Yes: SE = 2, z = 1, so P(Z > 1) = 0.1587.' },
          { text: '0.8413', feedback: 'That is P(X̄ < 52); you need the upper tail.' },
          { text: '0.0668', feedback: 'That is P(Z > 1.5), from a different z-score.' },
          { text: '0.0228', feedback: 'That is P(Z > 2); check SE = 12/6 = 2.' }
        ]
      },
      launch: {
        href: './playground.html?preset=coin&stream=1&scale=log',
        label: 'Launch Live stream with Log X',
        hint: 'At large n the share settles inside the 95% band: p̂ ≈ N(p, p(1 − p)/n).',
        experiment: 'Fair coin → Live stream → Log X.'
      },
      mathFacts: [
        { type: 'se-mean', sigma: 10, n: 25, dp: 0, display: '2' },
        { type: 'normal-upper', mu: 20, sigma: 10, n: 25, x: 23, dp: 4, display: '0.0668' },
        { type: 'band-mean-text', mu: 20, sigma: 10, n: 25, z: 1.96, dp: 2, display: '16.08 to 23.92' },
        { type: 'normal-upper-z', z: 1.96, dp: 3, display: '0.025' },
        { type: 'normal-upper', mu: 50, sigma: 12, n: 36, x: 52, dp: 4, display: '0.1587' }
      ]
    }
  }
};

export const LESSON_IDS = LESSON_META.map(function (m) { return m.id; });

export function getLessonContent(levelId, lessonId) {
  const level = LLN_LESSONS[levelId] || LLN_LESSONS.ks3;
  return level[lessonId] || LLN_LESSONS.ks3[lessonId] || null;
}

export function lessonText(content) {
  const parts = [content.title, content.goal, content.predict.prompt, content.observe.intro, content.trap.text, content.launch.hint, content.launch.experiment, content.check.prompt];
  content.predict.options.forEach(function (o) { parts.push(o.text, o.feedback || ''); });
  content.check.options.forEach(function (o) { parts.push(o.text, o.feedback || ''); });
  content.observe.steps.forEach(function (s) { parts.push(s.caption); });
  content.explain.forEach(function (b) {
    if (b.text) parts.push(b.text);
    if (b.lines) parts.push(b.label || '', b.lines.join(' '));
  });
  return parts.join(' ');
}
