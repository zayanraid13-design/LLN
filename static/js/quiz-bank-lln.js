/* LLN quiz-bank-lln.js - LLN diagnostic template bank (5 levels x 9 templates), lesson links and quiz panel boot.
   Every template is either procedural (fresh valid numbers, exact JS evaluation, math descriptor for cross-checks)
   or contextual (6 distinct scenario wordings). Reused by the shared quiz-engine.js for LLN and by LLN-6.6B.
   No top-level DOM access. Zero external URLs. Zero innerHTML. */

import {
  nCr, binomPmf, binomCdf, binomTailGE, seProb, bandNormal, bandNormalText, binomCritical, binomPValue,
  NORMAL_UPPER, fmtFixed, fixedText, pctText, fracText, pickIndex, pickOne, shuffleWith, gcd
} from './quiz-engine.js';
import { mountQuizApp } from './quiz-engine.js';
import { getCurriculum, getCurriculumInfo, nextCurriculumInfo, onCurriculumChange, mountCurriculumCue } from './curriculum.js';

export const LLN_LESSON_LINKS = {
  lesson1: 'Probability & Relative Frequency',
  lesson2: 'Small-Sample Noise & Dilution',
  lesson3: "Gambler's Fallacy vs Independence",
  lesson4: 'The 95% Band, Fairness & Convergence'
};

const opt = (text, correct) => ({ text, correct: !!correct });
const wrong = (text, why) => ({ text, correct: false, why: why || null });

function pickWrongs(correctText, candidates) {
  const seen = new Set([String(correctText)]);
  const out = [];
  for (const c of candidates) {
    if (!c) continue;
    const text = String(c.text);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(wrong(text, c.why || null));
    if (out.length === 3) break;
  }
  return out;
}

function fracCand(num, den, why) {
  if (!(den > 0) || !(num >= 0)) return null;
  return { text: fracText(num, den), why };
}

function pctCand(value, dp, why) {
  if (!Number.isFinite(value)) return null;
  return { text: pctText(value, dp), why };
}

function numCand(value, dp, why) {
  if (!Number.isFinite(value)) return null;
  return { text: fmtFixed(value, dp), why };
}

/* Builds a contextual template from 6 authored scenario slots. Slots may be objects or functions(rng) -> object. */
function contextTemplate(spec) {
  return {
    id: spec.id, level: spec.level, topic: spec.topic, topicLabel: spec.topicLabel,
    misconception: spec.misconception, misconceptionLabel: spec.misconceptionLabel,
    lessonId: spec.lessonId, kind: 'context', trap: spec.trap,
    generate(rng) {
      const idx = pickIndex(rng, spec.slots.length);
      let slot = spec.slots[idx];
      if (typeof slot === 'function') slot = slot(rng);
      const why = slot.y || [];
      const wrongs = slot.w.map((text, i) => wrong(text, why[i] || spec.trap));
      const key = 'c' + idx + (slot.keyPart ? '-' + slot.keyPart : '');
      return {
        key,
        prompt: slot.p,
        figure: slot.fig || null,
        options: [opt(slot.c, true)].concat(wrongs),
        explanation: slot.e || spec.explain,
        trap: spec.trap,
        math: slot.math || null
      };
    }
  };
}

function plainNumOptions(correctText, candidates) {
  return [opt(correctText, true)].concat(pickWrongs(correctText, candidates));
}

/* ============================== KS3 (9 templates) ============================== */

function ks3Bank() {
  return [
    {
      id: 'lln-ks3-spinner-probability', level: 'ks3', topic: 'probability-scale', topicLabel: 'Probability scale',
      misconception: 'equally-likely-slip', misconceptionLabel: 'Equally likely outcomes', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Count the sectors carefully: probability = favourable sectors ÷ all equal sectors.',
      generate(rng) {
        const sets = [
          [['Red', 4], ['Blue', 1], ['Green', 1]],
          [['Red', 1], ['Blue', 2], ['Green', 1]],
          [['Red', 3], ['Blue', 2], ['Green', 2]],
          [['Red', 5], ['Blue', 1], ['Green', 2]],
          [['Red', 2], ['Blue', 3], ['Green', 1]],
          [['Red', 2], ['Blue', 2], ['Green', 1], ['Yellow', 2]],
          [['Red', 1], ['Blue', 3], ['Green', 2]],
          [['Red', 5], ['Blue', 3], ['Green', 1]],
          [['Red', 3], ['Blue', 4], ['Green', 2]]
        ];
        const idx = pickIndex(rng, sets.length);
        const sectors = sets[idx].map(pair => ({ label: pair[0], count: pair[1] }));
        const total = sectors.reduce((sum, s) => sum + s.count, 0);
        const k = sectors[0].count;
        const correct = fracText(k, total);
        const desc = sectors.map(s => s.count + ' ' + s.label).join(', ');
        return {
          key: 'set=' + idx,
          prompt: 'A fair spinner has ' + total + ' equal sectors: ' + desc + '. What is the probability that the spinner lands on Red? Give the answer as a fraction in its simplest form.',
          figure: { type: 'spinner', sectors },
          options: plainNumOptions(correct, [
            fracCand(total - k, total, 'You counted the sectors that are not Red instead of Red.'),
            { text: total + '/' + k, why: 'The fraction is upside down: put favourable sectors on top.' },
            { text: k + '/' + (total + k), why: 'The denominator must be all sectors on the spinner.' },
            fracCand(k + 1, total, 'You added an extra favourable sector.')
          ]),
          explanation: 'There are ' + k + ' Red sectors out of ' + total + ' equal sectors, so P(Red) = ' + k + '/' + total + ' = ' + correct + '.',
          trap: 'Count only the equal sectors that match the event, then put that count over the total number of sectors.',
          math: { type: 'prob-frac', num: k, den: total }
        };
      }
    },
    {
      id: 'lln-ks3-coin-relative-frequency', level: 'ks3', topic: 'relative-frequency', topicLabel: 'Relative frequency',
      misconception: 'gamblers-fallacy', misconceptionLabel: "Gambler's fallacy", lessonId: 'lesson1', kind: 'procedural',
      trap: 'Relative frequency compares the number of Heads with the number of flips, not with the number of Tails.',
      generate(rng) {
        const pairs = [[6, 10], [7, 10], [8, 10], [13, 20], [14, 20], [16, 20], [15, 25], [17, 25], [18, 25], [22, 40], [26, 40], [28, 40], [28, 50], [32, 50], [34, 50], [56, 100], [58, 100], [62, 100], [64, 100]];
        const pair = pairs[pickIndex(rng, pairs.length)];
        const k = pair[0], n = pair[1];
        const contexts = [
          'A coin is flipped ' + n + ' times and lands on Heads ' + k + ' times.',
          'A drawing pin is dropped ' + n + ' times and lands point-up ' + k + ' times.',
          'A basketball player takes ' + n + ' practice shots and scores ' + k + ' of them.'
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = pctText((k / n) * 100, 1);
        const fig = n <= 40 ? { type: 'dots', total: n, filled: k, filledLabel: 'Successes' } : null;
        return {
          key: 'k=' + k + ',n=' + n + ',c=' + ctx,
          prompt: contexts[ctx] + ' What is the relative frequency of success as a percentage?',
          figure: fig,
          options: plainNumOptions(correct, [
            pctCand(((n - k) / n) * 100, 1, 'You used the failures instead of the successes.'),
            pctCand((k / (n + 10)) * 100, 1, 'You added 10 to the number of trials.'),
            pctCand(((k + 1) / n) * 100, 1, 'You added one extra success.'),
            pctCand((k / n) * 100 + 5, 1, 'You added five percentage points.')
          ]),
          explanation: 'Relative frequency = successes ÷ trials = ' + k + ' ÷ ' + n + ' = ' + correct + '.',
          trap: 'Divide by the total number of trials, not by the other outcome and not by an adjusted total.',
          math: { type: 'freq-percent', k, n, dp: 1 }
        };
      }
    },
    {
      id: 'lln-ks3-dice-probability', level: 'ks3', topic: 'sample-space', topicLabel: 'Sample space',
      misconception: 'equally-likely-slip', misconceptionLabel: 'Equally likely outcomes', lessonId: 'lesson1', kind: 'procedural',
      trap: 'A fair die has 6 equally likely outcomes; list the matching faces before writing the fraction.',
      generate(rng) {
        const events = [
          ['a number greater than 4', 2], ['a multiple of 3', 2], ['a number less than 3', 2],
          ['the number 6', 1], ['an odd number greater than 3', 1], ['a number that is not 6', 5], ['a number greater than 1', 5]
        ];
        const idx = pickIndex(rng, events.length);
        const ev = events[idx][0], k = events[idx][1];
        const correct = fracText(k, 6);
        return {
          key: 'ev=' + idx,
          prompt: 'A fair six-sided die is rolled once. What is the probability of rolling ' + ev + '? Give the answer as a fraction in its simplest form.',
          figure: { type: 'dots', total: 6, filled: k, filledLabel: 'Favourable faces' },
          options: plainNumOptions(correct, [
            fracCand(6 - k, 6, 'You counted the faces that do not match the event.'),
            { text: '6/' + k, why: 'The fraction is upside down.' },
            fracCand(k, 7, 'A die has 6 faces, not 7.'),
            fracCand(k + 1, 6, 'You included one face too many.')
          ]),
          explanation: 'Favourable faces: ' + k + ' out of 6 equally likely faces, so P = ' + k + '/6 = ' + correct + '.',
          trap: 'Every face of a fair die has the same chance, so count matching faces and divide by 6.',
          math: { type: 'prob-frac', num: k, den: 6 }
        };
      }
    },
    {
      id: 'lln-ks3-expected-count', level: 'ks3', topic: 'expected-frequency', topicLabel: 'Expected frequency',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Expected number = probability × number of trials. It is an average, not a guarantee.',
      generate(rng) {
        const combos = [[1, 3, 90], [1, 4, 60], [2, 5, 50], [3, 8, 80], [3, 10, 70], [1, 5, 120], [2, 3, 60], [5, 8, 64], [1, 6, 150], [3, 4, 48], [4, 5, 45], [7, 10, 90]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const expected = (n * pN) / pD;
        const contexts = [
          'A spinner lands on Red with probability ' + fracText(pN, pD) + '. It is spun ' + n + ' times.',
          'A biased coin lands on Heads with probability ' + fracText(pN, pD) + '. It is flipped ' + n + ' times.',
          'A game is won with probability ' + fracText(pN, pD) + '. You play ' + n + ' times.'
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = fmtFixed(expected, 0);
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n + ',c=' + ctx,
          prompt: contexts[ctx] + ' How many successes would you expect?',
          options: plainNumOptions(correct, [
            numCand(pN / pD, 2, 'That is the probability, not the expected count.'),
            numCand(n - expected, 0, 'You used the expected failures instead of successes.'),
            numCand(n / (pN / pD), 0, 'You divided by the probability instead of multiplying.'),
            numCand(expected + 2, 0, 'The expected count is exactly n × p.')
          ]),
          explanation: 'Expected successes = n × p = ' + n + ' × ' + fracText(pN, pD) + ' = ' + correct + '.',
          trap: 'Expected count = trials × probability. It is not the probability itself and not a promise.',
          math: { type: 'expected-count', num: pN, den: pD, n, dp: 0 }
        };
      }
    },
    contextTemplate({
      id: 'lln-ks3-predict-small-sample', level: 'ks3', topic: 'law-of-small-numbers', topicLabel: 'Law of small numbers',
      misconception: 'law-of-small-numbers', misconceptionLabel: 'Law of small numbers', lessonId: 'lesson2',
      trap: 'Small samples jump around. A short run does not change the true probability or create a debt.',
      slots: [
        { p: 'Maya flips a fair coin 6 times and gets 5 Heads. Which statement is most reasonable?',
          c: 'The next flip still has a 50% chance of Heads; the 5 Heads were a small-sample wobble.',
          w: ['Tails is now more likely because it is due.', 'The coin must be biased towards Heads.', 'Heads will win overall because it started ahead.'],
          y: ['Coins have no memory: the next flip is still 50/50.', '5 Heads in 6 flips can easily happen with a fair coin.', 'An early lead is usually diluted by later flips, not extended.'],
          e: 'In 6 flips, runs like 5 Heads are ordinary random variation. The true probability stays 1/2.' },
        { p: 'A fair die is rolled 8 times and scores no 6. What is the best description of the next roll?',
          c: 'Each new roll still has probability 1/6 of scoring a 6.',
          w: ['A 6 is now certain within two rolls.', 'The chance of a 6 is higher than 1/6 because 6 is overdue.', 'The die has shown that it is not fair.'],
          y: ['Probability never becomes certainty on a single future roll.', 'The die has no memory, so the chance stays 1/6.', '8 rolls without a 6 is common: (5/6)^8 is about 23%.'],
          e: 'Rolls are independent. Missing a 6 for 8 rolls does not raise the chance on the next roll.' },
        { p: 'A spinner lands on Red 4 times out of 5 spins. What should you expect over the next 50 spins?',
          c: 'The share of Red should move closer to the spinner’s true probability.',
          w: ['Red must land 46 more times to keep the share at 80%.', 'The next 50 spins must contain no Red to balance the 4.', 'The spinner’s true probability is now 80%.'],
          y: ['Later spins do not try to keep the early share.', 'Tails do not “catch up” by banning Red.', '5 spins are far too few to fix the true probability.'],
          e: 'The early 80% was noise. With more spins, the overall share settles near the true probability.' },
        { p: 'In a class survey, 3 of 4 students prefer tea. Which is the most sensible conclusion?',
          c: 'Too few students were asked to trust 75% as the true proportion.',
          w: ['Exactly 75% of the whole school prefer tea.', 'Tea is three times as popular as coffee everywhere.', 'The next student asked must prefer tea.'],
          y: ['4 students cannot represent a whole school exactly.', 'A tiny sample does not give a precise ratio for everyone.', 'No single student is forced by the previous answers.'],
          e: 'A sample of 4 is far too small: random variation is huge at that size.' },
        { p: 'A basketball player scores 4 of 5 practice free throws. What is the best next step?',
          c: 'Take more shots before estimating the player’s true success rate.',
          w: ['The player will certainly score the next throw.', 'The next throw is more likely to miss because 4 were scored.', 'The player’s true success rate is exactly 80%.'],
          y: ['An 80% sample rate is not a certainty for one throw.', 'A miss is not “due” after successes.', '5 shots give a rough guess, not an exact rate.'],
          e: 'More trials give a better estimate of the true success rate.' },
        { p: 'A bag has 10 red and 10 blue counters. Four draws with replacement gave 3 red. What is expected on the next draw?',
          c: 'Still 50% red: the bag has not changed.',
          w: ['25% red, because red has been used up.', '75% red, because red is on a run.', '100% blue, to balance the draws.'],
          y: ['Counters are replaced, so the bag still has 10 red and 10 blue.', 'A run does not change the contents of the bag.', 'Nothing forces the next draw to balance earlier ones.'],
          e: 'With replacement, every draw starts from the same 10 red and 10 blue counters.' }
      ]
    }),
    contextTemplate({
      id: 'lln-ks3-compare-samples', level: 'ks3', topic: 'sample-size', topicLabel: 'Comparing samples',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson2',
      trap: 'More trials give a more reliable estimate, even when a small sample looks more extreme.',
      slots: [
        { p: 'Ava got 6 Heads in 10 flips (60%). Ben got 55 Heads in 100 flips (55%). Whose result is the better estimate of P(Heads)?',
          c: 'Ben’s 100 flips: more trials give a more reliable estimate.',
          w: ['Ava’s 10 flips: 60% is further from 50%.', 'Both are equally reliable because both used a fair coin.', 'Ava’s 10 flips: fewer trials are easier to control.'],
          e: '100 flips have less random variation than 10, so 55% is a more reliable estimate.' },
        { p: 'A spinner shows Red 3 times in 4 spins (75%). Another shows Red 28 times in 40 spins (70%). Which result is the better estimate of P(Red)?',
          c: 'The 40-spin result is the better estimate of P(Red).',
          w: ['The 4-spin result, because 75% is higher.', 'Both estimates are equally good because both are above 50%.', 'Neither result tells us anything about the spinner.'],
          e: '40 spins reduce the effect of luck compared with 4 spins.' },
        { p: 'Two groups test whether a coin is fair. Group A flips 12 times; Group B flips 120 times. Which result is more trustworthy?',
          c: 'Group B: 120 flips give a smaller margin of error.',
          w: ['Group A: fewer flips mean fewer mistakes.', 'Both, because the coin is the same.', 'Neither: coin flips cannot be predicted at all.'],
          e: 'A bigger sample has a narrower 95% band, so Group B is more trustworthy.' },
        { p: 'A factory tests 20 bulbs and 2 fail; another tests 200 bulbs and 18 fail. Which failure rate is the better estimate for the whole factory?',
          c: 'The 200-bulb test, because the sample is larger.',
          w: ['The 20-bulb test, because 10% is a round number.', 'Both are equally good: the rates are close.', 'Neither: bulb failures are random, so samples never help.'],
          e: '200 bulbs give a much more reliable estimate than 20.' },
        { p: 'One poll asks 15 students and finds 9 walk to school; a second poll of 150 students finds 60 do. Which estimate of the walking rate is more reliable?',
          c: 'The 150-student poll: a larger sample estimates the true rate better.',
          w: ['The 15-student poll: 60% is more impressive.', 'Both: the difference is only 10 percentage points.', 'Neither: polls cannot estimate a walking rate.'],
          e: 'The sample of 150 has much less random error than the sample of 15.' },
        { p: 'A gamer wins 8 of 10 games with one controller (80%) and 60 of 100 games with another (60%). Which record better estimates the long-run win rate?',
          c: 'The 100-game record: more games reduce the effect of luck.',
          w: ['The 10-game record: 80% is higher.', 'Both are equally reliable because both used the same player.', 'Neither: a controller cannot be judged from wins.'],
          e: 'A 100-game record is a much larger sample, so 60% is the better long-run estimate.' }
      ]
    }),
    {
      id: 'lln-ks3-bag-counters', level: 'ks3', topic: 'sample-space', topicLabel: 'Sample space',
      misconception: 'equally-likely-slip', misconceptionLabel: 'Equally likely outcomes', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Add the two colours for the denominator, then put the asked colour on top.',
      generate(rng) {
        const bags = [[3, 2], [5, 3], [4, 1], [7, 2], [5, 4], [6, 5], [2, 5], [3, 7], [8, 3], [4, 6], [1, 5], [9, 4]];
        const bag = bags[pickIndex(rng, bags.length)];
        const r = bag[0], b = bag[1];
        const total = r + b;
        const contexts = [
          ['A bag contains ' + r + ' red and ' + b + ' blue counters.', 'blue'],
          ['A tub contains ' + r + ' vanilla and ' + b + ' chocolate sweets.', 'chocolate'],
          ['A box contains ' + r + ' green and ' + b + ' yellow beads.', 'yellow']
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = fracText(b, total);
        return {
          key: 'r=' + r + ',b=' + b + ',c=' + ctx,
          prompt: contexts[ctx][0] + ' One is picked at random. What is the probability that it is ' + contexts[ctx][1] + '? Give the answer as a fraction in its simplest form.',
          figure: { type: 'dots', total, filled: b, filledLabel: contexts[ctx][1] },
          options: plainNumOptions(correct, [
            fracCand(r, total, 'You counted the other colour.'),
            fracCand(b, r, 'The denominator must be the total number of items, not the other colour.'),
            { text: r + '/' + b, why: 'This compares the two colours instead of dividing by the total.' },
            fracCand(b + 1, total, 'You added one extra item.')
          ]),
          explanation: 'There are ' + b + ' items of the asked colour out of ' + total + ' in total, so the probability is ' + b + '/' + total + ' = ' + correct + '.',
          trap: 'Probability = wanted items ÷ total items.',
          math: { type: 'prob-frac', num: b, den: total }
        };
      }
    },
    {
      id: 'lln-ks3-compare-spinners', level: 'ks3', topic: 'probability-scale', topicLabel: 'Comparing probabilities',
      misconception: 'equally-likely-slip', misconceptionLabel: 'Equally likely outcomes', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Compare fractions by making the denominators the same or cross-multiplying.',
      generate(rng) {
        const pairs = [[2, 5, 1, 3], [3, 4, 4, 5], [1, 2, 3, 8], [2, 3, 5, 8], [3, 5, 1, 2], [5, 6, 4, 5], [3, 8, 1, 4], [4, 7, 3, 6], [2, 5, 3, 7], [5, 8, 2, 5]];
        const p = pairs[pickIndex(rng, pairs.length)];
        const aN = p[0], aD = p[1], bN = p[2], bD = p[3];
        const aText = 'Spinner A (' + fracText(aN, aD) + ')';
        const bText = 'Spinner B (' + fracText(bN, bD) + ')';
        const aWins = aN * bD > bN * aD;
        const correct = aWins ? aText : bText;
        return {
          key: 'pair=' + aN + '/' + aD + ':' + bN + '/' + bD,
          prompt: 'Spinner A has ' + aN + ' Red sectors out of ' + aD + ' equal sectors. Spinner B has ' + bN + ' Red sectors out of ' + bD + ' equal sectors. Which spinner is more likely to land on Red?',
          options: plainNumOptions(correct, [
            { text: aWins ? bText : aText, why: 'Compare the two fractions carefully before choosing.' },
            { text: 'They are equally likely.', why: 'The two fractions are not equal.' },
            { text: 'They cannot be compared without spinning.', why: 'Equal sectors make both probabilities exact fractions.' }
          ]),
          explanation: 'P(A) = ' + fracText(aN, aD) + ' and P(B) = ' + fracText(bN, bD) + '. Comparing them gives ' + correct + ' as the larger probability.',
          trap: 'Do not judge by the number of sectors alone: compare the fractions.',
          math: { type: 'compare-frac', aN, aD, bN, bD }
        };
      }
    },
    {
      id: 'lln-ks3-next-chance', level: 'ks3', topic: 'independence', topicLabel: 'Chance after a run',
      misconception: 'gamblers-fallacy', misconceptionLabel: "Gambler's fallacy", lessonId: 'lesson3', kind: 'procedural',
      trap: 'Independent trials have no memory: the next probability equals the original probability.',
      generate(rng) {
        const contexts = [
          ['A fair coin has landed Heads 4 times in a row.', 1, 2],
          ['A fair die has shown no 6 in 5 rolls.', 1, 6],
          ['A fair spinner has probability 1/4 of Red and has missed Red 3 times in a row.', 1, 4],
          ['A wheel wins 20% of the time and has lost 6 spins in a row.', 1, 5],
          ['A bag with replacement has 2 blue counters out of 5; the last 4 draws were not blue.', 2, 5],
          ['A player scores 80% of free throws and has missed the last 3.', 4, 5],
          ['A fair coin has landed Tails 3 times in a row.', 1, 2]
        ];
        const idx = pickIndex(rng, contexts.length);
        const ctx = contexts[idx];
        const pN = ctx[1], pD = ctx[2];
        const correct = fracText(pN, pD);
        const asked = pD === 5 && pN === 1 ? 'win (as a fraction)' : pD === 5 && pN === 2 ? 'be blue (as a fraction)' : pD === 5 ? 'be scored (as a fraction)' : 'match the stated event (as a fraction)';
        const candidates = [
          fracCand(pD - pN, pD, 'The complement is not the chance of the event.'),
          { text: '1', why: 'A run does not make the next result certain.' },
          { text: '0', why: 'A run does not make the next result impossible.' },
          fracCand(1, pD, 'The chance has not dropped to 1 over the number of sides.'),
          fracCand(pN, pD + 1, 'The probability does not shrink after a run.')
        ];
        return {
          key: 'ctx=' + idx,
          prompt: ctx[0] + ' What is the probability that the next trial will ' + asked + '?',
          options: plainNumOptions(correct, candidates),
          explanation: 'Independent trials have no memory, so the probability is unchanged: ' + correct + '.',
          trap: 'A run of misses does not create a debt: the original probability still applies.',
          math: { type: 'prob-frac', num: pN, den: pD }
        };
      }
    }
  ];
}

/* ============================== GCSE Foundation (9 templates) ============================== */

function gfBank() {
  return [
    {
      id: 'lln-gf-experimental-frequency', level: 'gcse-f', topic: 'relative-frequency', topicLabel: 'Experimental probability',
      misconception: 'law-of-small-numbers', misconceptionLabel: 'Law of small numbers', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Experimental probability = successes ÷ trials; compare it with theory only after enough trials.',
      generate(rng) {
        const pairs = [[17, 40], [23, 50], [31, 80], [42, 100], [33, 60], [19, 25], [27, 40], [41, 50], [57, 80], [61, 100], [29, 40], [37, 50]];
        const pair = pairs[pickIndex(rng, pairs.length)];
        const k = pair[0], n = pair[1];
        const contexts = [
          'A spinner lands on Red ' + k + ' times in ' + n + ' spins.',
          'A bus is late ' + k + ' times on ' + n + ' school days.',
          'A seed germinates in ' + k + ' of ' + n + ' plant pots.'
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = pctText((k / n) * 100, 1);
        return {
          key: 'k=' + k + ',n=' + n + ',c=' + ctx,
          prompt: contexts[ctx] + ' What is the experimental probability as a percentage?',
          options: plainNumOptions(correct, [
            pctCand(((n - k) / n) * 100, 1, 'You used the cases where the event did not happen.'),
            pctCand((k / (n + 10)) * 100, 1, 'Divide by the number of trials, not by trials plus ten.'),
            pctCand(((k + 1) / n) * 100, 1, 'You added one extra success.'),
            pctCand((k / n) * 100 + 5, 1, 'You added five percentage points.')
          ]),
          explanation: 'Experimental probability = ' + k + ' ÷ ' + n + ' = ' + correct + '.',
          trap: 'Divide the number of successes by the total number of trials.',
          math: { type: 'freq-percent', k, n, dp: 1 }
        };
      }
    },
    {
      id: 'lln-gf-expected-frequency', level: 'gcse-f', topic: 'expected-frequency', topicLabel: 'Expected frequency',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'lesson2', kind: 'procedural',
      trap: 'Expected frequency = n × p. It is what averages out, not exactly what must happen.',
      generate(rng) {
        const combos = [[3, 8, 240], [2, 5, 150], [5, 12, 180], [1, 6, 300], [4, 9, 180], [7, 10, 250], [3, 7, 210], [5, 9, 270], [2, 3, 210], [3, 10, 400]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const exp = (n * pN) / pD;
        const contexts = [
          'A seed germinates with probability ' + fracText(pN, pD) + '. A gardener plants ' + n + ' seeds.',
          'A biased spinner lands on Blue with probability ' + fracText(pN, pD) + '. It is spun ' + n + ' times.',
          'A machine makes a faulty item with probability ' + fracText(pN, pD) + '. It makes ' + n + ' items.'
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = fmtFixed(exp, 0);
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n + ',c=' + ctx,
          prompt: contexts[ctx] + ' What is the expected number?',
          options: plainNumOptions(correct, [
            numCand(pN / pD, 3, 'That is the probability, not the expected frequency.'),
            numCand(n - exp, 0, 'You found the expected number of the other outcome.'),
            numCand(n / (pN / pD), 0, 'You divided by the probability instead of multiplying.'),
            numCand(exp + 3, 0, 'Multiply n by p to get the expectation.')
          ]),
          explanation: 'Expected frequency = n × p = ' + n + ' × ' + fracText(pN, pD) + ' = ' + correct + '.',
          trap: 'Expected frequency is an average over many repeats, so the actual count can differ.',
          math: { type: 'expected-count', num: pN, den: pD, n, dp: 0 }
        };
      }
    },
    {
      id: 'lln-gf-compare-exp-theory', level: 'gcse-f', topic: 'experimental-vs-theoretical', topicLabel: 'Experimental vs theoretical',
      misconception: 'law-of-small-numbers', misconceptionLabel: 'Law of small numbers', lessonId: 'lesson1', kind: 'procedural',
      trap: 'A small experiment can differ from theory by luck; more trials reduce the gap.',
      generate(rng) {
        const exps = [
          { what: 'A coin is flipped', pN: 1, pD: 2, pairs: [[12, 20], [22, 40], [45, 100], [58, 100]] },
          { what: 'A fair die is rolled and sixes are counted', pN: 1, pD: 6, pairs: [[5, 24], [12, 60], [21, 120], [31, 180]] },
          { what: 'A fair spinner is spun and Red is counted', pN: 1, pD: 4, pairs: [[8, 25], [12, 40], [22, 100], [28, 120]] },
          { what: 'A wheel that wins 1 time in 5 is spun and wins are counted', pN: 1, pD: 5, pairs: [[7, 25], [15, 50], [18, 100], [24, 120]] }
        ];
        const e = exps[pickIndex(rng, exps.length)];
        const pair = e.pairs[pickIndex(rng, e.pairs.length)];
        const k = pair[0], n = pair[1];
        const expPct = pctText((k / n) * 100, 1);
        const theoPct = pctText(100 / e.pD * e.pN, 1);
        const correct = 'The experimental probability is ' + expPct + ', close to the theoretical ' + theoPct + '; more trials should bring it closer.';
        return {
          key: 'e=' + e.pD + ',k=' + k + ',n=' + n,
          prompt: e.what + ' ' + n + ' times: the event happens ' + k + ' times (' + expPct + '). The theoretical probability is ' + theoPct + '. Which conclusion is best?',
          options: [
            opt(correct, true),
            wrong('The theoretical probability has changed to ' + expPct + '.', 'The theoretical probability stays fixed; only the experiment varies.'),
            wrong('The results prove the model is biased.', 'One small experiment is weak evidence; the shares are close.'),
            wrong('The next trial must land on the event to catch up.', 'Future trials are independent and do not repay past gaps.')
          ],
          explanation: 'With ' + n + ' trials the experimental share is ' + expPct + ', which is near the theoretical ' + theoPct + '. More trials narrow the gap.',
          trap: 'Compare the experimental share with the fixed theoretical value; do not expect exact agreement in small samples.',
          math: { type: 'freq-percent', k, n, dp: 1 }
        };
      }
    },
    {
      id: 'lln-gf-best-estimate', level: 'gcse-f', topic: 'sample-size', topicLabel: 'Best estimate',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson3', kind: 'procedural',
      trap: 'The largest number of trials gives the most reliable estimate.',
      generate(rng) {
        const contexts = [
          { s: 'Four students roll a die and count sixes.', unit: 'rolls' },
          { s: 'Four students spin a spinner and count Red results.', unit: 'spins' },
          { s: 'Four students flip a coin and count Heads.', unit: 'flips' },
          { s: 'Four students draw a card with replacement and count aces.', unit: 'draws' }
        ];
        const ctx = pickIndex(rng, contexts.length);
        const pool = [5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200];
        const counts = shuffleWith(rng, pool).slice(0, 4);
        const names = shuffleWith(rng, ['Ava', 'Ben', 'Chloe', 'Dan', 'Esme', 'Finn', 'Grace', 'Hugo', 'Iris', 'Jack']).slice(0, 4);
        let best = 0;
        for (let i = 1; i < 4; i++) if (counts[i] > counts[best]) best = i;
        const texts = names.map((name, i) => name + ' (' + counts[i] + ' ' + contexts[ctx].unit + ')');
        const correct = texts[best];
        return {
          key: 'c=' + ctx + ',n=' + counts.join('-') + ',names=' + names.join('-'),
          prompt: contexts[ctx].s + ' Whose estimate of the probability is most reliable?',
          options: plainNumOptions(correct, [
            { text: texts[(best + 1) % 4], why: 'Fewer trials give a less reliable estimate.' },
            { text: texts[(best + 2) % 4], why: 'The estimate improves with the number of trials.' },
            { text: texts[(best + 3) % 4], why: 'Check which student used the most trials.' }
          ]),
          explanation: names[best] + ' used the most trials (' + counts[best] + '), so random variation has the smallest effect on that estimate.',
          trap: 'More trials means a better estimate, even if another student’s percentage looks closer to a guess.',
          math: { type: 'max-count', names, counts, unit: contexts[ctx].unit }
        };
      }
    },
    contextTemplate({
      id: 'lln-gf-fairness-conclusion', level: 'gcse-f', topic: 'expected-frequency', topicLabel: 'Expected frequency',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'lesson2',
      trap: 'An expected count is an average; real counts vary around it by chance.',
      slots: [
        { p: 'A six-sided die is rolled 60 times. Each face appears between 7 and 13 times. Is there evidence the die is unfair?',
          c: 'No: these counts are ordinary variation for 60 rolls of a fair die.',
          w: ['Yes: a fair die must show each face exactly 10 times.', 'Yes: any face below 10 shows bias.', 'No: a die can never be shown to be unfair.'],
          e: 'Fair dice vary around 10 per face in 60 rolls; counts between 7 and 13 are typical.' },
        { p: 'A coin is flipped 10 times and gives 8 Heads. What is the best conclusion?',
          c: 'Not enough evidence of bias: 8 Heads in 10 flips can happen with a fair coin.',
          w: ['The coin is biased: 80% is far from 50%.', 'The coin is fair: exactly 5 Heads is expected in 10 flips.', 'The coin will give 8 Heads in every 10 flips.'],
          e: 'A fair coin gives at least 8 Heads in 10 flips fairly often, so 8 is not strong evidence.' },
        { p: 'A spinner has 4 equal colours. In 40 spins, Red appears 9 times. What does this suggest?',
          c: '9 of 40 is close to the expected 10, so this is consistent with a fair spinner.',
          w: ['Red is unfair because it did not land exactly 10 times.', 'Red is twice as likely as the others.', 'The spinner must be broken.'],
          e: 'The expected count is 10; landing 9 times is normal random variation.' },
        { p: 'A school expects 120 pupils on a trip (probability 0.6 each). In fact 118 attend. Is this reasonable?',
          c: 'Yes: 120 is an average, not a guarantee, and 118 is close.',
          w: ['No: 118 shows the probability is wrong.', 'No: exactly 120 must attend if p = 0.6.', 'Yes, because expectations never vary.'],
          e: 'Expected values describe the long-run average; one outcome can be 118.' },
        { p: 'A machine makes 50 items at an expected 4% fault rate (expected 2 faulty). One batch has 4 faulty. Best conclusion?',
          c: 'A small variation from the expected 2 is normal; one batch is weak evidence.',
          w: ['The fault rate has doubled to 8%.', 'The expected number must have been wrong.', 'The machine is certainly faulty.'],
          e: 'Expected 2, observed 4: a difference this small can happen by chance.' },
        { p: 'A coin lands Heads 6 times in a row. What is the best statement about the coin?',
          c: 'Six Heads in a row can happen by chance; check a longer run before claiming bias.',
          w: ['The coin is definitely biased towards Heads.', 'The coin is due for a Tails next.', 'A fair coin can never show six Heads in a row.'],
          e: 'A run of 6 happens with probability 1/64 for any particular run of 6 flips; that is rare but possible.' }
      ]
    }),
    {
      id: 'lln-gf-band-visual', level: 'gcse-f', topic: 'sampling-band', topicLabel: '95% band',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Band misinterpretation', lessonId: 'lesson4', kind: 'procedural',
      trap: 'A 95% band is wide for small n and narrow for large n; an outside value is unusual, not impossible.',
      generate(rng) {
        const ns = [25, 50, 100, 200, 400, 900, 225, 1600];
        const n = ns[pickIndex(rng, ns.length)];
        const b = bandNormal(0.5, n, 1.96);
        const lo = b.lo, hi = b.hi;
        const correct = pctText(hi * 100 + 2, 1);
        const insideA = pctText(lo * 100 + Math.min(2, ((hi - lo) * 100) / 4), 1);
        const insideB = pctText(hi * 100 - 1, 1);
        return {
          key: 'n=' + n,
          prompt: 'A fair coin is flipped ' + n + ' times. The 95% band for the share of Heads is ' + pctText(lo * 100, 1) + ' to ' + pctText(hi * 100, 1) + '. Which percentage lies OUTSIDE the band?',
          figure: { type: 'band', lo, hi, p: 0.5, marker: Math.min(1, hi + 0.02), markerLabel: '?' },
          options: plainNumOptions(correct, [
            { text: pctText(50, 1), why: '50% is the centre of the band, so it is inside.' },
            { text: insideA, why: 'This lies between the lower edge and the centre.' },
            { text: insideB, why: 'This lies just below the upper edge, so it is inside.' },
            { text: pctText(lo * 100 - 2, 1), why: 'This lies below the lower edge, so it is also outside — but only one option can be right.' }
          ]),
          explanation: 'The band runs from ' + pctText(lo * 100, 1) + ' to ' + pctText(hi * 100, 1) + '. The value ' + correct + ' is above the upper edge, so it is outside.',
          trap: 'Read the band edges carefully: a value is outside only if it is below the lower edge or above the upper edge.',
          math: { type: 'band-edge', pNum: 1, pDen: 2, n, z: 1.96, dp: 1, side: 'hi', add: 2 }
        };
      }
    },
    {
      id: 'lln-gf-band-width', level: 'gcse-f', topic: 'sampling-band', topicLabel: 'Band width',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson4', kind: 'procedural',
      trap: 'Quadrupling n halves the 95% band width because width scales with 1/√n.',
      generate(rng) {
        const pairs = [[25, 100, 2], [100, 400, 2], [50, 450, 3], [100, 900, 3], [400, 1600, 2], [225, 900, 2]];
        const p = pairs[pickIndex(rng, pairs.length)];
        const nA = p[0], nB = p[1];
        const correct = fmtFixed(p[2], 0) + ' times as wide';
        return {
          key: 'nA=' + nA + ',nB=' + nB,
          prompt: 'A 95% band is drawn for ' + nA + ' trials and for ' + nB + ' trials of the same experiment. The band for ' + nA + ' trials is about how many times as wide as the band for ' + nB + ' trials?',
          options: plainNumOptions(correct, [
            { text: '4 times as wide', why: 'Width scales with √(nB/nA), not with nB/nA.' },
            { text: 'The same width', why: 'More trials give a narrower band.' },
            { text: 'Half as wide', why: 'The larger number of trials has the narrower band.' },
            { text: 'It is impossible to compare bands.', why: 'Bands for the same probability can be compared directly.' }
          ]),
          explanation: 'Band width is proportional to 1/√n, so the ratio is √(' + nB + '/' + nA + ') = ' + p[2] + '.',
          trap: 'Multiply n by 4 to halve the width; multiply n by 9 to divide the width by 3.',
          math: { type: 'band-ratio', nA, nB }
        };
      }
    },
    contextTemplate({
      id: 'lln-gf-long-run-settle', level: 'gcse-f', topic: 'law-of-large-numbers', topicLabel: 'Law of large numbers',
      misconception: 'law-of-small-numbers', misconceptionLabel: 'Law of small numbers', lessonId: 'lesson2',
      trap: 'As trials increase, the relative frequency settles near the theoretical probability; it does not have to be exact.',
      slots: [
        { p: 'What happens to experimental probability as the number of trials increases?',
          c: 'It tends to get closer to the theoretical probability.',
          w: ['It always reaches exactly the theoretical probability after 100 trials.', 'It moves further from the theoretical probability.', 'It becomes impossible to predict.'],
          e: 'Long-run relative frequency settles near theory; exact equality is not guaranteed.' },
        { p: 'A fair coin is flipped 1,000 times instead of 10 times. What changes?',
          c: 'The share of Heads is likely to be closer to 50%.',
          w: ['Heads is certain to be exactly 50%.', 'The share of Heads is likely to move further from 50%.', 'Each flip becomes more likely to be Heads.'],
          e: 'More flips average out random variation, so the share usually lands nearer 50%.' },
        { p: 'Why does a small sample often give a misleading result?',
          c: 'Random variation has a bigger effect when there are few trials.',
          w: ['Small samples are always biased.', 'Probability does not apply to small samples.', 'Small samples contain more information than large ones.'],
          e: 'With few trials, one or two lucky results can move the percentage a long way.' },
        { p: 'A spinner lands on Red 25% of the time but gives 60% Red in 10 spins. What do you expect from 1,000 spins?',
          c: 'The percentage of Red should get closer to 25%.',
          w: ['Red should stay near 60%.', 'Red should drop to 0% for a while to make up.', 'Each spin should become less likely to land on Red.'],
          e: 'The 60% was noise; over 1,000 spins the share settles near 25%.' },
        { p: 'Which statement about the Law of Large Numbers is correct?',
          c: 'Long-run relative frequency settles near the theoretical probability.',
          w: ['Every short run must match the theoretical probability.', 'The law only works for coins.', 'The law says past outcomes must be repaid.'],
          e: 'The LLN describes the long-run limit, not a rule for short runs.' },
        { p: 'A simulation runs for 5 trials and then for 5,000 trials. Which result better estimates the true probability?',
          c: 'The 5,000-trial result, because random noise averages out.',
          w: ['The 5-trial result, because it is quicker.', 'Both give exactly the true probability.', 'Neither, because simulations are random.'],
          e: 'More simulated trials reduce random error in the estimate.' }
      ]
    }),
    contextTemplate({
      id: 'lln-gf-misleading-sample', level: 'gcse-f', topic: 'sampling', topicLabel: 'Representative samples',
      misconception: 'base-rate-neglect', misconceptionLabel: 'Unrepresentative sample', lessonId: 'lesson2',
      trap: 'A sample must represent the whole group; a big sample from the wrong group is still misleading.',
      slots: [
        { p: 'A poll asks only members of a chess club for their favourite sportsperson. Why is the result misleading for the whole town?',
          c: 'The sample is not representative: chess club members may differ from the town.',
          w: ['The sample is too honest.', 'A poll is always misleading if it is about sport.', 'The sample size is large enough, so it is fine.'],
          e: 'The group polled is not typical of the whole town, so the result is biased.' },
        { p: 'A website asks visitors to vote on a new logo. Why can the result be biased?',
          c: 'People who choose to vote may differ from the wider audience.',
          w: ['Online votes are always accurate.', 'The logo question is too hard.', 'Because the vote is anonymous.'],
          e: 'Self-selected voters are not a random sample of the audience.' },
        { p: 'A supermarket surveys shoppers on Saturday morning about opening hours. What is the weakness?',
          c: 'It misses people who shop at other times.',
          w: ['Saturday shoppers are always random.', 'It has no weakness because the sample is large.', 'The survey should have used a coin toss.'],
          e: 'Saturday-morning shoppers may have different views from weekday or evening shoppers.' },
        { p: 'To estimate the number of words in a book, a student checks only the first 10 pages. What is the problem?',
          c: 'The pages may not represent the rest of the book.',
          w: ['The first pages are always the longest.', 'Ten pages are too many.', 'There is no problem: pages are random.'],
          e: 'Chapters and pages differ; the first pages are not a random sample.' },
        { p: 'A school records heights of basketball players to estimate the average height of all students. What is the bias?',
          c: 'Basketball players are likely taller than the average student.',
          w: ['Height cannot be measured.', 'The sample is too random.', 'There is no bias if all basketball players answer.'],
          e: 'The group chosen is unusual for height, so it overestimates the school average.' },
        { p: 'A car maker tests a new tyre only on dry roads in summer. Why is the test limited?',
          c: 'It does not represent wet, cold or worn-road conditions.',
          w: ['Summer tyres are always better.', 'The test used too many cars.', 'Dry roads make every tyre equal.'],
          e: 'Testing only one condition cannot show how the tyre behaves in others.' }
      ]
    })
  ];
}

/* ============================== GCSE Higher (9 templates) ============================== */

function ghBank() {
  return [
    {
      id: 'lln-gh-conditional-table', level: 'gcse-h', topic: 'conditional-probability', topicLabel: 'Conditional probability',
      misconception: 'conditional-inversion', misconceptionLabel: 'Conditional inversion', lessonId: 'lesson3', kind: 'procedural',
      trap: 'P(A | B) divides by the group after the bar (the condition), not by everyone.',
      generate(rng) {
        const tables = [
          { rows: ['Walk', 'Bus'], cols: ['Year 10', 'Year 11'], a: 14, b: 10, c: 6, d: 20 },
          { rows: ['Cats', 'Dogs'], cols: ['Boys', 'Girls'], a: 12, b: 18, c: 8, d: 12 },
          { rows: ['Tea', 'Coffee'], cols: ['Staff', 'Students'], a: 15, b: 9, c: 10, d: 16 },
          { rows: ['Pass', 'Fail'], cols: ['Mr Lee', 'Ms Cole'], a: 18, b: 21, c: 4, d: 7 },
          { rows: ['Drama', 'Sport'], cols: ['Year 9', 'Year 10'], a: 8, b: 15, c: 10, d: 17 },
          { rows: ['Red', 'Blue'], cols: ['Small', 'Large'], a: 9, b: 14, c: 11, d: 16 }
        ];
        const ti = pickIndex(rng, tables.length);
        const tb = tables[ti];
        const qi = pickIndex(rng, 4);
        let num, den, cond, target, otherNum, otherDen, compNum, compDen;
        if (qi === 0) { cond = tb.cols[0]; target = tb.rows[0]; num = tb.a; den = tb.a + tb.c; otherNum = tb.a; otherDen = tb.a + tb.b; compNum = tb.c; compDen = tb.a + tb.c; }
        else if (qi === 1) { cond = tb.rows[0]; target = tb.cols[0]; num = tb.a; den = tb.a + tb.b; otherNum = tb.a; otherDen = tb.a + tb.c; compNum = tb.b; compDen = tb.a + tb.b; }
        else if (qi === 2) { cond = tb.cols[1]; target = tb.rows[1]; num = tb.d; den = tb.b + tb.d; otherNum = tb.d; otherDen = tb.c + tb.d; compNum = tb.b; compDen = tb.b + tb.d; }
        else { cond = tb.rows[1]; target = tb.cols[1]; num = tb.d; den = tb.c + tb.d; otherNum = tb.d; otherDen = tb.b + tb.d; compNum = tb.c; compDen = tb.c + tb.d; }
        const total = tb.a + tb.b + tb.c + tb.d;
        const correct = fracText(num, den);
        const figure = {
          type: 'table',
          caption: 'Counts by ' + tb.rows[0] + '/' + tb.rows[1] + ' and ' + tb.cols[0] + '/' + tb.cols[1],
          headers: ['', tb.cols[0], tb.cols[1]],
          rows: [[tb.rows[0], String(tb.a), String(tb.b)], [tb.rows[1], String(tb.c), String(tb.d)]]
        };
        return {
          key: 't=' + ti + ',q=' + qi,
          prompt: 'The table shows ' + tb.rows[0].toLowerCase() + ' and ' + tb.rows[1].toLowerCase() + ' counts by ' + tb.cols[0] + ' and ' + tb.cols[1] + '. One person is chosen at random from the ' + cond + ' group. What is the probability that they are in the ' + target + ' group?',
          figure,
          options: plainNumOptions(correct, [
            fracCand(otherNum, otherDen, 'You conditioned on the wrong group: P(A | B) is not P(B | A).'),
            fracCand(compNum, compDen, 'You counted the other outcome inside the same group.'),
            fracCand(num, total, 'You divided by everyone instead of the condition group.'),
            fracCand(compNum, compDen + 1, 'The denominator is the size of the condition group.')
          ]),
          explanation: 'Restrict to the ' + cond + ' group (' + den + ' people). ' + num + ' of them are in the ' + target + ' group, so the probability is ' + num + '/' + den + ' = ' + correct + '.',
          trap: 'After a condition, the denominator is the size of that condition group only.',
          math: { type: 'prob-frac', num, den }
        };
      }
    },
    {
      id: 'lln-gh-set-notation', level: 'gcse-h', topic: 'set-notation', topicLabel: 'Set notation and independence',
      misconception: 'independence-confusion', misconceptionLabel: 'Independence confusion', lessonId: 'lesson1', kind: 'procedural',
      trap: 'For independent events P(A ∩ B) = P(A) × P(B), and P(A ∪ B) = P(A) + P(B) − P(A ∩ B).',
      generate(rng) {
        const pairs = [[2, 5, 1, 3], [1, 2, 1, 4], [1, 2, 2, 5], [1, 3, 3, 4], [1, 3, 2, 5], [2, 3, 1, 4], [3, 4, 1, 3], [2, 5, 1, 2], [3, 5, 1, 2], [1, 4, 2, 5], [2, 3, 3, 5], [3, 4, 2, 5]];
        const p = pairs[pickIndex(rng, pairs.length)];
        const aN = p[0], aD = p[1], bN = p[2], bD = p[3];
        const q = pickIndex(rng, 2);
        const den = aD * bD;
        const abNum = aN * bN;
        const sumNum = aN * bD + bN * aD;
        const unionNum = sumNum - abNum;
        const correct = q === 0 ? fracText(abNum, den) : fracText(unionNum, den);
        const aText = fracText(aN, aD), bText = fracText(bN, bD);
        const candidates = q === 0
          ? [fracCand(unionNum, den, 'P(A ∪ B) adds too much: use P(A) × P(B) for independent events.'), fracCand(sumNum, den, 'You added the probabilities instead of multiplying.'), fracCand(den - abNum, den, 'That is the complement of P(A ∩ B).')]
          : [fracCand(abNum, den, 'That is P(A ∩ B), not P(A ∪ B).'), fracCand(sumNum, den, 'You forgot to subtract the overlap P(A ∩ B).'), fracCand(den - unionNum, den, 'That is the complement of P(A ∪ B).')];
        const symbol = q === 0 ? '∩' : '∪';
        return {
          key: 'p=' + p.join('/') + ',q=' + q,
          prompt: 'A and B are independent events with P(A) = ' + aText + ' and P(B) = ' + bText + '. Find P(A ' + symbol + ' B). Give the answer as a fraction in its simplest form.',
          options: plainNumOptions(correct, candidates),
          explanation: 'Independence gives P(A ∩ B) = ' + aText + ' × ' + bText + ' = ' + fracText(abNum, den) + '. ' + (q === 0 ? 'So P(A ∩ B) = ' + correct + '.' : 'Then P(A ∪ B) = P(A) + P(B) − P(A ∩ B) = ' + correct + '.'),
          trap: 'Multiply for “and” when independent; add and subtract the overlap for “or”.',
          math: { type: 'prob-frac', num: q === 0 ? abNum : unionNum, den }
        };
      }
    },
    {
      id: 'lln-gh-independence-check', level: 'gcse-h', topic: 'independence', topicLabel: 'Testing independence',
      misconception: 'independence-confusion', misconceptionLabel: 'Independence confusion', lessonId: 'lesson3', kind: 'procedural',
      trap: 'A and B are independent exactly when P(A ∩ B) = P(A) × P(B).',
      generate(rng) {
        const combos = [
          [1, 2, 1, 3, 1, 6], [1, 2, 2, 5, 1, 5], [1, 4, 2, 3, 1, 6], [2, 3, 3, 4, 1, 2], [1, 2, 1, 2, 1, 4], [1, 3, 3, 5, 1, 5], [3, 4, 1, 2, 3, 8], [2, 5, 1, 2, 1, 5], [1, 5, 2, 3, 2, 15], [3, 5, 1, 3, 1, 5],
          [1, 2, 1, 3, 1, 4], [2, 3, 3, 4, 1, 3], [1, 2, 1, 2, 1, 3], [1, 4, 2, 3, 1, 4], [1, 3, 3, 5, 1, 3], [3, 5, 1, 3, 1, 6], [2, 5, 1, 2, 1, 4], [1, 5, 2, 3, 1, 6], [3, 4, 1, 2, 1, 2], [1, 2, 2, 5, 1, 4]
        ];
        const c = combos[pickIndex(rng, combos.length)];
        const aN = c[0], aD = c[1], bN = c[2], bD = c[3], cN = c[4], cD = c[5];
        const independent = aN * bN * cD === cN * aD * bD;
        const yesA = 'Yes, because P(A) × P(B) = P(A ∩ B)';
        const noA = 'No, because P(A) × P(B) ≠ P(A ∩ B)';
        const yesB = 'Yes, because P(A) + P(B) is greater than 1';
        const noB = 'No, because P(A ∩ B) must be greater than P(A) + P(B)';
        const correct = independent ? yesA : noA;
        const prodText = fracText(aN * bN, aD * bD);
        const cText = fracText(cN, cD);
        return {
          key: 'a=' + c.slice(0, 2).join('/') + ',b=' + c.slice(2, 4).join('/') + ',c=' + c.slice(4).join('/'),
          prompt: 'For two events A and B, P(A) = ' + fracText(aN, aD) + ', P(B) = ' + fracText(bN, bD) + ' and P(A ∩ B) = ' + cText + '. Are A and B independent?',
          options: [opt(correct, true), wrong(independent ? noA : yesA, 'Compare P(A) × P(B) with P(A ∩ B).'), wrong(yesB, 'Independence is about multiplying probabilities, not adding them.'), wrong(noB, 'P(A ∩ B) can never exceed either probability.')],
          explanation: 'P(A) × P(B) = ' + prodText + ' and P(A ∩ B) = ' + cText + '. They are ' + (independent ? 'equal, so the events are independent.' : 'not equal, so the events are not independent.'),
          trap: 'Test independence by comparing P(A) × P(B) with P(A ∩ B).',
          math: { type: 'independence', aN, aD, bN, bD, cN, cD, expect: independent ? 'yes' : 'no' }
        };
      }
    },
    {
      id: 'lln-gh-without-replacement', level: 'gcse-h', topic: 'without-replacement', topicLabel: 'Without replacement',
      misconception: 'independence-confusion', misconceptionLabel: 'Independence confusion', lessonId: 'lesson2', kind: 'procedural',
      trap: 'Without replacement, the first pick changes the totals for the second pick.',
      generate(rng) {
        const bags = [[6, 4], [5, 3], [7, 5], [4, 6], [8, 2], [3, 5], [9, 3], [6, 6], [7, 3], [5, 6]];
        const bag = bags[pickIndex(rng, bags.length)];
        const r = bag[0], b = bag[1];
        const q = pickIndex(rng, 2);
        let num, den, prompt, candidates;
        if (q === 0) {
          num = r * (r - 1); den = (r + b) * (r + b - 1);
          prompt = 'A bag contains ' + r + ' red and ' + b + ' blue counters. Two counters are taken at random without replacement. What is the probability that both are red? Give the answer as a fraction in its simplest form.';
          candidates = [fracCand(r * r, (r + b) * (r + b), 'That is the answer with replacement: the totals do not drop.'), fracCand(r, r + b, 'That is the probability for the first counter only.'), fracCand(r - 1, r + b - 1, 'You changed the numerator without keeping both draws.'), fracCand(r * (r - 1), (r + b) * (r + b), 'The second draw has one fewer counter in total.')];
        } else {
          num = r - 1; den = r + b - 1;
          prompt = 'A bag contains ' + r + ' red and ' + b + ' blue counters. A counter is taken and is red. What is the probability that the next counter is also red? Give the answer as a fraction in its simplest form.';
          candidates = [fracCand(r, r + b, 'You forgot that one red counter has already been removed.'), fracCand(r - 1, r + b, 'The total must drop by one as well.'), fracCand(r, r + b - 1, 'The number of red counters must drop by one too.'), fracCand(r - 1, r + b - 2, 'Only one counter was removed, so subtract 1 from the total.')];
        }
        const correct = fracText(num, den);
        return {
          key: 'r=' + r + ',b=' + b + ',q=' + q,
          prompt,
          options: plainNumOptions(correct, candidates),
          explanation: 'After one red counter is removed, ' + (r - 1) + ' red counters remain out of ' + (r + b - 1) + ' counters. ' + (q === 0 ? 'So P(both red) = ' + r + '/' + (r + b) + ' × ' + (r - 1) + '/' + (r + b - 1) + ' = ' + correct + '.' : 'So the probability is ' + (r - 1) + '/' + (r + b - 1) + ' = ' + correct + '.'),
          trap: 'Without replacement, subtract 1 from the total and from the colour picked.',
          math: { type: 'prob-frac', num, den }
        };
      }
    },
    {
      id: 'lln-gh-gamblers-fallacy', level: 'gcse-h', topic: 'independence', topicLabel: 'Independence and runs',
      misconception: 'gamblers-fallacy', misconceptionLabel: "Gambler's fallacy", lessonId: 'lesson3', kind: 'procedural',
      trap: 'Independent events have no memory: P(next) = P(original), whatever happened before.',
      generate(rng) {
        const contexts = [
          ['A bag with replacement has 3 green counters out of 8; the last 5 draws were not green.', 3, 8],
          ['A fair die has shown no 6 in 6 rolls.', 1, 6],
          ['A fair spinner has probability 1/4 of Red and has missed Red 4 times in a row.', 1, 4],
          ['A wheel wins 20% of the time and has lost 7 spins in a row.', 1, 5],
          ['A bag with replacement has 2 blue counters out of 5; the last 4 draws were not blue.', 2, 5],
          ['A player scores 80% of free throws and has missed the last 3.', 4, 5]
        ];
        const idx = pickIndex(rng, contexts.length);
        const ctx = contexts[idx];
        const pN = ctx[1], pD = ctx[2];
        const correct = fracText(pN, pD);
        return {
          key: 'ctx=' + idx,
          prompt: ctx[0] + ' What is the probability that the next trial is a success (as a fraction)?',
          options: plainNumOptions(correct, [
            fracCand(pD - pN, pD, 'The complement is the chance of failure, not success.'),
            { text: '1', why: 'A run of misses does not make the next trial certain.' },
            { text: '0', why: 'Past misses do not make success impossible.' },
            fracCand(1, pD, 'The chance does not fall to 1 over the number of outcomes.')
          ]),
          explanation: 'The trials are independent, so the probability stays ' + correct + '.',
          trap: 'Runs do not create a debt: independent trials keep the same probability.',
          math: { type: 'prob-frac', num: pN, den: pD }
        };
      }
    },
    {
      id: 'lln-gh-expected-frequency', level: 'gcse-h', topic: 'expected-frequency', topicLabel: 'Expected frequency',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Expected is not guaranteed', lessonId: 'lesson2', kind: 'procedural',
      trap: 'Expected frequency = n × p, even when p is a decimal or a fraction.',
      generate(rng) {
        const combos = [[3, 20, 200], [7, 50, 300], [4, 25, 150], [1, 8, 240], [9, 20, 120], [3, 10, 250], [11, 50, 200], [2, 5, 85], [5, 8, 96], [3, 4, 92]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const exp = (n * pN) / pD;
        const contexts = [
          'A game is won with probability ' + fracText(pN, pD) + '. You play ' + n + ' games.',
          'A call is answered with probability ' + fracText(pN, pD) + '. There are ' + n + ' calls.',
          'A counter drawn with replacement is red with probability ' + fracText(pN, pD) + '. There are ' + n + ' draws.'
        ];
        const ctx = pickIndex(rng, contexts.length);
        const correct = fmtFixed(exp, 0);
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n + ',c=' + ctx,
          prompt: contexts[ctx] + ' What is the expected number?',
          options: plainNumOptions(correct, [
            numCand(pN / pD, 3, 'That is the probability, not the expected frequency.'),
            numCand(n - exp, 0, 'You found the expected number of failures.'),
            numCand(n / (pN / pD), 0, 'You divided by p instead of multiplying.'),
            numCand(exp + 4, 0, 'Multiply n by p exactly.')
          ]),
          explanation: 'Expected frequency = n × p = ' + n + ' × ' + fracText(pN, pD) + ' = ' + correct + '.',
          trap: 'Expected does not mean guaranteed: actual counts vary around it.',
          math: { type: 'expected-count', num: pN, den: pD, n, dp: 0 }
        };
      }
    },
    {
      id: 'lln-gh-band95-width', level: 'gcse-h', topic: 'sampling-band', topicLabel: '95% band',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson4', kind: 'procedural',
      trap: 'The 95% band is p ± 1.96 × √(p(1 − p)/n); it narrows as n grows.',
      generate(rng) {
        const combos = [[1, 2, 100], [1, 2, 400], [1, 2, 900], [2, 5, 100], [2, 5, 400], [3, 5, 100], [3, 5, 400], [1, 5, 400], [4, 5, 100], [2, 5, 225], [1, 2, 225], [4, 5, 400]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const p = pN / pD;
        const correct = bandNormalText(p, n, 1.96, 1);
        const candidates = [
          { text: bandNormalText(p, n, 1, 1), why: 'The multiplier for 95% is 1.96, not 1.' },
          { text: bandNormalText(p, n, 1.645, 1), why: '1.645 is the 90% one-tail multiplier, not 95%.' },
          { text: bandNormalText(p, n * 4, 1.96, 1), why: 'More trials give a narrower band.' },
          { text: bandNormalText(p, Math.max(4, Math.round(n / 2)), 1.96, 1), why: 'A smaller n would give a wider band.' }
        ];
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n,
          prompt: 'An experiment has success probability p = ' + fracText(pN, pD) + ' and ' + n + ' trials. Which 95% band p ± 1.96 × √(p(1 − p)/n) is correct for the sample share?',
          options: plainNumOptions(correct, candidates),
          explanation: 'SE = √(' + fracText(pN, pD) + ' × (1 − ' + fracText(pN, pD) + ') / ' + n + ') and the band is p ± 1.96 × SE = ' + correct + '.',
          trap: 'Centre the band on p and make it narrower when n grows.',
          math: { type: 'band-normal', pNum: pN, pDen: pD, n, z: 1.96, dp: 1 }
        };
      }
    },
    contextTemplate({
      id: 'lln-gh-band-interpretation', level: 'gcse-h', topic: 'sampling-band', topicLabel: 'Interpreting the 95% band',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Band misinterpretation', lessonId: 'lesson4',
      trap: 'A 95% band is about where the sample share lands when the true probability is known; an outside result is unusual, not proof.',
      slots: [
        { p: 'A 95% band for a fair coin at n = 100 is 40.2% to 59.8%. What does this mean?',
          c: 'In about 95% of runs of 100 flips, the observed share lands inside this band.',
          w: ['There is a 95% chance the true probability is 50%.', '95% of individual flips land inside the band.', 'The share can never fall outside the band.'],
          e: 'The band describes the sample share over repeated runs, not single flips or the true p.' },
        { p: 'An observed share falls outside its 95% band once. What is the best response?',
          c: 'That can happen about 1 time in 20; repeat with more trials before doubting the model.',
          w: ['The wheel is certainly broken.', 'The band was 100% wrong.', 'A true model can never fall outside a 95% band.'],
          e: 'About 5% of runs are expected to land outside a 95% band.' },
        { p: 'What happens to the 95% band width when n is multiplied by 4?',
          c: 'It halves, because the width scales with 1/√n.',
          w: ['It doubles.', 'It stays the same.', 'It quarters.'],
          e: 'Width ∝ 1/√n, so n × 4 halves the width.' },
        { p: 'Which statement about a 95% sampling band is correct?',
          c: 'It shows where the sample share should land when the true probability is known.',
          w: ['It shows where the true probability must be.', 'It contains 95% of the data points.', 'It only works for dice.'],
          e: 'A sampling band runs forward from known p to the sample share.' },
        { p: 'A result sits just outside the band at n = 50. What does it suggest?',
          c: 'Unusual but possible; more trials will show whether the share returns towards the centre.',
          w: ['The true probability has changed permanently.', 'The next trial must be inside the band.', 'Nothing at all: bands have no meaning.'],
          e: 'One outside result can be luck; a bigger sample shows whether the share settles.' },
        { p: 'Why is the band wider at n = 10 than at n = 1,000?',
          c: 'With few trials, random variation moves the share further.',
          w: ['Because probability is smaller for small n.', 'Because the true probability changes with n.', 'Because 10 trials are always biased.'],
          e: 'Small samples have more random variation, so their 95% band is wider.' }
      ]
    }),
    {
      id: 'lln-gh-base-rate', level: 'gcse-h', topic: 'conditional-probability', topicLabel: 'Conditional probability with base rates',
      misconception: 'base-rate-neglect', misconceptionLabel: 'Base-rate neglect', lessonId: 'lesson3', kind: 'procedural',
      trap: 'When a condition is rare, most positive tests come from the larger healthy group.',
      generate(rng) {
        const sets = [
          { pop: 1000, prev: 2, sens: 90, fpr: 5 },
          { pop: 2000, prev: 1, sens: 95, fpr: 5 },
          { pop: 1000, prev: 5, sens: 90, fpr: 4 },
          { pop: 5000, prev: 1, sens: 80, fpr: 2 },
          { pop: 2000, prev: 10, sens: 90, fpr: 4 },
          { pop: 2000, prev: 2, sens: 75, fpr: 5 }
        ];
        const s = sets[pickIndex(rng, sets.length)];
        const affected = (s.pop * s.prev) / 100;
        const detected = (affected * s.sens) / 100;
        const healthy = s.pop - affected;
        const falsePos = (healthy * s.fpr) / 100;
        const positives = detected + falsePos;
        const correct = pctText((detected / positives) * 100, 1);
        return {
          key: 'pop=' + s.pop + ',prev=' + s.prev + ',sens=' + s.sens + ',fpr=' + s.fpr,
          prompt: 'A condition affects ' + s.prev + '% of ' + s.pop + ' people. A test detects ' + s.sens + '% of affected people and incorrectly flags ' + s.fpr + '% of unaffected people. For a person with a positive test, what is the probability (to 1 d.p.) that they have the condition?',
          options: plainNumOptions(correct, [
            pctCand(s.sens, 1, 'That is the test sensitivity, P(positive | condition).'),
            pctCand(s.prev, 1, 'That is the base rate before testing.'),
            pctCand(s.fpr, 1, 'That is the false positive rate for unaffected people.')
          ]),
          explanation: 'Out of ' + s.pop + ' people: ' + detected + ' are affected and test positive; ' + falsePos + ' are unaffected and test positive. So P(condition | positive) = ' + detected + '/' + positives + ' = ' + correct + '.',
          trap: 'Condition on the positive test: divide by everyone who tested positive, not just by affected people.',
          math: { type: 'base-rate', pop: s.pop, prevPct: s.prev, sensPct: s.sens, fprPct: s.fpr, dp: 1 }
        };
      }
    }
  ];
}

/* ============================== A-Level Maths (9 templates; CLT is NOT claimed here) ============================== */

function regionText(dir, crit) {
  if (dir === 'upper') return crit.upper == null ? 'No critical region at this level' : 'X ≥ ' + crit.upper;
  if (dir === 'lower') return crit.lower == null ? 'No critical region at this level' : 'X ≤ ' + crit.lower;
  if (crit.lower == null || crit.upper == null) return 'No critical region at this level';
  return 'X ≤ ' + crit.lower + ' or X ≥ ' + crit.upper;
}

function criticalWrongs(n, dir, crit) {
  const list = [];
  const add = (text, why) => { if (text) list.push({ text, why }); };
  if (dir === 'upper' && crit.upper != null) {
    const u = crit.upper;
    if (u + 1 <= n) add('X ≥ ' + (u + 1), 'That tail probability is smaller than needed, so the region is too hard to enter.');
    if (u - 1 >= 0) add('X ≥ ' + (u - 1), 'That tail probability is larger than the significance level.');
    add('X ≤ ' + Math.max(0, Math.min(n, n - u)), 'That is a lower-tail region, but H1 is p > p0.');
    add('X ≥ ' + Math.max(0, Math.min(n, u + 2)), 'The critical value is the smallest value in the tail with probability at most the significance level.');
    add('X ≤ ' + Math.max(0, Math.min(n, u)), 'The direction of H1 decides which tail is used.');
  } else if (dir === 'lower' && crit.lower != null) {
    const l = crit.lower;
    if (l - 1 >= 0) add('X ≤ ' + (l - 1), 'That lower-tail probability is smaller than needed.');
    if (l + 1 <= n) add('X ≤ ' + (l + 1), 'That lower-tail probability is larger than the significance level.');
    add('X ≥ ' + Math.max(0, Math.min(n, n - l)), 'That is an upper-tail region, but H1 is p < p0.');
    add('X ≤ ' + Math.max(0, Math.min(n, l - 2)), 'The critical value is the largest value in the lower tail with probability at most the significance level.');
    add('X ≥ ' + Math.max(0, Math.min(n, l)), 'The direction of H1 decides which tail is used.');
  } else if (dir === 'two' && crit.lower != null && crit.upper != null) {
    const l = crit.lower, u = crit.upper;
    add('X ≤ ' + (l + 1) + ' or X ≥ ' + u, 'The lower critical value is too high, so the lower tail is too large.');
    add('X ≤ ' + l + ' or X ≥ ' + (u - 1), 'The upper critical value is too low, so the upper tail is too large.');
    add('X ≤ ' + l + ' or X ≥ ' + (u + 1), 'That upper tail is smaller than needed.');
    add('X ≤ ' + Math.max(0, l - 1) + ' or X ≥ ' + u, 'That lower tail is smaller than needed.');
    add('X ≤ ' + u + ' or X ≥ ' + l, 'The critical regions are in the tails, with the lower value on the left.');
  }
  return list;
}

function alBank() {
  return [
    {
      id: 'lln-al-binom-pmf', level: 'alevel-maths', topic: 'binomial', topicLabel: 'Binomial probabilities',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial calculation slip', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Use P(X = k) = nCk × p^k × (1 − p)^(n − k) with the full binomial coefficient.',
      generate(rng) {
        const combos = [[4, 1, 5, 2], [4, 2, 5, 3], [5, 1, 4, 1], [5, 1, 4, 2], [5, 3, 10, 2], [6, 1, 3, 2], [6, 1, 2, 3], [6, 2, 3, 4], [8, 1, 4, 2], [8, 3, 4, 5], [8, 1, 2, 2], [8, 1, 5, 3], [10, 1, 4, 3], [10, 3, 5, 6], [5, 1, 4, 2], [6, 1, 4, 3], [8, 2, 5, 5], [10, 1, 5, 2], [4, 3, 4, 2], [5, 1, 3, 2]];
        const c = combos[pickIndex(rng, combos.length)];
        const n = c[0], pN = c[1], pD = c[2], k = c[3];
        const p = pN / pD;
        const pmf = binomPmf(n, k, p);
        const correct = fixedText(pmf, 4);
        const candidates = [
          { text: fixedText(binomPmf(n, n - k, p), 4), why: 'P(X = n − k) swaps successes and failures, so it is only equal when p = 1/2.' },
          { text: fixedText(Math.pow(p, k) * Math.pow(1 - p, n - k), 4), why: 'You forgot the binomial coefficient nCk.' },
          { text: fixedText(nCr(n, k) * Math.pow(p, k), 4), why: 'You forgot the (1 − p)^(n − k) factor.' },
          { text: fixedText(k > 0 ? binomPmf(n, k - 1, p) : binomPmf(n, k + 1, p), 4), why: 'That is P(X = k − 1) or P(X = k + 1), not P(X = k).' }
        ];
        return {
          key: 'n=' + n + ',p=' + pN + '/' + pD + ',k=' + k,
          prompt: 'The random variable X ~ B(' + n + ', ' + fracText(pN, pD) + '). Find P(X = ' + k + '). Give your answer as a decimal to 4 decimal places.',
          options: plainNumOptions(correct, candidates),
          explanation: 'P(X = ' + k + ') = ' + nCr(n, k) + ' × (' + fracText(pN, pD) + ')^' + k + ' × (1 − ' + fracText(pN, pD) + ')^' + (n - k) + ' = ' + correct + '.',
          trap: 'A binomial probability needs the coefficient nCk and both powers of p and (1 − p).',
          math: { type: 'binom-pmf', n, k, pNum: pN, pDen: pD, dp: 4 }
        };
      }
    },
    {
      id: 'lln-al-binom-cumulative', level: 'alevel-maths', topic: 'binomial', topicLabel: 'Cumulative binomial probabilities',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial calculation slip', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Sum the binomial probabilities for every value in the tail; check the inequality direction.',
      generate(rng) {
        const combos = [[5, 1, 2, 1, 'le'], [5, 1, 2, 4, 'le'], [6, 1, 3, 2, 'le'], [6, 1, 3, 4, 'ge'], [8, 1, 4, 2, 'le'], [8, 1, 4, 5, 'ge'], [10, 1, 2, 6, 'ge'], [10, 1, 2, 3, 'le'], [10, 3, 10, 4, 'le'], [10, 3, 10, 6, 'ge'], [12, 1, 4, 4, 'le'], [12, 1, 4, 7, 'ge'], [6, 1, 2, 2, 'ge'], [5, 1, 4, 3, 'ge'], [8, 3, 4, 6, 'ge'], [8, 1, 2, 5, 'le'], [10, 1, 5, 3, 'le'], [10, 1, 5, 1, 'ge'], [4, 1, 3, 2, 'ge'], [7, 1, 2, 5, 'ge']];
        const c = combos[pickIndex(rng, combos.length)];
        const n = c[0], pN = c[1], pD = c[2], k = c[3], tail = c[4];
        const p = pN / pD;
        const prob = tail === 'le' ? binomCdf(n, k, p) : binomTailGE(n, k, p);
        const correct = fixedText(prob, 4);
        const other = tail === 'le' ? binomTailGE(n, k, p) : binomCdf(n, k, p);
        const candidates = [
          { text: fixedText(1 - prob, 4), why: 'That is the complement: 1 − P, not P.' },
          { text: fixedText(binomPmf(n, k, p), 4), why: 'That is P(X = k) only, not the whole tail.' },
          { text: fixedText(other, 4), why: 'That is the opposite tail (including X = k on the other side).' },
          { text: fixedText(other - binomPmf(n, k, p), 4), why: 'That is the opposite tail excluding X = k.' }
        ];
        const op = tail === 'le' ? '≤' : '≥';
        return {
          key: 'n=' + n + ',p=' + pN + '/' + pD + ',k=' + k + ',' + tail,
          prompt: 'The random variable X ~ B(' + n + ', ' + fracText(pN, pD) + '). Find P(X ' + op + ' ' + k + '). Give your answer as a decimal to 4 decimal places.',
          options: plainNumOptions(correct, candidates),
          explanation: 'P(X ' + op + ' ' + k + ') = ' + correct + ' for X ~ B(' + n + ', ' + fracText(pN, pD) + ').',
          trap: 'For ≥, add P(X = k) and all larger values; do not start at k + 1.',
          math: { type: 'binom-cdf', n, k, pNum: pN, pDen: pD, dp: 4, tail }
        };
      }
    },
    {
      id: 'lln-al-binom-mean-variance', level: 'alevel-maths', topic: 'binomial', topicLabel: 'Mean and variance of B(n, p)',
      misconception: 'expected-vs-guaranteed', misconceptionLabel: 'Mean and variance mix-up', lessonId: 'lesson1', kind: 'procedural',
      trap: 'For X ~ B(n, p): E(X) = np and Var(X) = np(1 − p).',
      generate(rng) {
        const pairs = [[20, 3, 10], [40, 1, 4], [50, 1, 5], [25, 2, 5], [30, 1, 3], [60, 1, 6], [20, 1, 4], [80, 1, 8], [35, 4, 5], [18, 5, 6], [45, 2, 3], [16, 3, 4]];
        const c = pairs[pickIndex(rng, pairs.length)];
        const n = c[0], pN = c[1], pD = c[2];
        const p = pN / pD;
        const q = pickIndex(rng, 2);
        const mean = n * p;
        const variance = n * p * (1 - p);
        const correct = fmtFixed(q === 0 ? mean : variance, 3);
        const candidates = q === 0
          ? [numCand(variance, 3, 'That is Var(X), not E(X).'), numCand(n * p * p, 3, 'That is np², not np.'), numCand(n * (1 - p), 3, 'That is n(1 − p), not np.'), numCand(mean + 1, 3, 'Use E(X) = np exactly.')]
          : [numCand(mean, 3, 'That is E(X), not Var(X).'), numCand(n * p * p, 3, 'The variance uses np(1 − p), not np².'), numCand(n * (1 - p), 3, 'That is n(1 − p), not np(1 − p).'), numCand(variance + 1, 3, 'Use Var(X) = np(1 − p) exactly.')];
        return {
          key: 'n=' + n + ',p=' + pN + '/' + pD + ',q=' + q,
          prompt: 'The random variable X ~ B(' + n + ', ' + fracText(pN, pD) + '). Find ' + (q === 0 ? 'E(X)' : 'Var(X)') + '.',
          options: plainNumOptions(correct, candidates),
          explanation: (q === 0 ? 'E(X) = np = ' + n + ' × ' + fracText(pN, pD) + ' = ' + correct + '.' : 'Var(X) = np(1 − p) = ' + n + ' × ' + fracText(pN, pD) + ' × ' + fracText(pD - pN, pD) + ' = ' + correct + '.'),
          trap: 'E(X) = np; Var(X) = np(1 − p). Keep them separate.',
          math: q === 0 ? { type: 'binom-mean', n, pNum: pN, pDen: pD, dp: 3 } : { type: 'binom-var', n, pNum: pN, pDen: pD, dp: 3 }
        };
      }
    },
    contextTemplate({
      id: 'lln-al-binomial-assumptions', level: 'alevel-maths', topic: 'binomial', topicLabel: 'Binomial model conditions',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Binomial assumption slip', lessonId: 'lesson1',
      trap: 'A binomial model needs a fixed n, two outcomes, constant p and independent trials.',
      slots: [
        { p: 'Which of these would break a binomial model?',
          c: 'The probability of success changes from trial to trial.',
          w: ['A fixed number of trials n.', 'Each trial has two outcomes: success or failure.', 'The trials are independent.'],
          e: 'A constant p is required for B(n, p).' },
        { p: 'An inspector checks 20 items without replacement from a small batch of 25. Why may B(20, p) fail?',
          c: 'Removing items changes p, so trials are not independent with constant p.',
          w: ['20 is too large for any binomial model.', 'There are only two outcomes.', 'The inspector counts the successes.'],
          e: 'Without replacement from a small batch, the chance of success changes after each check.' },
        { p: 'Which experiment is modelled by a binomial distribution?',
          c: 'Flipping one coin 12 times and counting Heads.',
          w: ['Flipping one coin until the first Head appears.', 'Rolling a die and recording each face.', 'Counting the number of cars in an hour.'],
          e: 'A fixed 12 independent flips with constant p = 1/2 and two outcomes gives B(12, 0.5).' },
        { p: 'A footballer takes 5 independent penalties, each scored with probability 0.8. Why is B(5, 0.8) suitable?',
          c: 'Fixed n, two outcomes, constant p and independent trials.',
          w: ['Because 0.8 is close to 1.', 'Because penalties are always independent of the score.', 'Because the number of penalties can vary.'],
          e: 'All four binomial conditions hold: n = 5, success or miss, p = 0.8, independent.' },
        { p: 'Ten students are chosen without replacement from a class of exactly 10. Which binomial condition fails for counting a characteristic?',
          c: 'Trials are not independent because the class is exhausted.',
          w: ['There are more than two outcomes.', 'The number of trials is not fixed.', 'Success is impossible.'],
          e: 'Without replacement from the whole group, each pick changes the chance for the next pick.' },
        { p: 'Why does B(n, p) require a constant p?',
          c: 'Every trial must have the same success probability, like repeated rolls of the same fair die.',
          w: ['Because p must always equal 0.5.', 'Because n must be large.', 'Because trials must be dependent.'],
          e: 'The binomial formula uses one fixed p for all n trials.' }
      ]
    }),
    {
      id: 'lln-al-hypothesis-setup', level: 'alevel-maths', topic: 'hypothesis-testing', topicLabel: 'Setting up H0 and H1',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Hypothesis direction slip', lessonId: 'lesson4', kind: 'context',
      trap: 'H0 always uses =, and H1 follows the claim: >, <, or ≠ for a two-tail test.',
      generate(rng) {
        const list = [
          { s: 'A coin is suspected of being biased towards Heads. Let p be the probability of Heads.', pText: '1/2', dir: 'upper' },
          { s: 'A die is suspected of being biased away from 6. Let p be the probability of rolling a 6.', pText: '1/6', dir: 'two' },
          { s: 'A new drug is claimed to work in more than 70% of patients. Let p be the probability it works.', pText: '7/10', dir: 'upper' },
          { s: 'A machine is claimed to produce fewer than 5% faulty items. Let p be the probability an item is faulty.', pText: '1/20', dir: 'lower' },
          { s: 'A spinner is suspected of favouring Red over its claimed 1/4. Let p be the probability of Red.', pText: '1/4', dir: 'upper' },
          { s: 'A coin is suspected of not being fair. Let p be the probability of Heads.', pText: '1/2', dir: 'two' }
        ];
        const idx = pickIndex(rng, list.length);
        const item = list[idx];
        const p = item.pText;
        const h0 = 'H0: p = ' + p;
        const swapped = 'H0: p ≠ ' + p + ', H1: p = ' + p;
        let correct, wrongs;
        if (item.dir === 'upper') {
          correct = h0 + ', H1: p > ' + p;
          wrongs = [h0 + ', H1: p < ' + p, h0 + ', H1: p ≠ ' + p, swapped];
        } else if (item.dir === 'lower') {
          correct = h0 + ', H1: p < ' + p;
          wrongs = [h0 + ', H1: p > ' + p, h0 + ', H1: p ≠ ' + p, swapped];
        } else {
          correct = h0 + ', H1: p ≠ ' + p;
          wrongs = [h0 + ', H1: p > ' + p, h0 + ', H1: p < ' + p, swapped];
        }
        return {
          key: 'sc=' + idx,
          prompt: item.s + ' Which pair of hypotheses is correct?',
          options: [opt(correct, true), wrong(wrongs[0], 'Match the direction of H1 to the wording of the claim.'), wrong(wrongs[1], 'Use a two-tail alternative only when the claim is “different” or “not fair”.'), wrong(wrongs[2], 'H0 is the hypothesis of no change: it always uses p = p0.')],
          explanation: 'H0 states the claimed value p = ' + p + '. The alternative H1 is ' + (item.dir === 'upper' ? 'p > ' + p + ' (one upper tail).' : item.dir === 'lower' ? 'p < ' + p + ' (one lower tail).' : 'p ≠ ' + p + ' (two tails).'),
          trap: 'H0 uses =; H1 uses >, < or ≠ according to the claim.',
          math: null
        };
      }
    },
    {
      id: 'lln-al-critical-region', level: 'alevel-maths', topic: 'hypothesis-testing', topicLabel: 'Critical regions',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Critical region slip', lessonId: 'lesson4', kind: 'procedural',
      trap: 'A critical region is the set of values in the tail(s) whose total probability is at most the significance level.',
      generate(rng) {
        const cases = [
          { n: 10, pN: 1, pD: 2, alpha: 0.05, tails: 1, dir: 'upper' },
          { n: 10, pN: 1, pD: 2, alpha: 0.05, tails: 1, dir: 'lower' },
          { n: 20, pN: 1, pD: 2, alpha: 0.05, tails: 2, dir: 'two' },
          { n: 12, pN: 1, pD: 4, alpha: 0.05, tails: 1, dir: 'upper' },
          { n: 15, pN: 1, pD: 5, alpha: 0.05, tails: 1, dir: 'upper' },
          { n: 10, pN: 3, pD: 10, alpha: 0.05, tails: 1, dir: 'lower' },
          { n: 20, pN: 1, pD: 2, alpha: 0.05, tails: 1, dir: 'upper' },
          { n: 20, pN: 1, pD: 2, alpha: 0.05, tails: 1, dir: 'lower' },
          { n: 16, pN: 1, pD: 4, alpha: 0.05, tails: 1, dir: 'upper' },
          { n: 25, pN: 2, pD: 5, alpha: 0.05, tails: 2, dir: 'two' }
        ];
        const c = cases[pickIndex(rng, cases.length)];
        const p = c.pN / c.pD;
        const crit = binomCritical(c.n, p, c.alpha, c.tails, c.dir);
        const correct = regionText(c.dir, crit);
        const h1 = c.dir === 'upper' ? 'p > ' + fracText(c.pN, c.pD) : c.dir === 'lower' ? 'p < ' + fracText(c.pN, c.pD) : 'p ≠ ' + fracText(c.pN, c.pD);
        return {
          key: 'n=' + c.n + ',p=' + c.pN + '/' + c.pD + ',' + c.dir,
          prompt: 'Let X ~ B(' + c.n + ', ' + fracText(c.pN, c.pD) + '). For a test at the 5% significance level with H1: ' + h1 + ', what is the critical region?',
          options: plainNumOptions(correct, criticalWrongs(c.n, c.dir, crit)),
          explanation: 'The critical region is ' + correct + ': it is the set of values in the required tail(s) whose probability is at most ' + (c.tails === 2 ? '2.5% in each tail' : '5%') + '.',
          trap: 'Work out the tail probability for each candidate value and pick the smallest region within the significance level.',
          math: { type: 'binom-critical', n: c.n, pNum: c.pN, pDen: c.pD, alpha: c.alpha, tails: c.tails, dir: c.dir, dp: 0 }
        };
      }
    },
    {
      id: 'lln-al-pvalue', level: 'alevel-maths', topic: 'hypothesis-testing', topicLabel: 'p-values',
      misconception: 'p-value-misread', misconceptionLabel: 'p-value misread', lessonId: 'lesson4', kind: 'procedural',
      trap: 'The p-value is the probability of the observed result or more extreme, assuming H0 is true.',
      generate(rng) {
        const cases = [
          { n: 20, pN: 1, pD: 2, k: 15, tails: 2, dir: 'two' }, { n: 20, pN: 1, pD: 2, k: 14, tails: 2, dir: 'two' },
          { n: 20, pN: 1, pD: 2, k: 16, tails: 2, dir: 'two' }, { n: 10, pN: 1, pD: 2, k: 9, tails: 1, dir: 'upper' },
          { n: 10, pN: 1, pD: 2, k: 8, tails: 1, dir: 'upper' }, { n: 10, pN: 1, pD: 2, k: 1, tails: 1, dir: 'lower' },
          { n: 12, pN: 1, pD: 4, k: 6, tails: 1, dir: 'upper' }, { n: 12, pN: 1, pD: 4, k: 7, tails: 1, dir: 'upper' },
          { n: 15, pN: 1, pD: 5, k: 7, tails: 1, dir: 'upper' }, { n: 15, pN: 1, pD: 5, k: 8, tails: 1, dir: 'upper' },
          { n: 20, pN: 3, pD: 10, k: 10, tails: 2, dir: 'two' }, { n: 20, pN: 3, pD: 10, k: 11, tails: 2, dir: 'two' },
          { n: 8, pN: 1, pD: 2, k: 7, tails: 1, dir: 'upper' }, { n: 8, pN: 1, pD: 2, k: 0, tails: 1, dir: 'lower' },
          { n: 25, pN: 2, pD: 5, k: 14, tails: 1, dir: 'upper' }, { n: 25, pN: 2, pD: 5, k: 16, tails: 2, dir: 'two' }
        ];
        const c = cases[pickIndex(rng, cases.length)];
        const p = c.pN / c.pD;
        const pv = binomPValue(c.n, c.k, p, c.tails, c.dir);
        const correct = fixedText(pv, 4);
        const oneTailUpper = binomTailGE(c.n, c.k, p);
        const oneTailLower = binomCdf(c.n, c.k, p);
        const candidates = [
          { text: fixedText(c.tails === 2 ? Math.min(1, 2 * Math.min(oneTailUpper, oneTailLower)) : (c.dir === 'upper' ? Math.min(1, 2 * pv) : Math.min(1, 2 * pv)), 4), why: c.tails === 2 ? 'That repeats the p-value.' : 'That doubles a one-tail probability; H1 is one-sided here.' },
          { text: fixedText(c.dir === 'upper' ? oneTailLower : oneTailUpper, 4), why: 'That is the probability in the wrong tail.' },
          { text: fixedText(1 - pv, 4), why: 'That is 1 − p-value, not the p-value.' },
          { text: fixedText(binomPmf(c.n, c.k, p), 4), why: 'That is only P(X = k), not the whole tail (or both tails).' }
        ];
        const h1 = c.dir === 'upper' ? 'p > ' + fracText(c.pN, c.pD) : c.dir === 'lower' ? 'p < ' + fracText(c.pN, c.pD) : 'p ≠ ' + fracText(c.pN, c.pD);
        return {
          key: 'n=' + c.n + ',p=' + c.pN + '/' + c.pD + ',k=' + c.k + ',' + c.dir,
          prompt: 'A binomial test uses H0: p = ' + fracText(c.pN, c.pD) + ' and H1: ' + h1 + ' with ' + c.n + ' trials. The observed value is X = ' + c.k + '. Find the p-value. Give your answer as a decimal to 4 decimal places.',
          options: plainNumOptions(correct, candidates),
          explanation: 'Under H0, X ~ B(' + c.n + ', ' + fracText(c.pN, c.pD) + '). The ' + (c.tails === 2 ? 'two-tail' : 'one-tail') + ' p-value is ' + correct + '.',
          trap: 'For a two-tail test, double the smaller tail; for a one-tail test, use the tail named in H1 only.',
          math: { type: 'binom-pvalue', n: c.n, k: c.k, pNum: c.pN, pDen: c.pD, tails: c.tails, dir: c.dir, dp: 4 }
        };
      }
    },
    contextTemplate({
      id: 'lln-al-normal-suitability', level: 'alevel-maths', topic: 'binomial', topicLabel: 'Normal approximation suitability',
      misconception: 'binomial-assumption-slip', misconceptionLabel: 'Normal suitability slip', lessonId: 'lesson4',
      trap: 'A normal approximation to B(n, p) needs n large and p near 0.5, so np and n(1 − p) are both large.',
      slots: [
        { p: 'When is the normal approximation to B(n, p) most suitable?',
          c: 'When n is large and p is close to 0.5, so np and n(1 − p) are both large.',
          w: ['When n is small and p is near 0 or 1.', 'Whenever p is exactly 0 or 1.', 'Only when n = 10.'],
          e: 'Large n and p near 0.5 make the binomial roughly symmetric and bell-shaped.' },
        { p: 'Which case is LEAST suitable for a normal approximation to B(n, p)?',
          c: 'n = 20, p = 0.02',
          w: ['n = 100, p = 0.5', 'n = 200, p = 0.4', 'n = 500, p = 0.5'],
          e: 'Here np = 0.4 is very small, so the distribution is strongly skewed.' },
        { p: 'For B(100, 0.5), why is a normal approximation reasonable?',
          c: 'np = 50 and n(1 − p) = 50 are both large and the distribution is roughly symmetric.',
          w: ['Because n is even.', 'Because p is a whole number.', 'Because 100 is the minimum sample size for any binomial.'],
          e: 'Both expected counts are large, so the binomial is close to Normal.' },
        { p: 'For B(30, 0.1), why is the normal approximation poor?',
          c: 'np = 3 is small, so the distribution is skewed and discrete.',
          w: ['Because n = 30 is too large.', 'Because p = 0.1 is too close to 0.5.', 'Because the trials are not independent.'],
          e: 'With np = 3 there are too few expected successes for a bell shape.' },
        { p: 'Which statement about the normal approximation to the binomial is correct?',
          c: 'It uses the same mean np and variance np(1 − p) as the binomial.',
          w: ['It changes the mean to 0 and the variance to 1.', 'It only works when p = 0.5 exactly.', 'It requires n to be smaller than 10.'],
          e: 'The approximating normal has mean np and variance np(1 − p).' },
        { p: 'A fair die is rolled 300 times and X counts sixes. Why can X be approximated by a normal distribution?',
          c: 'n = 300 is large and np = 50, n(1 − p) = 250 are both large.',
          w: ['Because each roll has six outcomes.', 'Because p = 1/6 is close to 0.5.', 'Because normal distributions are always exact for counts.'],
          e: 'n = 300 with p = 1/6 gives large expected success and failure counts.' }
      ]
    }),
    contextTemplate({
      id: 'lln-al-test-conclusion', level: 'alevel-maths', topic: 'hypothesis-testing', topicLabel: 'Interpreting test conclusions',
      misconception: 'hypothesis-conclusion', misconceptionLabel: 'Hypothesis conclusion slip', lessonId: 'lesson4',
      trap: 'Compare the p-value with the significance level and phrase the conclusion as evidence, not proof.',
      slots: [
        { p: 'A two-tail binomial test gives p-value 0.041 at the 5% level. What is the correct conclusion?',
          c: 'Reject H0: there is evidence that p differs from the claimed value.',
          w: ['H0 is true.', 'H0 is proven false with 100% certainty.', 'Fail to reject H0: 0.041 is above 0.05.'],
          e: '0.041 < 0.05, so reject H0 and accept the two-tail alternative.' },
        { p: 'A one-tail binomial test gives p-value 0.12 at the 5% level. What is the correct conclusion?',
          c: 'Do not reject H0: there is not enough evidence for H1.',
          w: ['Reject H0: 0.12 is above 0.05.', 'H1 is true.', 'The probability that H0 is true is 0.12.'],
          e: '0.12 > 0.05, so there is insufficient evidence to reject H0.' },
        { p: 'A test rejects H0 at the 5% level. What does that mean?',
          c: 'The observed result would be unlikely (probability at most 0.05) if H0 were true.',
          w: ['H0 is impossible.', 'The result is important in practice.', 'The probability of H0 is exactly 5%.'],
          e: 'Rejecting H0 means the data are unlikely under H0, not impossible.' },
        { p: 'A student says “p = 0.03 proves the coin is biased”. What is the best correction?',
          c: 'It gives evidence against fairness, but a 3% chance event can still happen by luck.',
          w: ['It proves nothing at all; p-values are useless.', 'It proves the coin is fair.', 'p = 0.03 means the coin will show 3% more Heads.'],
          e: 'A p-value measures evidence, not proof.' },
        { p: 'In a one-tail test H1: p > 0.5 you observe X = 15 out of 20 and the test gives p = 0.021. What is the conclusion at 5%?',
          c: 'Reject H0: there is evidence that p > 0.5.',
          w: ['Do not reject H0: 0.021 > 0.05.', 'Reject H0: there is evidence that p ≠ 0.5 only.', 'Accept H0: p = 0.5.'],
          e: '0.021 < 0.05, so reject H0 in favour of the one-tail alternative p > 0.5.' },
        { p: 'Why do you state “there is evidence against H0” rather than “H0 is false”?',
          c: 'A hypothesis test measures evidence from one sample, not absolute proof.',
          w: ['Because H0 is always true.', 'Because p-values are exact probabilities of H0.', 'Because tests only work for small samples.'],
          e: 'Hypothesis tests quantify evidence; they never prove a hypothesis with certainty.' }
      ]
    })
  ];
}

/* ============================== A-Level Further Stats (9 templates) ============================== */

function fsBank() {
  return [
    {
      id: 'lln-fs-var-sample-mean', level: 'further-stats', topic: 'sample-mean', topicLabel: 'Variance of the sample mean',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson1', kind: 'procedural',
      trap: 'Var(X̄) = σ²/n: averaging n independent observations divides the variance by n.',
      generate(rng) {
        const combos = [[36, 9], [36, 4], [81, 9], [100, 25], [25, 100], [9, 36], [64, 16], [144, 12], [25, 5], [64, 8], [49, 7], [121, 11], [16, 2], [36, 18], [100, 50], [144, 48]];
        const c = combos[pickIndex(rng, combos.length)];
        const variance = c[0], n = c[1];
        const correct = fmtFixed(variance / n, 3);
        return {
          key: 'v=' + variance + ',n=' + n,
          prompt: 'A random variable X has variance σ² = ' + variance + '. A sample of ' + n + ' independent observations has mean X̄. Find Var(X̄).',
          options: plainNumOptions(correct, [
            numCand(variance * n, 3, 'Averaging divides the variance by n; it does not multiply it.'),
            numCand(variance / Math.sqrt(n), 3, 'That divides by √n; the variance divides by n.'),
            numCand(variance / (n + 1), 3, 'The divisor is n, not n + 1.'),
            numCand(variance / (n - 1), 3, 'For the variance of X̄ the divisor is n, not n − 1.')
          ]),
          explanation: 'Var(X̄) = σ²/n = ' + variance + '/' + n + ' = ' + correct + '.',
          trap: 'Divide the variance by n; the standard error then divides σ by √n.',
          math: { type: 'var-mean', variance, n, dp: 3 }
        };
      }
    },
    {
      id: 'lln-fs-se-mean', level: 'further-stats', topic: 'standard-error', topicLabel: 'Standard error of the mean',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson1', kind: 'procedural',
      trap: 'SE(X̄) = σ/√n: it shrinks like 1/√n.',
      generate(rng) {
        const combos = [[2, 4], [3, 9], [4, 16], [5, 25], [6, 4], [8, 16], [9, 9], [10, 25], [12, 4], [6, 9], [12, 36], [8, 4], [9, 36], [10, 4]];
        const c = combos[pickIndex(rng, combos.length)];
        const sigma = c[0], n = c[1];
        const correct = fmtFixed(sigma / Math.sqrt(n), 4);
        return {
          key: 's=' + sigma + ',n=' + n,
          prompt: 'A sample mean X̄ is based on ' + n + ' independent observations from a population with standard deviation σ = ' + sigma + '. Find the standard error of X̄.',
          options: plainNumOptions(correct, [
            numCand(sigma / n, 4, 'The standard error divides σ by √n, not by n.'),
            numCand((sigma * sigma) / n, 4, 'That is Var(X̄); the standard error is its square root.'),
            numCand(sigma * Math.sqrt(n), 4, 'Increasing n makes the standard error smaller, not larger.'),
            numCand(sigma / (n + 1), 4, 'The divisor under the root is n, not n + 1.')
          ]),
          explanation: 'SE(X̄) = σ/√n = ' + sigma + '/√' + n + ' = ' + correct + '.',
          trap: 'Standard error divides by √n; variance divides by n.',
          math: { type: 'se-mean', sigma, n, dp: 4 }
        };
      }
    },
    {
      id: 'lln-fs-se-proportion', level: 'further-stats', topic: 'standard-error', topicLabel: 'Standard error of a proportion',
      misconception: 'sample-size-insensitivity', misconceptionLabel: 'Sample-size insensitivity', lessonId: 'lesson1', kind: 'procedural',
      trap: 'SE(p̂) = √(p(1 − p)/n); the variance of p̂ is p(1 − p)/n.',
      generate(rng) {
        const combos = [[1, 2, 100], [1, 2, 400], [1, 2, 900], [1, 5, 100], [1, 5, 400], [4, 5, 100], [4, 5, 400], [1, 10, 100], [1, 10, 400], [9, 10, 400], [2, 5, 400], [3, 5, 400]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const p = pN / pD;
        const se = seProb(p, n);
        const correct = fixedText(se, 4);
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n,
          prompt: 'A sample proportion p̂ from ' + n + ' independent trials estimates p = ' + fracText(pN, pD) + '. Find the standard error SE(p̂) = √(p(1 − p)/n). Give the answer as a decimal to 4 decimal places.',
          options: plainNumOptions(correct, [
            { text: fixedText(se * 2, 4), why: 'Doubling the standard error is not part of the formula.' },
            { text: fixedText(se / 2, 4), why: 'Halving the standard error does not match √(p(1 − p)/n).' },
            { text: fixedText(p * (1 - p) / n, 4), why: 'That is the variance p(1 − p)/n; take the square root.' },
            { text: fixedText(Math.sqrt(p * (1 - p)), 4), why: 'That is √(p(1 − p)); you still divide by √n.' }
          ]),
          explanation: 'SE(p̂) = √(p(1 − p)/n) = √(' + fracText(pN, pD) + ' × ' + fracText(pD - pN, pD) + ' / ' + n + ') = ' + correct + '.',
          trap: 'Square root the whole fraction p(1 − p)/n, not just part of it.',
          math: { type: 'se-prob-dec', pNum: pN, pDen: pD, n, dp: 4 }
        };
      }
    },
    {
      id: 'lln-fs-band95-proportion', level: 'further-stats', topic: 'confidence-band', topicLabel: '95% band for a proportion',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Band misinterpretation', lessonId: 'lesson2', kind: 'procedural',
      trap: 'The 95% band is p ± 1.96 × √(p(1 − p)/n); derive the standard error first.',
      generate(rng) {
        const combos = [[1, 2, 100], [1, 2, 400], [1, 2, 900], [1, 5, 100], [2, 5, 100], [4, 5, 100], [3, 5, 400], [1, 10, 400], [1, 4, 400], [3, 10, 900]];
        const c = combos[pickIndex(rng, combos.length)];
        const pN = c[0], pD = c[1], n = c[2];
        const p = pN / pD;
        const correct = bandNormalText(p, n, 1.96, 2);
        return {
          key: 'p=' + pN + '/' + pD + ',n=' + n,
          prompt: 'A proportion p = ' + fracText(pN, pD) + ' is estimated from ' + n + ' independent trials. Which 95% band p ± 1.96 × SE is correct?',
          options: plainNumOptions(correct, [
            { text: bandNormalText(p, n, 1, 2), why: 'The 95% multiplier is 1.96, not 1.' },
            { text: bandNormalText(p, n, 1.645, 2), why: '1.645 belongs to a 90% one-tail interval.' },
            { text: bandNormalText(p, n * 4, 1.96, 2), why: 'Four times the trials halves the margin.' },
            { text: bandNormalText(p, Math.max(4, Math.round(n / 2)), 1.96, 2), why: 'Fewer trials would give a wider band.' }
          ]),
          explanation: 'SE = √(' + fracText(pN, pD) + ' × ' + fracText(pD - pN, pD) + ' / ' + n + ') and p ± 1.96 × SE gives ' + correct + '.',
          trap: 'Centre the band on p; the margin is 1.96 standard errors.',
          math: { type: 'band-normal', pNum: pN, pDen: pD, n, z: 1.96, dp: 2 }
        };
      }
    },
    {
      id: 'lln-fs-band95-mean', level: 'further-stats', topic: 'confidence-band', topicLabel: '95% interval for a mean',
      misconception: 'ci-misinterpretation', misconceptionLabel: 'Band misinterpretation', lessonId: 'lesson2', kind: 'procedural',
      trap: 'The margin for a mean is 1.96 × σ/√n, not 1.96 × σ.',
      generate(rng) {
        const combos = [[20, 10, 25], [50, 12, 36], [100, 15, 25], [10, 6, 9], [30, 20, 100], [0, 8, 16], [40, 18, 36], [60, 16, 64]];
        const c = combos[pickIndex(rng, combos.length)];
        const mu = c[0], sigma = c[1], n = c[2];
        const se = sigma / Math.sqrt(n);
        const margin = 1.96 * se;
        const correct = fmtFixed(mu - margin, 2) + ' to ' + fmtFixed(mu + margin, 2);
        return {
          key: 'mu=' + mu + ',s=' + sigma + ',n=' + n,
          prompt: 'A sample mean X̄ comes from ' + n + ' observations with population mean μ = ' + mu + ' and standard deviation σ = ' + sigma + '. Using the large-sample 95% interval x̄ ± 1.96 × σ/√n, which interval is correct?',
          options: plainNumOptions(correct, [
            { text: fmtFixed(mu - 1.96 * sigma, 2) + ' to ' + fmtFixed(mu + 1.96 * sigma, 2), why: 'You used σ instead of the standard error σ/√n.' },
            { text: fmtFixed(mu - se, 2) + ' to ' + fmtFixed(mu + se, 2), why: 'That is a one standard error interval, not 95%.' },
            { text: fmtFixed(mu - margin + 1, 2) + ' to ' + fmtFixed(mu + margin + 1, 2), why: 'The interval must be centred on μ.' },
            { text: fmtFixed(mu - 1.645 * se, 2) + ' to ' + fmtFixed(mu + 1.645 * se, 2), why: '1.645 gives a 90% interval, not 95%.' }
          ]),
          explanation: 'SE = σ/√n = ' + sigma + '/√' + n + ' = ' + fmtFixed(se, 4) + ', so the interval is ' + mu + ' ± 1.96 × ' + fmtFixed(se, 4) + ' = ' + correct + '.',
          trap: 'Use σ/√n for the standard error before multiplying by 1.96.',
          math: { type: 'band-mean-text', mu, sigma, n, z: 1.96, dp: 2 }
        };
      }
    },
    contextTemplate({
      id: 'lln-fs-clt-statement', level: 'further-stats', topic: 'central-limit-theorem', topicLabel: 'Central Limit Theorem',
      misconception: 'clt-single-trial-confusion', misconceptionLabel: 'CLT applies to the mean, not one trial', lessonId: 'lesson4',
      trap: 'The Central Limit Theorem describes the sample mean X̄ for large n, never a single trial.',
      slots: [
        { p: 'What does the Central Limit Theorem say about the sample mean X̄ for large n?',
          c: 'X̄ is approximately Normal with mean μ and variance σ²/n.',
          w: ['A single observation becomes Normal.', 'X̄ becomes exactly Normal for every n.', 'The sample variance becomes zero.'],
          e: 'For large n, X̄ ≈ N(μ, σ²/n).' },
        { p: 'A population is strongly skewed. For large n, what does the CLT describe?',
          c: 'The distribution of the sample mean X̄, not the distribution of one observation.',
          w: ['The distribution of a single observation.', 'The median of the population exactly.', 'Only samples of size 2.'],
          e: 'The CLT is about the sampling distribution of X̄.' },
        { p: 'Which statement is a common CLT mistake?',
          c: 'Thinking the CLT makes a single trial Normal.',
          w: ['Thinking X̄ has variance σ²/n.', 'Thinking larger n gives a more Normal X̄.', 'Thinking X̄ has mean μ.'],
          e: 'A single observation keeps the population shape; only the mean becomes Normal for large n.' },
        { p: 'Why does the CLT use σ²/n rather than σ² as the variance of X̄?',
          c: 'Averaging n independent observations divides the variance by n.',
          w: ['Because the population variance changes.', 'Because n observations multiply the variance by n.', 'Because the CLT only applies when n = 1.'],
          e: 'Var(X̄) = σ²/n for independent observations.' },
        { p: 'For large n, X̄ ≈ N(μ, σ²/n). What happens to the spread of X̄ as n increases?',
          c: 'It shrinks like 1/√n.',
          w: ['It grows like √n.', 'It stays the same.', 'It doubles each time n doubles.'],
          e: 'The standard error is σ/√n, so spread shrinks like 1/√n.' },
        { p: 'A spinner outcome is uniform, not Normal. Which quantity becomes approximately Normal as you take more spins?',
          c: 'The mean score X̄ across many spins.',
          w: ['One single spin.', 'The maximum spin of the first 5 spins only.', 'The number of sides of the spinner.'],
          e: 'Averages of many independent spins are approximately Normal by the CLT.' }
      ]
    }),
    {
      id: 'lln-fs-clt-application', level: 'further-stats', topic: 'central-limit-theorem', topicLabel: 'CLT calculation',
      misconception: 'clt-single-trial-confusion', misconceptionLabel: 'CLT applies to the mean, not one trial', lessonId: 'lesson4', kind: 'procedural',
      trap: 'Standardise X̄ with SE = σ/√n, not with σ.',
      generate(rng) {
        const bases = [{ mu: 20, sigma: 10, n: 25, se: 2 }, { mu: 50, sigma: 12, n: 36, se: 2 }, { mu: 100, sigma: 15, n: 25, se: 3 }, { mu: 10, sigma: 8, n: 16, se: 2 }, { mu: 0, sigma: 6, n: 9, se: 2 }];
        const zs = [0.5, 1, 1.5, 2, 2.5];
        const combos = [];
        for (const b of bases) for (const z of zs) if (Number.isInteger(z * b.se)) combos.push({ mu: b.mu, sigma: b.sigma, n: b.n, z, x: b.mu + z * b.se });
        const c = combos[pickIndex(rng, combos.length)];
        const upper = NORMAL_UPPER[String(c.z)];
        const correct = fixedText(upper, 4);
        const candidates = [
          { text: fixedText(1 - upper, 4), why: 'That is the lower tail P(X̄ < x); the question asks for P(X̄ > x).' },
          { text: fixedText(0.1587, 4), why: 'That belongs to z = 1; standardise with SE = σ/√n first.' },
          { text: fixedText(0.0668, 4), why: 'That belongs to z = 1.5; check the z value for these numbers.' },
          { text: fixedText(0.0228, 4), why: 'That belongs to z = 2; check the z value for these numbers.' },
          { text: fixedText(0.3085, 4), why: 'That belongs to z = 0.5; check the z value for these numbers.' }
        ];
        return {
          key: 'mu=' + c.mu + ',s=' + c.sigma + ',n=' + c.n + ',z=' + c.z,
          prompt: 'A large sample of ' + c.n + ' independent observations has population mean μ = ' + c.mu + ' and standard deviation σ = ' + c.sigma + '. Using the Central Limit Theorem, find P(X̄ > ' + c.x + '). Give your answer as a decimal to 4 decimal places.',
          options: plainNumOptions(correct, candidates),
          explanation: 'SE = σ/√n = ' + c.sigma + '/√' + c.n + ' = ' + (c.sigma / Math.sqrt(c.n)) + ', so z = (' + c.x + ' − ' + c.mu + ')/' + (c.sigma / Math.sqrt(c.n)) + ' = ' + c.z + '. P(Z > ' + c.z + ') = ' + correct + '.',
          trap: 'Divide σ by √n before standardising; the CLT applies to X̄, not to one observation.',
          math: { type: 'normal-upper', mu: c.mu, sigma: c.sigma, n: c.n, x: c.x, dp: 4 }
        };
      }
    },
    {
      id: 'lln-fs-chebyshev', level: 'further-stats', topic: 'chebyshev', topicLabel: "Chebyshev's inequality",
      misconception: 'lln-convergence', misconceptionLabel: 'LLN convergence', lessonId: 'lesson3', kind: 'procedural',
      trap: "Chebyshev's inequality bounds P(|X̄ − μ| ≥ k·SE) by 1/k².",
      generate(rng) {
        const ks = [2, 3, 4, 5, 10, 6];
        const k = ks[pickIndex(rng, ks.length)];
        const correct = pctText(100 / (k * k), 1);
        return {
          key: 'k=' + k,
          prompt: 'By Chebyshev’s inequality, P(|X̄ − μ| ≥ k × SE(X̄)) ≤ 1/k². What is the upper bound when k = ' + k + '? Give a percentage to 1 d.p. if needed.',
          options: plainNumOptions(correct, [
            { text: pctText(100 / k, 1), why: 'That is 1/k, not 1/k².' },
            { text: pctText(100 * (1 - 1 / (k * k)), 1), why: 'That is 1 − 1/k², the bound for being closer than k standard errors.' },
            { text: pctText(100 / (2 * k * k), 1), why: 'That is half the Chebyshev bound.' },
            { text: pctText(100 / (k * k + 1), 1), why: 'Square k exactly: the bound is 1/k².' }
          ]),
          explanation: '1/k² = 1/' + (k * k) + ' = ' + fmtFixed(1 / (k * k), 4) + ' = ' + correct + '.',
          trap: 'Chebyshev uses 1/k², where k counts standard errors from the mean.',
          math: { type: 'chebyshev', k, dp: 1 }
        };
      }
    },
    contextTemplate({
      id: 'lln-fs-lln-convergence', level: 'further-stats', topic: 'law-of-large-numbers', topicLabel: 'LLN convergence',
      misconception: 'lln-convergence', misconceptionLabel: 'LLN convergence', lessonId: 'lesson3',
      trap: 'The LLN says X̄ converges to μ in probability; it never promises exact equality or repayment of past results.',
      slots: [
        { p: 'What does the Law of Large Numbers say about the sample mean X̄?',
          c: 'X̄ converges to the population mean μ in probability as n → ∞.',
          w: ['X̄ becomes exactly μ for every finite n.', 'X̄ moves away from μ as n grows.', 'Only the median converges.'],
          e: 'For large n, X̄ is very likely close to μ.' },
        { p: 'Which statement best describes convergence of p̂?',
          c: 'For large n, p̂ is very likely close to p, though not exactly equal.',
          w: ['p̂ equals p exactly once n passes 100.', 'p̂ can never be close to p.', 'p̂ converges only if the coin is fair.'],
          e: 'Convergence in probability allows small differences; exact equality is not required.' },
        { p: 'How does Chebyshev’s inequality support the Law of Large Numbers?',
          c: 'It bounds P(|X̄ − μ| ≥ ε) by σ²/(nε²), which tends to 0 as n grows.',
          w: ['It proves X̄ is exactly Normal for every n.', 'It shows the variance of X̄ grows with n.', 'It only applies to proportions, not means.'],
          e: 'Since σ²/(nε²) → 0, X̄ converges to μ in probability.' },
        { p: 'A gambler says “after many losses a win is due”. How does the LLN answer this?',
          c: 'The LLN says long-run frequency settles to p; it never says past outcomes must be repaid.',
          w: ['The LLN says a win is more likely after losses.', 'The LLN says the wheel remembers past spins.', 'The LLN says the next spin must win.'],
          e: 'The LLN describes long-run averages, not compensation for past results.' },
        { p: 'What is the variance of the sample mean of n independent observations with population variance σ²?',
          c: 'σ²/n, so the standard error is σ/√n.',
          w: ['σ², unchanged by n.', 'nσ², growing with n.', 'σ/√n, so the variance is σ²/n².'],
          e: 'Var(X̄) = σ²/n and SE(X̄) = σ/√n.' },
        { p: 'Does the Central Limit Theorem require the population itself to be Normal?',
          c: 'No: for large n, X̄ is approximately Normal even if the population is not.',
          w: ['Yes: the population must always be Normal.', 'Yes: otherwise X̄ has no mean.', 'No: X̄ is exactly Normal for any n.'],
          e: 'The CLT works for any population with finite mean and variance once n is large.' }
      ]
    })
  ];
}

export const LLN_TEMPLATES = [].concat(ks3Bank(), gfBank(), ghBank(), alBank(), fsBank());

export const LLN_TEMPLATES_BY_LEVEL = LLN_TEMPLATES.reduce((acc, tpl) => {
  if (!acc[tpl.level]) acc[tpl.level] = [];
  acc[tpl.level].push(tpl);
  return acc;
}, {});

export const LLN_TEMPLATE_COUNTS = Object.keys(LLN_TEMPLATES_BY_LEVEL).reduce((acc, key) => {
  acc[key] = LLN_TEMPLATES_BY_LEVEL[key].length;
  return acc;
}, {});

/* Mounts the LLN diagnostic test into #llnQuizMount on lln.html and follows the live curriculum. */
export function initQuizPanel() {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('llnQuizMount');
  if (!root) return null;
  const app = mountQuizApp({
    root,
    subjectId: 'lln',
    levelId: getCurriculum(),
    templates: LLN_TEMPLATES,
    lessonLinks: LLN_LESSON_LINKS,
    count: 8,
    nextLevel: id => nextCurriculumInfo(id),
    levelLabel: id => getCurriculumInfo(id).label,
    renderCue: host => mountCurriculumCue(host, { variant: 'compact' })
  });
  onCurriculumChange(detail => { if (app) app.setLevel(detail.id); });
  return app;
}
