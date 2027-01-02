/* LLN quiz-engine.js - 100% private, never-repeating diagnostic test engine + DOM player.
   Reusable for LLN-6.6B (Monte Carlo) by passing a different { subjectId, templates, lessonLinks }.
   Pure functions are Node-safe (no top-level DOM access). Zero innerHTML, zero inline style= attributes.

   localStorage keys owned here:
     'lln-quiz-history'      recent seen question signatures per subject:level (ring buffer, cap 800)
     'lln-quiz-progress'     recent marked attempts (cap 20)
     'lln-lessons-progress'  visited lessons + lesson check-ins
   Shared clear helper for LLN-6.7 privacy.html: clearAllLocalProgress() (removes exactly those three keys).
*/

export const QUIZ_STORAGE_KEYS = {
  curriculum: 'lln-curriculum',
  history: 'lln-quiz-history',
  progress: 'lln-quiz-progress',
  lessons: 'lln-lessons-progress'
};
export const PROGRESS_KEYS = [
  QUIZ_STORAGE_KEYS.history,
  QUIZ_STORAGE_KEYS.progress,
  QUIZ_STORAGE_KEYS.lessons
];
export const HISTORY_CAP = 800;
export const ATTEMPT_CAP = 20;
export const PRIVACY_NOTICE = 'Private: marked locally in your browser — nothing leaves your device.';

/* ===================== exact math helpers (clean rounding, no float tails) ===================== */

export function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { const m = x % y; x = y; y = m; }
  return x || 1;
}

export function nCr(n, r) {
  if (r < 0 || r > n) return 0;
  const k = Math.min(r, n - r);
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - k + i)) / i;
  return Math.round(res);
}

export function binomPmf(n, k, p) {
  if (k < 0 || k > n) return 0;
  return nCr(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

export function binomCdf(n, k, p) {
  let sum = 0;
  for (let i = 0; i <= k; i++) sum += binomPmf(n, i, p);
  return sum;
}

export function binomTailGE(n, k, p) {
  let sum = 0;
  for (let i = k; i <= n; i++) sum += binomPmf(n, i, p);
  return sum;
}

export function roundDp(x, dp) {
  const f = Math.pow(10, dp);
  const scaled = x * f;
  const rounded = Math.round(scaled + (scaled >= 0 ? 1e-9 : -1e-9));
  return rounded / f;
}

export function fmtFixed(x, dp) {
  const d = dp == null ? 2 : dp;
  const value = roundDp(Number(x), d);
  let text = value.toFixed(d);
  if (text.indexOf('.') !== -1) text = text.replace(/0+$/, '').replace(/\.$/, '');
  if (text === '-0') text = '0';
  return text;
}

export function pctText(xPercent, dp) {
  return fmtFixed(xPercent, dp == null ? 2 : dp) + '%';
}

export function fixedText(x, dp) {
  return roundDp(Number(x), dp == null ? 4 : dp).toFixed(dp == null ? 4 : dp);
}

export function fracText(num, den) {
  const g = gcd(num, den);
  return Math.round(num / g) + '/' + Math.round(den / g);
}

export function seProb(p, n) {
  return Math.sqrt((p * (1 - p)) / n);
}

export function bandNormal(p, n, z) {
  const zz = z == null ? 1.96 : z;
  const se = seProb(p, n);
  return {
    se,
    margin: zz * se,
    lo: Math.max(0, p - zz * se),
    hi: Math.min(1, p + zz * se)
  };
}

export function bandNormalText(p, n, z, dp) {
  const b = bandNormal(p, n, z);
  const d = dp == null ? 2 : dp;
  return pctText(b.lo * 100, d) + ' to ' + pctText(b.hi * 100, d);
}

/* Equal-tailed 95% exact binomial band: P(X < kLo) <= 0.025, P(X > kHi) <= 0.025. */
export function bandExact95(n, p) {
  const pp = p == null ? 0.5 : p;
  const alpha = 0.025;
  let kLo = 0, kHi = n;
  for (let k = 0; k <= n; k++) {
    if (binomCdf(n, k, pp) > alpha) { kLo = k; break; }
  }
  for (let k = n; k >= 0; k--) {
    if (binomTailGE(n, k, pp) > alpha) { kHi = k; break; }
  }
  return { lo: kLo / n, hi: kHi / n, kLo, kHi };
}

export function binomCritical(n, p, alpha, tails, direction) {
  const perTail = (tails === 2 ? alpha / 2 : alpha);
  const out = { lower: null, upper: null };
  if (direction === 'upper' || direction === 'two') {
    for (let k = n; k >= 0; k--) {
      if (binomTailGE(n, k, p) <= perTail + 1e-12) out.upper = k;
    }
  }
  if (direction === 'lower' || direction === 'two') {
    for (let k = 0; k <= n; k++) {
      if (binomCdf(n, k, p) <= perTail + 1e-12) out.lower = k;
    }
  }
  return out;
}

export function binomPValue(n, k, p, tails, direction) {
  if (tails === 2) {
    const lower = binomCdf(n, k, p);
    const upper = binomTailGE(n, k, p);
    return Math.min(1, 2 * Math.min(lower, upper));
  }
  return direction === 'lower' ? binomCdf(n, k, p) : binomTailGE(n, k, p);
}

/* Standard normal upper-tail table for the z values used in Further Stats items. */
export const NORMAL_UPPER = { '0.5': 0.3085, '1': 0.1587, '1.5': 0.0668, '2': 0.0228, '2.5': 0.0062, '3': 0.0013 };

/* ===================== RNG + option helpers ===================== */

export function createRng(seed) {
  let a = (seed == null ? 0x9e3779b9 : seed) >>> 0;
  return function nextRandom() {
    a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  const time = Date.now() >>> 0;
  const rand = Math.floor(Math.random() * 4294967296) >>> 0;
  return (time ^ rand) >>> 0;
}

export function pickIndex(rng, length) {
  return Math.floor(rng() * length) % Math.max(1, length);
}

export function pickOne(rng, arr) {
  return arr[pickIndex(rng, arr.length)];
}

export function shuffleWith(rng, arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function hashSig(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const BAD_NUMBER_RE = /(\.\d{6,})|(\d[eE][+-]?\d)|(NaN|undefined|Infinity)/;

export function optionTextAllowed(text) {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= 120 && !BAD_NUMBER_RE.test(text);
}

/* ===================== storage (try/catch localStorage + in-memory fallback) ===================== */

const memoryStore = new Map();

function storageGet(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      const value = localStorage.getItem(key);
      if (value != null) return value;
    }
  } catch (e) { /* fall through to memory */ }
  return memoryStore.has(key) ? memoryStore.get(key) : null;
}

function storageSet(key, value) {
  memoryStore.set(key, value);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return true;
    }
  } catch (e) { /* keep the in-memory copy */ }
  return false;
}

function storageRemove(key) {
  memoryStore.delete(key);
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch (e) { /* ignore */ }
}

function readJson(key, fallback) {
  const raw = storageGet(key);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (e) {
    return fallback;
  }
}

export function loadHistory() {
  const h = readJson(QUIZ_STORAGE_KEYS.history, null);
  if (h && h.v === 1 && h.seen && typeof h.seen === 'object') return h;
  return { v: 1, seen: {} };
}

export function saveHistory(history) {
  return storageSet(QUIZ_STORAGE_KEYS.history, JSON.stringify(history));
}

export function historyKey(subjectId, levelId) {
  return String(subjectId || 'lln') + ':' + String(levelId || 'ks3');
}

export function seenSignatures(subjectId, levelId) {
  const h = loadHistory();
  const list = h.seen[historyKey(subjectId, levelId)];
  return Array.isArray(list) ? list.slice() : [];
}

export function rememberSignatures(subjectId, levelId, signatures) {
  const h = loadHistory();
  const key = historyKey(subjectId, levelId);
  const list = Array.isArray(h.seen[key]) ? h.seen[key].slice() : [];
  for (const sig of signatures) {
    const at = list.indexOf(sig);
    if (at !== -1) list.splice(at, 1);
    list.push(sig);
  }
  if (list.length > HISTORY_CAP) list.splice(0, list.length - HISTORY_CAP);
  h.seen[key] = list;
  saveHistory(h);
  return list;
}

export function loadProgress() {
  const p = readJson(QUIZ_STORAGE_KEYS.progress, null);
  if (p && p.v === 1 && Array.isArray(p.attempts)) return p;
  return { v: 1, attempts: [] };
}

export function recordAttempt(summary) {
  const p = loadProgress();
  p.attempts.push(Object.assign({ ts: Date.now() }, summary));
  if (p.attempts.length > ATTEMPT_CAP) p.attempts.splice(0, p.attempts.length - ATTEMPT_CAP);
  storageSet(QUIZ_STORAGE_KEYS.progress, JSON.stringify(p));
  return p;
}

export function loadLessonProgress() {
  const p = readJson(QUIZ_STORAGE_KEYS.lessons, null);
  if (p && p.v === 1 && p.visited && typeof p.visited === 'object') {
    if (!p.checkins || typeof p.checkins !== 'object') p.checkins = {};
    return p;
  }
  return { v: 1, visited: {}, checkins: {} };
}

export function saveLessonProgress(progress) {
  return storageSet(QUIZ_STORAGE_KEYS.lessons, JSON.stringify(progress));
}

export function lessonProgressKey(levelId, lessonId, subjectId) {
  const subject = subjectId || 'lln';
  if (subject === 'lln') return String(levelId) + ':' + String(lessonId);
  return String(subject) + ':' + String(levelId) + ':' + String(lessonId);
}

export function recordLessonVisit(levelId, lessonId, subjectId) {
  const p = loadLessonProgress();
  const key = lessonProgressKey(levelId, lessonId, subjectId);
  const prev = p.visited[key];
  p.visited[key] = { count: (prev && Number(prev.count) ? prev.count : 0) + 1, lastTs: Date.now() };
  saveLessonProgress(p);
  return p;
}

export function recordLessonCheckin(levelId, lessonId, correct, subjectId) {
  const p = loadLessonProgress();
  const key = lessonProgressKey(levelId, lessonId, subjectId);
  const prev = p.checkins[key];
  p.checkins[key] = {
    tries: (prev && Number(prev.tries) ? prev.tries : 0) + 1,
    correct: (prev && Number(prev.correct) ? prev.correct : 0) + (correct ? 1 : 0),
    lastTs: Date.now()
  };
  saveLessonProgress(p);
  return p;
}

export function lessonWasVisited(levelId, lessonId, subjectId) {
  const p = loadLessonProgress();
  return !!p.visited[lessonProgressKey(levelId, lessonId, subjectId)];
}

/* Shared LLN-6.7 privacy.html hook: clears quiz history, quiz progress and lesson progress only. */
export function clearAllLocalProgress() {
  for (const key of PROGRESS_KEYS) storageRemove(key);
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try { window.dispatchEvent(new CustomEvent('lln:progressclear', { detail: { keys: PROGRESS_KEYS.slice() } })); } catch (e) {}
  }
  if (typeof document !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try { document.dispatchEvent(new CustomEvent('lln:progressclear', { detail: { keys: PROGRESS_KEYS.slice() } })); } catch (e) {}
  }
  return true;
}

/* ===================== item generation (never-repeating) ===================== */

function normaliseOptions(raw) {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const seen = new Set();
  const out = [];
  let correctCount = 0;
  for (const opt of raw) {
    if (!opt || !optionTextAllowed(opt.text)) return null;
    const text = opt.text.trim();
    if (seen.has(text)) return null;
    seen.add(text);
    const correct = !!opt.correct;
    if (correct) correctCount += 1;
    out.push({ text, correct, misconception: opt.misconception || null, why: opt.why || null });
  }
  if (correctCount !== 1) return null;
  return out;
}

function placeOptions(rng, normalised, positionCounts) {
  const correctIndex = normalised.findIndex(opt => opt.correct);
  let best = null;
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 14; attempt++) {
    const order = shuffleWith(rng, normalised);
    const pos = order.findIndex(opt => opt.correct);
    const score = positionCounts[pos] * 10 + Math.floor(rng() * 4);
    if (score < bestScore) {
      best = order;
      bestScore = score;
    }
    if (positionCounts[pos] === 0 && positionCounts.every(c => c === positionCounts[pos])) break;
  }
  const chosenCorrect = best.findIndex(opt => opt.correct);
  positionCounts[chosenCorrect] += 1;
  return best.map((opt, idx) => ({
    text: opt.text,
    correct: opt.correct,
    misconception: opt.misconception,
    why: opt.why,
    letter: OPTION_LETTERS[idx]
  }));
}

function generateForTemplate(template, rng, seenSet, usedSigs, seenOrder) {
  let wrapped = null;
  let wrappedAge = Infinity;
  for (let attempt = 0; attempt < 80; attempt++) {
    let raw;
    try { raw = template.generate(rng); } catch (e) { raw = null; }
    if (!raw || typeof raw.prompt !== 'string' || !raw.prompt.trim()) continue;
    const key = String(raw.key == null ? '' : raw.key);
    if (!key) continue;
    const signature = template.id + '|' + key;
    if (usedSigs.has(signature)) continue;
    const options = normaliseOptions(raw.options);
    if (!options) continue;
    const item = {
      templateId: template.id,
      level: template.level,
      topic: template.topic,
      topicLabel: template.topicLabel || template.topic,
      misconception: template.misconception,
      misconceptionLabel: template.misconceptionLabel || template.misconception,
      lessonId: template.lessonId || null,
      key,
      signature,
      prompt: raw.prompt.trim(),
      figure: raw.figure || null,
      explanation: raw.explanation || '',
      trap: raw.trap || '',
      math: raw.math || null,
      options
    };
    if (seenSet.has(signature)) {
      const age = Array.isArray(seenOrder) ? seenOrder.indexOf(signature) : -1;
      const rank = age === -1 ? 0 : age;
      if (rank < wrappedAge) {
        wrapped = item;
        wrappedAge = rank;
      }
      continue;
    }
    return item;
  }
  if (wrapped) return wrapped;
  return null;
}

/* startAttempt({ subjectId, levelId, templates, count, filterTags, rngSeed, remember })
   filterTags = { misconceptions: string[], topics: string[] } to target strictly missed tags. */
export function startAttempt(opts) {
  const options = opts || {};
  const subjectId = options.subjectId || 'lln';
  const levelId = options.levelId || 'ks3';
  const allTemplates = Array.isArray(options.templates) ? options.templates.filter(item => item && item.level === levelId) : [];
  if (!allTemplates.length) throw new Error('No quiz templates for level ' + levelId);
  const rng = createRng(options.rngSeed == null ? randomSeed() : (options.rngSeed >>> 0));

  let pool = allTemplates;
  let filterTags = null;
  if (options.filterTags) {
    const misconceptions = new Set(options.filterTags.misconceptions || []);
    const topics = new Set(options.filterTags.topics || []);
    filterTags = { misconceptions, topics };
    pool = allTemplates.filter(item => misconceptions.has(item.misconception) || topics.has(item.topic));
    if (!pool.length) pool = allTemplates;
  }

  const count = Math.max(1, Number(options.count) || 8);
  const seenOrder = seenSignatures(subjectId, levelId);
  const seenSet = new Set(seenOrder);
  const usedSigs = new Set();
  const positionCounts = [0, 0, 0, 0];
  const items = [];
  const shuffledPool = shuffleWith(rng, pool);
  for (let i = 0; i < count; i++) {
    const template = shuffledPool[i % shuffledPool.length];
    const item = generateForTemplate(template, rng, seenSet, usedSigs, seenOrder);
    if (!item) continue;
    usedSigs.add(item.signature);
    item.options = placeOptions(rng, item.options, positionCounts);
    item.correctIndex = item.options.findIndex(opt => opt.correct);
    item.correctLetter = OPTION_LETTERS[item.correctIndex];
    items.push(item);
  }
  const mode = filterTags ? 'retry' : 'full';
  const attempt = {
    id: 'att-' + Date.now().toString(36) + '-' + Math.floor(rng() * 1679616).toString(36),
    subjectId,
    levelId,
    mode,
    filterTags: filterTags ? { misconceptions: Array.from(filterTags.misconceptions), topics: Array.from(filterTags.topics) } : null,
    items,
    total: items.length,
    positionCounts
  };
  if (options.remember !== false) {
    rememberSignatures(subjectId, levelId, items.map(item => item.signature));
  }
  return attempt;
}

export function isCorrectPick(item, chosen) {
  if (!item || !Number.isInteger(chosen)) return false;
  const opt = item.options[chosen];
  return !!(opt && opt.correct);
}

export function masteryBand(score, total) {
  const p = total > 0 ? score / total : 0;
  if (total > 0 && score === total) {
    return { key: 'secure', label: 'Secure', note: 'Every answer correct. Try a fresh challenge set or step up a level.' };
  }
  if (p >= 0.75) {
    return { key: 'nearly', label: 'Nearly there', note: 'One small, specific gap is left. Retry only what you missed.' };
  }
  if (p >= 0.5) {
    return { key: 'building', label: 'Building', note: 'The core idea is forming. Revise the linked lessons, then retry the gaps.' };
  }
  return { key: 'starting', label: 'Keep going', note: 'Start with the linked lessons below, then retry the exact gaps.' };
}

export function markAttempt(attempt, answers, meta) {
  const options = meta || {};
  const list = Array.isArray(answers) ? answers : [];
  const details = attempt.items.map((item, idx) => {
    const answer = list[idx];
    const chosen = answer && Number.isInteger(answer.chosen) ? answer.chosen : -1;
    const picked = chosen >= 0 && chosen < item.options.length ? item.options[chosen] : null;
    const correct = !!(picked && picked.correct);
    return {
      index: idx,
      item,
      chosen,
      picked,
      correct,
      correctOption: item.options[item.correctIndex],
      why: picked && !picked.correct ? (picked.why || item.trap) : ''
    };
  });
  const total = details.length;
  const score = details.filter(row => row.correct).length;
  const topicMap = new Map();
  const miscMap = new Map();
  for (const row of details) {
    const tKey = row.item.topic;
    if (!topicMap.has(tKey)) topicMap.set(tKey, { key: tKey, label: row.item.topicLabel, correct: 0, total: 0 });
    const tRow = topicMap.get(tKey);
    tRow.total += 1;
    if (row.correct) tRow.correct += 1;
    const mKey = row.item.misconception;
    if (!miscMap.has(mKey)) miscMap.set(mKey, { key: mKey, label: row.item.misconceptionLabel, correct: 0, total: 0 });
    const mRow = miscMap.get(mKey);
    mRow.total += 1;
    if (row.correct) mRow.correct += 1;
  }
  const byTopic = Array.from(topicMap.values());
  const byMisconception = Array.from(miscMap.values());
  const missed = details.filter(row => !row.correct);
  const result = {
    attemptId: attempt.id,
    subjectId: attempt.subjectId,
    levelId: attempt.levelId,
    mode: attempt.mode,
    score,
    total,
    percent: total ? Math.round((score / total) * 100) : 0,
    band: masteryBand(score, total),
    details,
    missed,
    byTopic,
    byMisconception,
    missedTopics: Array.from(new Set(missed.map(row => row.item.topic))),
    missedMisconceptions: Array.from(new Set(missed.map(row => row.item.misconception))),
    before: null,
    after: null,
    delta: null
  };
  if (attempt.mode === 'retry' && attempt.before) {
    result.before = attempt.before;
    result.after = { score, total };
    result.delta = score - attempt.before.score;
  }
  if (options.record !== false) {
    try {
      recordAttempt({
        subjectId: attempt.subjectId,
        levelId: attempt.levelId,
        mode: attempt.mode,
        score,
        total,
        percent: result.percent,
        missedTopics: result.missedTopics,
        missedMisconceptions: result.missedMisconceptions,
        before: result.before,
        after: result.after
      });
    } catch (e) { /* progress is best-effort and never blocks marking */ }
  }
  return result;
}

/* Weakness retry: strictly targets the misconception/topic tags missed in the previous attempt. */
export function retryFromAttempt(attempt, answers, opts) {
  const options = opts || {};
  const result = markAttempt(attempt, answers, { record: false });
  const missedCount = result.missed.length;
  if (!missedCount) return null;
  const retry = startAttempt({
    subjectId: options.subjectId || attempt.subjectId,
    levelId: options.levelId || attempt.levelId,
    templates: options.templates,
    count: missedCount,
    filterTags: { misconceptions: result.missedMisconceptions, topics: result.missedTopics },
    rngSeed: options.rngSeed,
    remember: options.remember
  });
  retry.mode = 'retry';
  retry.before = { score: 0, total: missedCount };
  retry.sourceTags = { misconceptions: result.missedMisconceptions, topics: result.missedTopics };
  return retry;
}

export function attemptSummaryText(result) {
  if (!result) return '';
  const base = result.total + ' question' + (result.total === 1 ? '' : 's') + ' · ' + result.score + '/' + result.total;
  return base;
}

/* ===================== DOM player (shared; LLN-6.6B passes its own templates + lesson links) ===================== */

function el(doc, tag, cls, text) {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function clearEl(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

function svgBox(doc, viewBox, cls) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (cls) svg.setAttribute('class', cls);
  return svg;
}

function sNode(doc, tag, attrs, text) {
  const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const key of Object.keys(attrs || {})) {
    if (attrs[key] != null) node.setAttribute(key, String(attrs[key]));
  }
  if (text != null) node.textContent = String(text);
  return node;
}

function piePath(cx, cy, r, start, end) {
  const a0 = start * Math.PI * 2 - Math.PI / 2;
  const a1 = end * Math.PI * 2 - Math.PI / 2;
  const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
  const large = (end - start) > 0.5 ? 1 : 0;
  if (end - start >= 0.9999) return 'M ' + (cx - r) + ' ' + cy + ' a ' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0 a ' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
  return 'M ' + cx + ' ' + cy + ' L ' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Z';
}

function buildFigure(doc, fig) {
  if (!fig || typeof fig !== 'object') return null;
  if (fig.type === 'spinner') {
    const sectors = Array.isArray(fig.sectors) ? fig.sectors : [];
    const total = sectors.reduce((sum, s) => sum + Math.max(0, Number(s.count) || 0), 0);
    if (!total) return null;
    const svg = svgBox(doc, '0 0 300 156', 'qz-figure-svg');
    let cursor = 0;
    sectors.forEach((sector, idx) => {
      const part = Math.max(0, Number(sector.count) || 0) / total;
      if (!part) return;
      const path = sNode(doc, 'path', { d: piePath(72, 78, 54, cursor, cursor + part), class: 'fig-seg fig-seg-' + ((idx % 6) + 1) });
      svg.appendChild(path);
      cursor += part;
    });
    svg.appendChild(sNode(doc, 'circle', { cx: 72, cy: 78, r: 6, class: 'fig-hub' }));
    svg.appendChild(sNode(doc, 'text', { x: 54, y: 150, class: 'fig-axis' }, '0'));
    svg.appendChild(sNode(doc, 'text', { x: 90, y: 150, class: 'fig-axis', 'text-anchor': 'end' }, '1'));
    sectors.forEach((sector, idx) => {
      const y = 30 + idx * 24;
      svg.appendChild(sNode(doc, 'rect', { x: 152, y: y - 10, width: 10, height: 10, class: 'fig-key fig-seg-' + ((idx % 6) + 1) }));
      svg.appendChild(sNode(doc, 'text', { x: 168, y: y, class: 'fig-text' }, sector.label + ' × ' + sector.count));
    });
    const parts = sectors.map(s => (Number(s.count) || 0) + ' ' + s.label.toLowerCase());
    svg.appendChild(sNode(doc, 'title', {}, 'Spinner with ' + parts.join(', ')));
    return svg;
  }
  if (fig.type === 'dots') {
    const total = Math.max(1, Math.min(40, Number(fig.total) || 0));
    const filled = Math.max(0, Math.min(total, Number(fig.filled) || 0));
    const cols = 20;
    const rows = Math.ceil(total / cols);
    const svg = svgBox(doc, '0 0 320 ' + (30 + rows * 18 + 18), 'qz-figure-svg');
    for (let i = 0; i < total; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      svg.appendChild(sNode(doc, 'circle', {
        cx: 22 + col * 14.5,
        cy: 18 + row * 18,
        r: 5.2,
        class: i < filled ? 'fig-dot fig-dot-on' : 'fig-dot fig-dot-off'
      }));
    }
    svg.appendChild(sNode(doc, 'text', { x: 10, y: 30 + rows * 18 + 4, class: 'fig-sub' }, (fig.filledLabel || 'Filled') + ': ' + filled + ' of ' + total));
    return svg;
  }
  if (fig.type === 'band') {
    const lo = Math.max(0, Math.min(1, Number(fig.lo) || 0));
    const hi = Math.max(lo, Math.min(1, Number(fig.hi) || 1));
    const marker = fig.marker == null ? null : Math.max(0, Math.min(1, Number(fig.marker)));
    const svg = svgBox(doc, '0 0 320 104', 'qz-figure-svg');
    const x0 = 20, span = 280, axisY = 62;
    svg.appendChild(sNode(doc, 'line', { x1: x0, y1: axisY, x2: x0 + span, y2: axisY, class: 'fig-axis-line' }));
    svg.appendChild(sNode(doc, 'rect', { x: (x0 + lo * span).toFixed(2), y: 46, width: Math.max(1, (hi - lo) * span).toFixed(2), height: 30, class: 'fig-band' }));
    if (fig.p != null) {
      const px = x0 + Math.max(0, Math.min(1, Number(fig.p))) * span;
      svg.appendChild(sNode(doc, 'line', { x1: px.toFixed(2), y1: 40, x2: px.toFixed(2), y2: 80, class: 'fig-centre' }));
    }
    if (marker != null) {
      const mx = x0 + marker * span;
      svg.appendChild(sNode(doc, 'circle', { cx: mx.toFixed(2), cy: axisY, r: 5.5, class: 'fig-marker' }));
    }
    svg.appendChild(sNode(doc, 'text', { x: x0, y: 96, class: 'fig-axis' }, '0%'));
    svg.appendChild(sNode(doc, 'text', { x: x0 + span, y: 96, class: 'fig-axis', 'text-anchor': 'end' }, '100%'));
    svg.appendChild(sNode(doc, 'text', { x: 160, y: 20, class: 'fig-sub', 'text-anchor': 'middle' }, fig.caption || ('95% band: ' + Math.round(lo * 1000) / 10 + '% to ' + Math.round(hi * 1000) / 10 + '%')));
    if (marker != null && fig.markerLabel) svg.appendChild(sNode(doc, 'text', { x: x0 + marker * span, y: 36, class: 'fig-axis', 'text-anchor': 'middle' }, fig.markerLabel));
    return svg;
  }
  if (fig.type === 'table') {
    const wrap = el(doc, 'div', 'qz-figure-table');
    const table = el(doc, 'table', 'compare-table');
    if (fig.caption) {
      const cap = el(doc, 'caption', null, fig.caption);
      table.appendChild(cap);
    }
    const thead = el(doc, 'thead');
    const hr = el(doc, 'tr');
    for (const head of (fig.headers || [])) {
      const th = el(doc, 'th', null, head);
      th.scope = 'col';
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el(doc, 'tbody');
    for (const row of (fig.rows || [])) {
      const tr = el(doc, 'tr');
      for (const cell of row) tr.appendChild(el(doc, 'td', null, cell));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }
  return null;
}

function barRow(doc, row) {
  const wrap = el(doc, 'div', 'qz-bar-row');
  wrap.appendChild(el(doc, 'span', 'qz-bar-label', row.label));
  const svg = svgBox(doc, '0 0 100 10', 'qz-bar');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.appendChild(sNode(doc, 'rect', { x: 0, y: 1, width: 100, height: 8, class: 'qz-bar-bg' }));
  const width = row.total ? Math.max(0, Math.min(100, (row.correct / row.total) * 100)) : 0;
  svg.appendChild(sNode(doc, 'rect', { x: 0, y: 1, width: width.toFixed(1), height: 8, class: row.correct === row.total ? 'qz-bar-fill good' : 'qz-bar-fill warn' }));
  wrap.appendChild(svg);
  wrap.appendChild(el(doc, 'span', 'qz-bar-val', row.correct + '/' + row.total + ' correct'));
  return wrap;
}

/* mountQuizApp({ root, subjectId, levelId, templates, lessonLinks, count, nextLevel(levelId), onLevelChange?, renderCue?(host) }) */
export function mountQuizApp(options) {
  const root = options && options.root;
  if (!root || typeof document === 'undefined') return null;
  const doc = root.ownerDocument;
  const cfg = {
    subjectId: options.subjectId || 'lln',
    levelId: options.levelId || 'ks3',
    templates: Array.isArray(options.templates) ? options.templates : [],
    lessonLinks: options.lessonLinks || {},
    count: Number(options.count) || 8,
    nextLevel: typeof options.nextLevel === 'function' ? options.nextLevel : () => null,
    renderCue: typeof options.renderCue === 'function' ? options.renderCue : null,
    levelLabel: options.levelLabel || (id => id),
    title: options.title || 'LLN Diagnostic Test',
    lead: options.lead || 'Eight multiple-choice questions at your current level. Every attempt uses fresh numbers or unseen scenarios, so the same question does not repeat. After marking you get topic bars, misconception notes, lesson links and a retry aimed at your gaps.',
    points: Array.isArray(options.points) ? options.points : [
      'Multiple choice only: no typed working-out.',
      'Marked instantly in this browser.',
      'Clear local progress removes this level history, attempts and lesson ticks.'
    ]
  };

  let state = { view: 'intro', attempt: null, answers: [], index: 0, result: null, notice: '' };
  const shell = el(doc, 'div', 'qz-shell');
  shell.setAttribute('lang', 'en');
  shell.setAttribute('dir', 'ltr');
  clearEl(root);
  root.appendChild(shell);

  function cueHost(header) {
    const host = el(doc, 'div', 'qz-cue');
    host.id = 'testCurriculumCue';
    header.appendChild(host);
    if (cfg.renderCue) cfg.renderCue(host);
    return host;
  }

  function privacyLine() {
    const p = el(doc, 'p', 'qz-privacy', PRIVACY_NOTICE);
    p.setAttribute('role', 'note');
    return p;
  }

  function addHeader(parent, title, headingId) {
    const head = el(doc, 'div', 'qz-head');
    cueHost(head);
    const h = el(doc, 'h3', 'qz-title', title);
    if (headingId) h.id = headingId;
    h.tabIndex = -1;
    head.appendChild(h);
    parent.appendChild(head);
  }

  function addActions(parent, list) {
    const row = el(doc, 'div', 'qz-actions');
    for (const spec of list) {
      const b = el(doc, 'button', 'qz-btn' + (spec.variant ? ' ' + spec.variant : ''), spec.label);
      b.type = 'button';
      b.setAttribute('data-qz-action', spec.action);
      if (spec.disabled) b.disabled = true;
      row.appendChild(b);
    }
    parent.appendChild(row);
    return row;
  }

  function actionRowSpecs(resultView) {
    const specs = [];
    const perfect = state.result && state.result.total > 0 && state.result.score === state.result.total;
    if (resultView) {
      if (state.result && state.result.missed.length > 0) {
        specs.push({ action: 'retry', label: 'Retry test tailored to your weaknesses', variant: 'primary' });
      }
      specs.push({ action: 'fresh', label: perfect ? 'Try a fresh challenge set' : 'Take a fresh full test', variant: perfect ? 'primary' : '' });
    } else {
      specs.push({ action: 'start', label: 'Start full test', variant: 'primary' });
    }
    specs.push({ action: 'clear', label: 'Clear local progress', variant: 'ghost' });
    return specs;
  }

  function renderIntro() {
    const wrap = el(doc, 'section', 'qz-view qz-intro');
    addHeader(wrap, cfg.title, 'qzIntroTitle');
    wrap.appendChild(privacyLine());
    const p = el(doc, 'p', 'qz-lead', cfg.lead);
    wrap.appendChild(p);
    if (state.notice) {
      const note = el(doc, 'p', 'qz-notice', state.notice);
      note.setAttribute('role', 'status');
      wrap.appendChild(note);
    }
    const progress = loadProgress();
    const attempts = progress.attempts.filter(row => row.subjectId === cfg.subjectId && row.levelId === cfg.levelId);
    if (attempts.length) {
      const last = attempts[attempts.length - 1];
      wrap.appendChild(el(doc, 'p', 'qz-last', 'Last attempt at ' + cfg.levelLabel(cfg.levelId) + ': ' + last.score + '/' + last.total + (last.mode === 'retry' ? ' (weakness retry)' : '') + '. Local attempts stored: ' + attempts.length + '.'));
    }
    addActions(wrap, actionRowSpecs(false));
    const facts = el(doc, 'ul', 'qz-points');
    for (const line of cfg.points) {
      facts.appendChild(el(doc, 'li', null, line));
    }
    wrap.appendChild(facts);
    return wrap;
  }

  function renderQuestion() {
    const attempt = state.attempt;
    const item = attempt.items[state.index];
    const answered = state.answers[state.index] != null;
    const wrap = el(doc, 'section', 'qz-view qz-quiz');
    if (attempt.mode === 'retry') {
      wrap.appendChild(el(doc, 'p', 'qz-retry-note', 'Weakness retry: ' + attempt.total + ' question' + (attempt.total === 1 ? '' : 's') + ' on the tags you missed.'));
    } else {
      wrap.appendChild(el(doc, 'p', 'qz-retry-note', 'Full test: ' + attempt.total + ' fresh questions at ' + cfg.levelLabel(attempt.levelId) + '.'));
    }
    const meter = el(doc, 'div', 'qz-progress-wrap');
    const label = el(doc, 'p', 'qz-progress-text', 'Question ' + (state.index + 1) + ' of ' + attempt.total);
    meter.appendChild(label);
    const prog = svgBox(doc, '0 0 100 4', 'qz-progress');
    prog.setAttribute('preserveAspectRatio', 'none');
    prog.appendChild(sNode(doc, 'rect', { x: 0, y: 0, width: 100, height: 4, class: 'qz-progress-bg' }));
    prog.appendChild(sNode(doc, 'rect', { x: 0, y: 0, width: (((state.index + 1) / attempt.total) * 100).toFixed(1), height: 4, class: 'qz-progress-fill' }));
    meter.appendChild(prog);
    wrap.appendChild(meter);

    const prompt = el(doc, 'h3', 'qz-prompt', item.prompt);
    prompt.id = 'qzPrompt';
    prompt.tabIndex = -1;
    wrap.appendChild(prompt);
    wrap.appendChild(el(doc, 'p', 'qz-meta', item.topicLabel + ' · ' + item.misconceptionLabel));

    const figure = buildFigure(doc, item.figure);
    if (figure) wrap.appendChild(figure);

    const list = el(doc, 'div', 'qz-options');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-labelledby', 'qzPrompt');
    const chosen = answered ? state.answers[state.index].chosen : -1;
    item.options.forEach((opt, idx) => {
      const btn = el(doc, 'button', 'qz-option');
      btn.type = 'button';
      btn.setAttribute('data-qz-option', String(idx));
      btn.setAttribute('aria-pressed', String(answered && chosen === idx));
      btn.appendChild(el(doc, 'span', 'qz-letter', opt.letter));
      btn.appendChild(el(doc, 'span', 'qz-opt-text', opt.text));
      if (answered) {
        btn.disabled = true;
        if (opt.correct) btn.classList.add('correct');
        if (idx === chosen && !opt.correct) btn.classList.add('wrong');
      }
      list.appendChild(btn);
    });
    wrap.appendChild(list);

    if (answered) {
      const picked = item.options[chosen];
      const ok = !!(picked && picked.correct);
      const fb = el(doc, 'div', 'qz-feedback ' + (ok ? 'good' : 'bad'));
      fb.setAttribute('role', 'status');
      fb.setAttribute('aria-live', 'polite');
      fb.appendChild(el(doc, 'p', 'qz-fb-head', ok ? 'Correct.' : 'Not quite. Correct answer: ' + item.correctLetter + ' — ' + item.options[item.correctIndex].text + '.'));
      if (item.explanation) fb.appendChild(el(doc, 'p', 'qz-fb-why', 'Why the right answer holds: ' + item.explanation));
      if (!ok) {
        const why = picked && picked.why ? picked.why : item.trap;
        if (why) fb.appendChild(el(doc, 'p', 'qz-fb-trap', 'Why that misconception traps people: ' + why));
        fb.appendChild(el(doc, 'p', 'qz-fb-tag', 'Misconception: ' + (picked && picked.misconception ? item.misconceptionLabel : item.misconceptionLabel)));
      }
      wrap.appendChild(fb);
      const nextLabel = state.index >= attempt.total - 1 ? 'See my review' : 'Next question';
      const nextRow = el(doc, 'div', 'qz-actions');
      const nextBtn = el(doc, 'button', 'qz-btn primary', nextLabel);
      nextBtn.type = 'button';
      nextBtn.setAttribute('data-qz-action', 'next');
      nextBtn.id = 'qzNextBtn';
      nextRow.appendChild(nextBtn);
      wrap.appendChild(nextRow);
    }
    wrap.appendChild(privacyLine());
    return wrap;
  }

  function renderReview() {
    const result = state.result;
    const attempt = state.attempt;
    const wrap = el(doc, 'section', 'qz-view qz-review');
    addHeader(wrap, 'Mark review', 'qzReviewTitle');
    const scoreBox = el(doc, 'div', 'qz-score');
    scoreBox.appendChild(el(doc, 'p', 'qz-score-num', result.score + ' / ' + result.total));
    scoreBox.appendChild(el(doc, 'p', 'qz-band', result.band.label + ' · ' + result.percent + '%'));
    scoreBox.appendChild(el(doc, 'p', 'qz-band-note', result.band.note));
    if (result.before && result.after) {
      const deltaText = 'Weakness retry: ' + result.before.score + '/' + result.before.total + ' → ' + result.after.score + '/' + result.after.total + ' (' + (result.delta >= 0 ? '+' : '') + result.delta + ')';
      scoreBox.appendChild(el(doc, 'p', 'qz-delta', deltaText));
    }
    if (result.total > 0 && result.score === result.total) {
      scoreBox.appendChild(el(doc, 'p', 'qz-perfect', '100% — Secure. Every answer correct.'));
    }
    wrap.appendChild(scoreBox);
    wrap.appendChild(privacyLine());

    const specs = actionRowSpecs(true);
    const next = result.total > 0 && result.score === result.total ? cfg.nextLevel(result.levelId) : null;
    const topRow = addActions(wrap, specs);
    if (next) {
      const stepBtn = el(doc, 'button', 'qz-btn ghost', 'Step up to ' + next.label + ' →');
      stepBtn.type = 'button';
      stepBtn.setAttribute('data-open-curriculum', '');
      topRow.appendChild(stepBtn);
    }

    const barsHead = el(doc, 'h4', 'qz-subhead', 'Topic accuracy');
    wrap.appendChild(barsHead);
    const bars1 = el(doc, 'div', 'qz-bars');
    for (const row of result.byTopic) bars1.appendChild(barRow(doc, row));
    wrap.appendChild(bars1);
    wrap.appendChild(el(doc, 'h4', 'qz-subhead', 'Misconception check'));
    const bars2 = el(doc, 'div', 'qz-bars');
    for (const row of result.byMisconception) bars2.appendChild(barRow(doc, row));
    wrap.appendChild(bars2);

    wrap.appendChild(el(doc, 'h4', 'qz-subhead', 'Question by question'));
    const list = el(doc, 'ol', 'qz-review-list');
    result.details.forEach((row, idx) => {
      const item = row.item;
      const li = el(doc, 'li', 'qz-review-item ' + (row.correct ? 'is-correct' : 'is-missed'));
      const head = el(doc, 'div', 'qz-review-head');
      head.appendChild(el(doc, 'span', 'qz-review-num', 'Q' + (idx + 1) + ' · ' + item.topicLabel));
      head.appendChild(el(doc, 'span', 'qz-chip ' + (row.correct ? 'good' : 'warn'), row.correct ? 'Correct' : 'Missed'));
      li.appendChild(head);
      li.appendChild(el(doc, 'p', 'qz-review-prompt', item.prompt));
      const figure = buildFigure(doc, item.figure);
      if (figure) li.appendChild(figure);
      const pickText = row.picked ? row.picked.letter + ' — ' + row.picked.text : 'No answer';
      li.appendChild(el(doc, 'p', 'qz-review-pick ' + (row.correct ? 'good' : 'bad'), 'Your pick: ' + pickText));
      li.appendChild(el(doc, 'p', 'qz-review-correct', 'Correct answer: ' + item.correctLetter + ' — ' + row.correctOption.text));
      if (item.explanation) li.appendChild(el(doc, 'p', 'qz-review-why', 'Why the right answer holds: ' + item.explanation));
      if (!row.correct) {
        const why = row.why || item.trap;
        if (why) li.appendChild(el(doc, 'p', 'qz-review-trap', 'Why that misconception traps people (' + item.misconceptionLabel + '): ' + why));
      }
      const lessonTitle = cfg.lessonLinks[item.lessonId];
      if (item.lessonId && lessonTitle) {
        const link = el(doc, 'a', 'qz-revise', 'Revise this lesson →');
        link.setAttribute('href', '#lesson-' + item.lessonId);
        link.setAttribute('data-revise-lesson', item.lessonId);
        link.setAttribute('data-revise-title', lessonTitle);
        li.appendChild(link);
      }
      list.appendChild(li);
    });
    wrap.appendChild(list);
    addActions(wrap, specs);
    return wrap;
  }

  function render() {
    clearEl(shell);
    let view;
    if (state.view === 'quiz' && state.attempt && state.attempt.items.length) view = renderQuestion();
    else if (state.view === 'review' && state.result) view = renderReview();
    else view = renderIntro();
    shell.appendChild(view);
  }

  function focusViewHeading() {
    for (const id of ['qzPrompt', 'qzReviewTitle', 'qzIntroTitle']) {
      const target = doc.getElementById(id);
      if (target && typeof target.focus === 'function') {
        if (typeof target.scrollIntoView === 'function') {
          try { target.scrollIntoView({ block: 'nearest' }); } catch (err) {}
        }
        target.focus({ preventScroll: true });
        return;
      }
    }
  }

  function startFresh() {
    state.attempt = startAttempt({
      subjectId: cfg.subjectId,
      levelId: cfg.levelId,
      templates: cfg.templates,
      count: cfg.count
    });
    state.answers = new Array(state.attempt.items.length).fill(null);
    state.index = 0;
    state.result = null;
    state.notice = '';
    state.view = 'quiz';
    render();
    focusViewHeading();
  }

  function startRetry() {
    if (!state.attempt) return;
    const retry = retryFromAttempt(state.attempt, state.answers, {
      subjectId: cfg.subjectId,
      levelId: cfg.levelId,
      templates: cfg.templates
    });
    if (!retry) return;
    state.attempt = retry;
    state.answers = new Array(retry.items.length).fill(null);
    state.index = 0;
    state.result = null;
    state.view = 'quiz';
    render();
    focusViewHeading();
  }

  function finishAttempt() {
    state.result = markAttempt(state.attempt, state.answers, { record: true });
    state.view = 'review';
    render();
    focusViewHeading();
  }

  function pickOption(idx) {
    if (state.view !== 'quiz' || !state.attempt) return;
    if (state.answers[state.index] != null) return;
    const item = state.attempt.items[state.index];
    if (!Number.isInteger(idx) || idx < 0 || idx >= item.options.length) return;
    state.answers[state.index] = { chosen: idx };
    render();
    const nextBtn = doc.getElementById('qzNextBtn');
    if (nextBtn && typeof nextBtn.focus === 'function') nextBtn.focus({ preventScroll: true });
  }

  function onShellClick(e) {
    const target = e.target;
    if (!target || !target.closest) return;
    const opt = target.closest('[data-qz-option]');
    if (opt && shell.contains(opt)) {
      pickOption(parseInt(opt.getAttribute('data-qz-option'), 10));
      return;
    }
    const action = target.closest('[data-qz-action]');
    if (!action || !shell.contains(action)) return;
    const act = action.getAttribute('data-qz-action');
    if (act === 'start' || act === 'fresh') startFresh();
    else if (act === 'retry') startRetry();
    else if (act === 'next') {
      if (!state.attempt) return;
      if (state.index >= state.attempt.total - 1) finishAttempt();
      else {
        state.index += 1;
        render();
        focusViewHeading();
      }
    } else if (act === 'clear') {
      clearAllLocalProgress();
      state.notice = 'Local progress cleared. Quiz history, attempts and lesson ticks are removed from this browser.';
      state.view = 'intro';
      state.attempt = null;
      state.answers = [];
      state.result = null;
      render();
      focusViewHeading();
    }
  }

  shell.addEventListener('click', onShellClick);
  render();

  return {
    shell,
    setLevel(levelId) {
      if (!levelId || levelId === cfg.levelId) return;
      cfg.levelId = levelId;
      state = { view: 'intro', attempt: null, answers: [], index: 0, result: null, notice: '' };
      render();
    },
    refresh() { render(); },
    getState() { return state; },
    destroy() {
      shell.removeEventListener('click', onShellClick);
      clearEl(root);
    }
  };
}
