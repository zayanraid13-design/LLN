import { $, esc, isDyscalculia, fmtCountOutOf, fmtDec } from './util.js';
import { AudioFX } from './audio.js';
import { t, english } from './i18n.js';
import { LEVELS, createQuestionTracker, generateQuestion, getTopicsForLevel, validateAnswer } from './questions-bank.js';
import { decorateMathDom } from './dyscalculia-dom.js';
window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;

const els = {
  level: $('#questionLevel'),
  topicList: $('#topicList'),
  make: $('#makeQuestionBtn'),
  progress: $('#questionProgress'),
  area: $('#questionArea'),
  prompt: $('#questionPrompt'),
  form: $('#answerForm'),
  wrap: $('#answerInputWrap'),
  answer: $('#answerInput'),
  submit: $('#submitAnswerBtn'),
  icon: $('#answerStatusIcon'),
  feedback: $('#answerFeedback'),
  working: $('#workingOutBox'),
  steps: $('#workingOutSteps'),
};

const tracker = createQuestionTracker();
const levelLabel = (level) => t('questions.level.' + level);
let progressStats = {};
let currentQuestion = null;
let answered = false;
let lastAnswer = '';
let lastCorrect = false;
let selectedTopics = new Set();

function tidyDecimals(text){
  return String(text ?? '').replace(/(^|[^\d.])(\d+\.\d{4,})(?![\d.])/g, (match, lead, num) => {
    const n = Number(num);
    if (!Number.isFinite(n)) return match;
    return lead + (isDyscalculia() ? fmtDec(n, 3) : String(Number(n.toFixed(3))));
  });
}

function formatMathHtml(text){
  const escaped = esc(String(text ?? ''));
  const formatPlain = (chunk) => {
    // Fractions run before any HTML tags are introduced, so only plain math can match.
    const atom = String.raw`(?:\([^()]*\)|(?:\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9]*(?:[₁₂]|\^\{?[A-Za-z0-9+-]+\}?|[²³])?)(?:\([^()]*\))?|√[A-Za-z0-9]+)`;
    let html = chunk.replace(new RegExp(`(${atom})\\s*\\/\\s*(${atom})`, 'g'),
      (_, top, bot) => '<span class="math-frac"><span class="m-top">' + top + '</span><span class="m-bot">' + bot + '</span></span>');
    html = html.replace(/([A-Za-z])([₁₂])/g, '$1<sub>$2</sub>').replace(/<sub>₁<\/sub>/g, '<sub>1</sub>').replace(/<sub>₂<\/sub>/g, '<sub>2</sub>');
    return html.replace(/([A-Za-z0-9)}])(?:\^\{?([A-Za-z0-9+-]+)\}?|([²³]))/g, (_, base, exp, unicode) => base + '<sup>' + (exp || (unicode === '²' ? '2' : '3')) + '</sup>');
  };
  let output = '', cursor = 0;
  while (cursor < escaped.length) {
    const start = escaped.indexOf('√(', cursor);
    if (start < 0) { output += formatPlain(escaped.slice(cursor)); break; }
    output += formatPlain(escaped.slice(cursor, start));
    let depth = 1, i = start + 2;
    for (; i < escaped.length && depth; i++) {
      if (escaped[i] === '(') depth++;
      else if (escaped[i] === ')') depth--;
    }
    if (depth) { output += formatPlain(escaped.slice(start)); break; }
    const inner = escaped.slice(start + 2, i - 1);
    output += '<span class="math-sqrt">√<span class="math-radicand">' + formatMathHtml(inner) + '</span></span>';
    cursor = i;
  }
  return output;
}

function decimalPlaces(text){
  const dot = String(text).indexOf('.');
  return dot < 0 ? 0 : String(text).length - dot - 1;
}

function applyFractionLabels(container){
  if (!container || !container.querySelectorAll) return;
  const dys = isDyscalculia();
  for (const frac of container.querySelectorAll('.math-frac')) {
    const generated = frac.hasAttribute('data-dys-frac-label');
    if (!dys) {
      if (generated) {
        frac.removeAttribute('aria-label');
        frac.removeAttribute('data-dys-frac-label');
      }
      continue;
    }
    const top = frac.querySelector('.m-top');
    const bot = frac.querySelector('.m-bot');
    if (!top || !bot) continue;
    const topText = top.textContent.trim();
    const botText = bot.textContent.trim();
    if (!/^\d+(?:\.\d+)?$/.test(topText) || !/^\d+(?:\.\d+)?$/.test(botText)) continue;
    if (!generated && frac.hasAttribute('aria-label')) continue;
    const maxFrac = Math.max(decimalPlaces(topText), decimalPlaces(botText));
    frac.setAttribute('aria-label', fmtCountOutOf(Number(topText), Number(botText), maxFrac));
    frac.setAttribute('data-dys-frac-label', '1');
  }
}

function splitTopLevelOperations(text){
  const s = String(text ?? '');
  const chunks = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') { if (depth > 0) depth--; }
    else if (depth === 0 && (ch === '=' || ch === '→' || ch === '⇒')) {
      chunks.push(s.slice(start, i + 1));
      start = i + 1;
    }
  }
  chunks.push(s.slice(start));
  return chunks;
}

function renderWorkingSteps(){
  els.steps.replaceChildren();
  if (!currentQuestion || !Array.isArray(currentQuestion.workingSteps)) return;
  const dys = isDyscalculia();
  const ol = document.createElement('ol');
  ol.className = 'working-out-steps';
  for (const step of currentQuestion.workingSteps) {
    const li = document.createElement('li');
    if (dys) {
      for (const chunk of splitTopLevelOperations(step)) {
        const span = document.createElement('span');
        span.className = 'dys-op-line';
        span.innerHTML = formatMathHtml(tidyDecimals(chunk));
        li.appendChild(span);
      }
    } else {
      li.innerHTML = formatMathHtml(tidyDecimals(step));
    }
    ol.appendChild(li);
  }
  els.steps.appendChild(ol);
  applyFractionLabels(els.steps);
  decorateMathDom(els.steps);
}

function renderPrompt(){
  if (!currentQuestion) return;
  els.prompt.innerHTML = formatMathHtml(tidyDecimals(currentQuestion.prompt));
  applyFractionLabels(els.prompt);
  decorateMathDom(els.prompt);
}

function renderFeedbackForState(){
  if (!currentQuestion || !answered) return;
  if (lastCorrect) {
    els.feedback.className = 'q-feedback good';
    els.feedback.innerHTML = t('questions.correct');
  } else {
    els.feedback.className = 'q-feedback bad';
    els.feedback.innerHTML = '<span>' + esc(t('questions.wrong', { answer: currentQuestion.displayAnswer })) + '</span> <button type="button" class="q-next-link" id="nextQuestionLink">' + esc(t('questions.tryAnother')) + '</button>';
  }
  const next = $('#nextQuestionLink', els.feedback);
  if (next) next.addEventListener('click', loadNewQuestion);
  decorateMathDom(els.feedback);
}

function renderCurrentQuestionForMode(){
  if (!currentQuestion) return;
  const active = document.activeElement;
  const restoreNextFocus = !!(active && active.id === 'nextQuestionLink');
  renderPrompt();
  renderFeedbackForState();
  if (answered && !lastCorrect) {
    renderWorkingSteps();
    els.working.hidden = false;
  } else if (answered && lastCorrect) {
    els.steps.replaceChildren();
    els.working.hidden = true;
  }
  if (restoreNextFocus) {
    const next = $('#nextQuestionLink', els.feedback);
    if (next) next.focus();
  }
}

function saveSession(){
  try { sessionStorage.setItem('lln-questions-session', JSON.stringify({ level: els.level.value, topics: [...selectedTopics], tracker: { seen: [...tracker.seen], lastTemplateByLevel: tracker.lastTemplateByLevel, nextIndexByLevel: tracker.nextIndexByLevel }, progress: progressStats, currentQuestion, answered, lastAnswer, lastCorrect })); } catch (_) {}
}

function updateMakeButton(){
  els.make.textContent = t('quiz.start') + (selectedTopics.size ? ` (${t('questions.selected',{count:selectedTopics.size})})` : '');
}

function renderProgress(){
  if (!els.progress) return;
  const stat = progressStats[els.level.value] || { correct: 0, total: 0 };
  if (!stat.total){
    els.progress.hidden = true;
    els.progress.textContent = '';
    els.progress.classList.remove('is-strong');
    return;
  }
  els.progress.hidden = false;
  els.progress.textContent = t('questions.progress', { correct: stat.correct, total: stat.total, level: levelLabel(els.level.value) });
  els.progress.classList.toggle('is-strong', stat.correct === stat.total);
}

function renderTopics(){
  const topics = getTopicsForLevel(els.level.value);
  els.topicList.innerHTML = `<button type="button" class="q-topic-btn" data-topic="all" aria-pressed="${selectedTopics.size === 0}">${t('questions.allTopics')}</button>` + topics.map((topic) => `<button type="button" class="q-topic-btn" data-topic="${esc(topic.id)}" aria-pressed="${selectedTopics.has(topic.id)}">${esc(t('questions.topic.' + topic.id) || topic.label)}</button>`).join('');
}

function loadNewQuestion(){
  currentQuestion = generateQuestion(els.level.value, tracker, selectedTopics.size ? [...selectedTopics] : null);
  answered = false;
  lastAnswer = '';
  lastCorrect = false;
  els.area.hidden = false;
  els.answer.value = '';
  els.wrap.classList.remove('is-correct', 'is-wrong');
  els.answer.classList.remove('is-correct', 'is-wrong');
  els.icon.innerHTML = '';
  els.feedback.textContent = '';
  els.feedback.className = '';
  els.working.hidden = true;
  els.steps.replaceChildren();
  els.answer.readOnly = false;
  els.submit.disabled = false;
  renderPrompt();
  saveSession();
  els.answer.focus();
}

function statusIcon(correct){
  return correct
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12 4.5 4.5L19 7"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"/></svg>';
}

els.level.addEventListener('change', () => { selectedTopics.clear(); renderTopics(); updateMakeButton(); renderProgress(); saveSession(); });
els.topicList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-topic]');
  if (!button) return;
  const id = button.dataset.topic;
  if (id === 'all') selectedTopics.clear();
  else {
    selectedTopics.has(id) ? selectedTopics.delete(id) : selectedTopics.add(id);
    const topics = getTopicsForLevel(els.level.value);
    if (topics.length && topics.every((topic) => selectedTopics.has(topic.id))) selectedTopics.clear();
  }
  renderTopics(); updateMakeButton(); saveSession();
});
els.make.addEventListener('click', loadNewQuestion);
els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!currentQuestion || answered) return;
  const res = validateAnswer(currentQuestion, els.answer.value);
  if (res.empty){
    els.feedback.className = 'q-feedback warn';
    els.feedback.textContent = t('questions.empty');
    decorateMathDom(els.feedback);
    els.answer.focus();
    return;
  }
  if (!res.valid){
    answered = false;
    els.submit.disabled = false;
    els.answer.readOnly = false;
    const formatPrompts = {
      fraction: t('questions.format.fraction'),
      decimal: t('questions.format.decimal'),
      percentage: t('questions.format.percentage'),
      'whole-number': t('questions.format.whole'),
      'rounded-decimal': typeof currentQuestion.expectedValue === 'string' && currentQuestion.expectedValue.includes(',') ? t('questions.format.roundedList') : t('questions.format.rounded'),
      explanation: t('questions.format.explanation'),
    };
    els.feedback.className = 'q-feedback warn';
    els.feedback.textContent = formatPrompts[currentQuestion.answerType] || t('questions.format.retry');
    decorateMathDom(els.feedback);
    els.answer.focus();
    return;
  }

  answered = true;
  lastAnswer = els.answer.value;
  lastCorrect = res.correct;
  const levelKey = els.level.value;
  const stat = progressStats[levelKey] || (progressStats[levelKey] = { correct: 0, total: 0 });
  stat.total++;
  if (res.correct) stat.correct++;
  renderProgress();
  els.submit.disabled = true;
  els.answer.readOnly = true;
  els.icon.innerHTML = statusIcon(res.correct);
  if (res.correct){
    els.wrap.classList.add('is-correct');
    els.answer.classList.add('is-correct');
    renderFeedbackForState();
    AudioFX.correctTick();
    const next = $('#nextQuestionLink', els.feedback);
    if (next) next.focus();
  } else {
    els.wrap.classList.add('is-wrong');
    els.answer.classList.add('is-wrong');
    renderFeedbackForState();
    AudioFX.wrongBonk();
    renderWorkingSteps();
    els.working.hidden = false;
    const next = $('#nextQuestionLink', els.feedback);
    if (next) next.focus();
  }
  saveSession();
});

document.addEventListener('keydown', (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target;
  if (target instanceof Element && target.closest('input, select, textarea, [contenteditable="true"]')) return;
  const settings = $('#settingsModal');
  if (settings && !settings.hidden) return;
  const help = document.getElementById('helpModal');
  if (help && !help.hidden) return;
  const k = event.key.toLowerCase();
  if (k === 't') {
    event.preventDefault();
    els.make.focus();
  } else if (k === 'y') location.href = './index.html';
});

renderTopics();
updateMakeButton();
renderProgress();
try {
  const saved = JSON.parse(sessionStorage.getItem('lln-questions-session') || 'null');
  if (saved && typeof saved === 'object' && Object.hasOwn(LEVELS, saved.level)) {
    els.level.value = saved.level;
    const validTopicIds = new Set(getTopicsForLevel(els.level.value).map((topic) => topic.id));
    selectedTopics = new Set(Array.isArray(saved.topics) ? saved.topics.filter((id) => validTopicIds.has(id)) : []);
    if (validTopicIds.size && [...validTopicIds].every((id) => selectedTopics.has(id))) selectedTopics.clear();
    if (saved.tracker) {
      tracker.seen = new Set(Array.isArray(saved.tracker.seen) ? saved.tracker.seen : []);
      Object.assign(tracker.lastTemplateByLevel, saved.tracker.lastTemplateByLevel || {});
      Object.assign(tracker.nextIndexByLevel, saved.tracker.nextIndexByLevel || {});
    }
    if (saved.progress && typeof saved.progress === 'object'){
      for (const key of Object.keys(LEVELS)){
        const stat = saved.progress[key];
        if (stat && Number.isFinite(stat.correct) && Number.isFinite(stat.total)){
          const total = Math.max(0, Math.floor(stat.total));
          progressStats[key] = { correct: Math.min(total, Math.max(0, Math.floor(stat.correct))), total };
        }
      }
    }
    currentQuestion = saved.currentQuestion && typeof saved.currentQuestion === 'object' && typeof saved.currentQuestion.prompt === 'string' && typeof saved.currentQuestion.answerType === 'string' ? saved.currentQuestion : null;
    answered = currentQuestion ? !!saved.answered : false;
    lastAnswer = saved.lastAnswer || '';
    lastCorrect = !!saved.lastCorrect;
    renderTopics();
    updateMakeButton();
    renderProgress();
    if (currentQuestion) {
      currentQuestion.prompt = english(currentQuestion.promptSource || currentQuestion.prompt);
      currentQuestion.displayAnswer = typeof currentQuestion.displayAnswerSource === 'string' ? english(currentQuestion.displayAnswerSource) : currentQuestion.displayAnswerSource ?? currentQuestion.displayAnswer;
      currentQuestion.workingSteps = (currentQuestion.workingSource || currentQuestion.workingSteps || []).map(english);
      els.area.hidden = false;
      renderPrompt();
      if (answered) {
        els.answer.value = lastAnswer;
        els.answer.readOnly = true;
        els.submit.disabled = true;
        els.wrap.classList.add(lastCorrect ? 'is-correct' : 'is-wrong');
        els.answer.classList.add(lastCorrect ? 'is-correct' : 'is-wrong');
        els.icon.innerHTML = statusIcon(lastCorrect);
        renderFeedbackForState();
        if (!lastCorrect) {
          renderWorkingSteps();
          els.working.hidden = false;
        }
      }
    }
  }
} catch (_) {}

window.addEventListener('lln:langchange', () => {
  renderTopics();
  updateMakeButton();
  renderProgress();
  if (!currentQuestion) return;
  currentQuestion.prompt = english(currentQuestion.promptSource || currentQuestion.prompt);
  currentQuestion.displayAnswer = typeof currentQuestion.displayAnswerSource === 'string' ? english(currentQuestion.displayAnswerSource) : currentQuestion.displayAnswerSource ?? currentQuestion.displayAnswer;
  currentQuestion.workingSteps = (currentQuestion.workingSource || currentQuestion.workingSteps || []).map(english);
  renderCurrentQuestionForMode();
});

window.addEventListener('lln:a11ychange', renderCurrentQuestionForMode);
