/* LLN quiz.js - Blind-test questions (bias Yes/No + preset name). */
import { els, state } from './state.js';
import { spawnConfetti, spawnFireworks } from './fx.js';
import { AudioFX } from './audio.js';
import { t } from './i18n.js';

const quiz = { biasDone: false, presetDone: false };
export function syncQuizToggle(){
  const open = !els.quizBody.hidden;
  const key = open ? 'pg.hideQuestions' : 'pg.showQuestions';
  els.quizToggle.setAttribute('data-i18n', key);
  els.quizToggle.textContent = t(key);
  els.quizToggle.setAttribute('aria-expanded', String(open));
}
export function syncQuizUi(){
  els.quizBox.hidden = !(state.hideCard && state.variables.length > 0);
  els.quizPresetBlock.hidden = !(state.hideCard && state.mystery && state.activePreset);
  els.quizDisclaimer.hidden = !(state.hideCard && state.mystery);
  syncQuizToggle();
}
export function resetQuiz(){
  quiz.biasDone = false; quiz.presetDone = false;
  els.quizBiasYes.disabled = false; els.quizBiasNo.disabled = false;
  els.quizBiasFeedback.textContent = ''; els.quizBiasFeedback.className = 'quiz-feedback';
  els.quizPresetInput.value = ''; els.quizPresetInput.disabled = false; els.quizPresetSubmit.disabled = false;
  els.quizPresetFeedback.textContent = ''; els.quizPresetFeedback.className = 'quiz-feedback';
}
export function isWheelBiased(){
  const vs = state.variables;
  return vs.length > 1 && vs.some(v => Math.abs(v.weight - vs[0].weight) > 1e-9);
}
export const normalizePresetGuess = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const PRESET_ALIASES = {
  coin: ['faircoin', 'coin', '5050coin'],
  biased: ['biasedcoin', 'biased', 'unfaircoin', '8020coin'],
  loaded: ['loadeddie', 'loadeddice', 'riggeddie', 'weighteddie'],
  die: ['fairdie', 'fairdice', '6sideddie', 'sixsideddie', 'die', 'dice'],
  traffic: ['trafficlight', 'traffic', 'stoplight'],
  longshot: ['longshot', 'rareevent', '1percent']
};
function editDistance(a, b){
  if (Math.abs(a.length - b.length) > 2) return Math.abs(a.length - b.length);
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++){
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function answerBias(guessBiased){
  if (quiz.biasDone || !state.hideCard) return;
  quiz.biasDone = true;
  els.quizBiasYes.disabled = true; els.quizBiasNo.disabled = true;
  const biased = isWheelBiased(), fb = els.quizBiasFeedback;
  if (guessBiased === biased){
    fb.textContent = t('pg.quiz.biasCorrect'); fb.className = 'quiz-feedback good';
    spawnConfetti(); AudioFX.confettiSfx();
  } else {
    fb.textContent = t(biased ? 'pg.quiz.biasWrongBiased' : 'pg.quiz.biasWrongFair'); fb.className = 'quiz-feedback bad';
  }
}
export function submitPresetGuess(){
  if (quiz.presetDone || !state.hideCard || !state.mystery || !state.activePreset) return;
  const guess = normalizePresetGuess(els.quizPresetInput.value);
  if (!guess) return; /* ignore empty submissions */
  quiz.presetDone = true;
  els.quizPresetInput.disabled = true; els.quizPresetSubmit.disabled = true;
  const fb = els.quizPresetFeedback;
  const target = normalizePresetGuess(state.activePreset.name);
  const builtIn = state.activePreset.key !== 'custom' && Object.prototype.hasOwnProperty.call(PRESET_ALIASES, state.activePreset.key);
  const presetLabel = builtIn ? t('preset.' + state.activePreset.key) : state.activePreset.name;
  const localizedTarget = normalizePresetGuess(presetLabel);
  const accepted = builtIn
    ? [target, localizedTarget, ...PRESET_ALIASES[state.activePreset.key]].includes(guess) ||
      (target.length >= 5 && editDistance(guess, target) <= (target.length >= 8 ? 2 : 1)) ||
      (localizedTarget.length >= 5 && editDistance(guess, localizedTarget) <= (localizedTarget.length >= 8 ? 2 : 1))
    : guess === target;
  if (accepted){
    fb.textContent = t('pg.quiz.presetCorrect'); fb.className = 'quiz-feedback good';
    spawnFireworks(); AudioFX.fireworkSfx();
  } else {
    fb.textContent = t('pg.quiz.presetWrong', { name: presetLabel }); fb.className = 'quiz-feedback bad';
  }
}
export function initQuiz(){
  els.quizToggle.addEventListener('click', () => { els.quizBody.hidden = !els.quizBody.hidden; syncQuizToggle(); });
  els.quizBiasYes.addEventListener('click', () => answerBias(true));
  els.quizBiasNo.addEventListener('click', () => answerBias(false));
  els.quizPresetForm.addEventListener('submit', e => { e.preventDefault(); submitPresetGuess(); });
  els.quizPresetInput.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation(); /* keep the global Enter-to-blur listener from swallowing the submit */
    submitPresetGuess();
  });
}
