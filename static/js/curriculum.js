/* LLN curriculum.js - shared 5-level curriculum store, Settings dropdown and live page tailoring cues.
   Page-agnostic: no top-level DOM access, so Node tests can import the metadata and store safely.
   Persists only under localStorage key 'lln-curriculum' (validated, try/catch + in-memory fallback). */

export const CURRICULUM_KEY = 'lln-curriculum';
export const DEFAULT_CURRICULUM = 'ks3';

export const CURRICULA = [
  {
    id: 'ks3',
    label: 'KS3',
    stage: 'Key Stage 3',
    summary: 'Probability on the 0–1 scale, equally likely outcomes, relative frequency and expected results.',
    playground: {
      framing: 'KS3: probability scale, equally likely outcomes and relative frequency.',
      formula: 'Relative frequency = number of successes ÷ number of trials',
      hint: 'Try this: pick Fair coin and press Quick flip ×10. Watch how far the share can jump from 50%.',
      experiment: 'Fair coin → Quick flip ×10, then ×100.'
    }
  },
  {
    id: 'gcse-f',
    label: 'GCSE Foundation',
    stage: 'GCSE Foundation tier',
    summary: 'Experimental and theoretical probability, expected frequency n × p and fair sampling.',
    playground: {
      framing: 'GCSE Foundation: experimental probability, expected frequency and sampling.',
      formula: 'Expected frequency = n × p        Experimental probability = successes ÷ trials',
      hint: 'Try this: spin the Fair coin ×100, then ×1,000. Compare the experimental share with the theoretical 50%.',
      experiment: 'Fair coin → Quick flip ×100, then ×1,000.'
    }
  },
  {
    id: 'gcse-h',
    label: 'GCSE Higher',
    stage: 'GCSE Higher tier',
    summary: 'Relative frequency, conditional probability, set notation, independence and 95% sampling bands.',
    playground: {
      framing: 'GCSE Higher: relative frequency, independence, conditional probability and sampling bands.',
      formula: 'P(A ∩ B) = P(A) × P(B) when independent        P(A | B) = P(A ∩ B) ÷ P(B)',
      hint: 'Try this: load Biased Coin, start Live stream with Log X, and check whether the share settles inside the 95% band.',
      experiment: 'Biased Coin → Live stream → Log X.'
    }
  },
  {
    id: 'alevel-maths',
    label: 'A-Level Maths',
    stage: 'A-Level Mathematics',
    summary: 'Binomial distribution B(n, p), cumulative probabilities, normal suitability and 1- or 2-tail binomial hypothesis tests.',
    cltNote: 'The Central Limit Theorem is not part of A-Level Maths; it is covered in A-Level Further Statistics.',
    playground: {
      framing: 'A-Level Maths: binomial models, expected value, variance and hypothesis tests.',
      formula: 'X ~ B(n, p):  E(X) = np,  Var(X) = np(1 − p),  P(X = k) = nCk · p^k · (1 − p)^(n − k)',
      hint: 'Try this: on Fair die open Sample Mean, run Live stream and check the running mean settling near E(X) = 3.5 inside 3.5 ± 1.96σ/√n.',
      experiment: 'Fair die → Sample Mean → Live stream.'
    }
  },
  {
    id: 'further-stats',
    label: 'A-Level Further Stats',
    stage: 'A-Level Further Statistics',
    summary: 'Sample mean X̄, Var(X̄) = σ²/n, SE = √(p(1 − p)/n), 95% band derivation, Chebyshev, LLN convergence and the Central Limit Theorem.',
    cltNote: 'The Central Limit Theorem is part of A-Level Further Statistics: X̄ ≈ N(μ, σ²/n) for large n.',
    playground: {
      framing: 'A-Level Further Stats: sample mean, standard error, 95% bands, LLN convergence and the CLT.',
      formula: 'Var(X̄) = σ²/n,  SE(p̂) = √(p(1 − p)/n),  95% band: p ± 1.96·SE,  CLT: X̄ ≈ N(μ, σ²/n)',
      hint: 'Try this: load Fair coin, start Live stream with Log X, and read the 95% band at n = 100 and n = 400. Four times the trials halves the width.',
      experiment: 'Fair coin → Live stream → Log X → compare bands at n = 100 and n = 400.'
    }
  }
];

export const CURRICULUM_IDS = CURRICULA.map(item => item.id);
export const CURRICULUM_LEVELS = CURRICULA;
export const NEXT_CURRICULUM = {
  'ks3': 'gcse-f',
  'gcse-f': 'gcse-h',
  'gcse-h': 'alevel-maths',
  'alevel-maths': 'further-stats',
  'further-stats': null
};
export const PREV_CURRICULUM = {
  'ks3': null,
  'gcse-f': 'ks3',
  'gcse-h': 'gcse-f',
  'alevel-maths': 'gcse-h',
  'further-stats': 'alevel-maths'
};

const listeners = [];
let memoryId = DEFAULT_CURRICULUM;
let wired = false;
let uiReady = false;

export function isCurriculumId(id) {
  return typeof id === 'string' && CURRICULUM_IDS.indexOf(id) !== -1;
}

export function getCurriculumInfo(id) {
  const key = isCurriculumId(id) ? id : DEFAULT_CURRICULUM;
  for (const item of CURRICULA) if (item.id === key) return item;
  return CURRICULA[0];
}

export function nextCurriculumInfo(id) {
  const nextId = NEXT_CURRICULUM[getCurriculumInfo(id).id];
  return nextId ? getCurriculumInfo(nextId) : null;
}

function readStored() {
  try {
    if (typeof localStorage !== 'undefined') {
      const value = localStorage.getItem(CURRICULUM_KEY);
      if (value != null) return value;
    }
  } catch (e) { /* private mode or blocked storage: use memory fallback */ }
  return memoryId;
}

function writeStored(id) {
  memoryId = id;
  let ok = false;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CURRICULUM_KEY, id);
      ok = true;
    }
  } catch (e) { ok = false; }
  return ok;
}

export function getCurriculum() {
  const stored = readStored();
  if (isCurriculumId(stored)) {
    memoryId = stored;
    return stored;
  }
  return DEFAULT_CURRICULUM;
}

function emitCurriculum(detail) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try { window.dispatchEvent(new CustomEvent('lln:curriculumchange', { detail })); } catch (e) {}
  }
  if (typeof document !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try { document.dispatchEvent(new CustomEvent('lln:curriculumchange', { detail })); } catch (e) {}
  }
  for (const fn of listeners.slice()) {
    try { fn(detail); } catch (e) {}
  }
}

export function setCurriculum(id, opts) {
  const options = opts || {};
  const nextId = isCurriculumId(id) ? id : DEFAULT_CURRICULUM;
  const previous = getCurriculum();
  memoryId = nextId;
  if (options.persist !== false) writeStored(nextId);
  syncCurriculumUi();
  if (previous !== nextId || options.force) {
    const info = getCurriculumInfo(nextId);
    const detail = { id: nextId, label: info.label, previous, info };
    emitCurriculum(detail);
    return detail;
  }
  return { id: nextId, label: getCurriculumInfo(nextId).label, previous, info: getCurriculumInfo(nextId) };
}

export function onCurriculumChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i !== -1) listeners.splice(i, 1);
  };
}

/* ================== DOM: Settings dropdown (role=listbox, green lamp on the active level, hollow rings elsewhere) ================== */

function node(doc, tag, cls, text) {
  const el = doc.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function optionButton(doc, item) {
  const btn = node(doc, 'button', 'curr-option');
  btn.type = 'button';
  btn.id = 'currOption-' + item.id;
  btn.setAttribute('role', 'option');
  btn.setAttribute('data-curriculum-option', item.id);
  btn.setAttribute('aria-selected', 'false');
  btn.tabIndex = -1;
  const dot = node(doc, 'span', 'curr-dot');
  dot.setAttribute('aria-hidden', 'true');
  const text = node(doc, 'span', 'curr-opt-text');
  text.appendChild(node(doc, 'span', 'curr-opt-label', item.label));
  text.appendChild(node(doc, 'span', 'curr-opt-sub', item.stage));
  btn.appendChild(dot);
  btn.appendChild(text);
  return btn;
}

function listOptions() {
  const list = typeof document !== 'undefined' ? document.getElementById('curriculumOptions') : null;
  return list ? Array.from(list.querySelectorAll('[data-curriculum-option]')) : [];
}

function isPickerOpen() {
  const list = typeof document !== 'undefined' ? document.getElementById('curriculumOptions') : null;
  return !!(list && !list.hidden);
}

function focusOption(id) {
  const btn = typeof document !== 'undefined' ? document.getElementById('currOption-' + id) : null;
  if (btn && typeof btn.focus === 'function') btn.focus();
}

function openPicker(focusSelected) {
  const list = document.getElementById('curriculumOptions');
  const trigger = document.getElementById('curriculumTrigger');
  if (!list || !trigger) return;
  list.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  trigger.classList.add('open');
  try { if (typeof list.scrollIntoView === 'function') list.scrollIntoView({ block: 'start' }); } catch (e) {}
  if (focusSelected) focusOption(getCurriculum());
}

function closePicker(returnFocus) {
  const list = typeof document !== 'undefined' ? document.getElementById('curriculumOptions') : null;
  const trigger = typeof document !== 'undefined' ? document.getElementById('curriculumTrigger') : null;
  if (!list || !trigger) return;
  if (list.hidden) return;
  list.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  trigger.classList.remove('open');
  for (const opt of list.querySelectorAll('[data-curriculum-option]')) opt.tabIndex = -1;
  if (returnFocus && typeof trigger.focus === 'function') trigger.focus();
}

function buildPicker() {
  const picker = document.getElementById('curriculumPicker');
  if (!picker || picker.dataset.built === '1') return;
  const doc = picker.ownerDocument;
  picker.dataset.built = '1';
  while (picker.firstChild) picker.removeChild(picker.firstChild);
  const trigger = node(doc, 'button', 'curr-trigger');
  trigger.type = 'button';
  trigger.id = 'curriculumTrigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'curriculumOptions');
  const main = node(doc, 'span', 'curr-trigger-main');
  const dot = node(doc, 'span', 'curr-dot');
  dot.setAttribute('aria-hidden', 'true');
  const label = node(doc, 'span', 'curr-trigger-label', 'KS3');
  label.id = 'curriculumTriggerLabel';
  main.appendChild(dot);
  main.appendChild(label);
  const hint = node(doc, 'span', 'curr-trigger-hint', 'Change');
  trigger.appendChild(main);
  trigger.appendChild(hint);
  const list = node(doc, 'div', 'curr-list');
  list.id = 'curriculumOptions';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Curriculum level');
  list.hidden = true;
  for (const item of CURRICULA) list.appendChild(optionButton(doc, item));
  picker.appendChild(trigger);
  picker.appendChild(list);
}

function onPickerKeydown(e) {
  const trigger = e.target && e.target.closest ? e.target.closest('#curriculumTrigger') : null;
  if (trigger) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (isPickerOpen()) closePicker(false); else openPicker(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePicker(false);
    }
    return;
  }
  const option = e.target && e.target.closest ? e.target.closest('[data-curriculum-option]') : null;
  if (!option) return;
  const options = listOptions();
  const idx = options.indexOf(option);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next = options[(idx + step + options.length) % options.length];
    if (next && typeof next.focus === 'function') next.focus();
  } else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    const target = e.key === 'Home' ? options[0] : options[options.length - 1];
    if (target && typeof target.focus === 'function') target.focus();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closePicker(true);
  } else if (e.key === 'Tab') {
    closePicker(false);
  }
}

function onDocumentClick(e) {
  const target = e.target;
  if (!target || !target.closest) return;
  const trigger = target.closest('#curriculumTrigger');
  if (trigger) {
    e.preventDefault();
    if (isPickerOpen()) closePicker(false); else openPicker(false);
    return;
  }
  const option = target.closest('[data-curriculum-option]');
  if (option) {
    const id = option.getAttribute('data-curriculum-option');
    closePicker(false);
    setCurriculum(id);
    const trigger = document.getElementById('curriculumTrigger');
    if (trigger && typeof trigger.focus === 'function') trigger.focus();
    return;
  }
  if (target.closest('#curriculumPicker')) return;
  if (isPickerOpen()) closePicker(false);
}

function onStorageEvent(e) {
  if (!e) return;
  if (e.key === null) {
    memoryId = DEFAULT_CURRICULUM;
    syncCurriculumUi();
    emitCurriculum({ id: getCurriculum(), label: getCurriculumInfo(getCurriculum()).label, previous: null, info: getCurriculumInfo(getCurriculum()), external: true });
    return;
  }
  if (e.key !== CURRICULUM_KEY) return;
  const previous = getCurriculum();
  const nextId = isCurriculumId(e.newValue) ? e.newValue : DEFAULT_CURRICULUM;
  memoryId = nextId;
  syncCurriculumUi();
  if (previous !== nextId) {
    const info = getCurriculumInfo(nextId);
    emitCurriculum({ id: nextId, label: info.label, previous, info, external: true });
  }
}

export function initCurriculumUi() {
  if (typeof document === 'undefined') return;
  buildPicker();
  if (!wired) {
    wired = true;
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onPickerKeydown);
    if (typeof window !== 'undefined') window.addEventListener('storage', onStorageEvent);
  }
  uiReady = true;
  syncCurriculumUi();
}

export function syncCurriculumUi() {
  if (typeof document === 'undefined') return;
  const info = getCurriculumInfo(getCurriculum());
  const label = document.getElementById('curriculumTriggerLabel');
  if (label) label.textContent = info.label;
  const trigger = document.getElementById('curriculumTrigger');
  if (trigger) trigger.setAttribute('aria-label', 'Curriculum: ' + info.label + '. Open the list to change level.');
  for (const opt of listOptions()) {
    const id = opt.getAttribute('data-curriculum-option');
    const active = id === info.id;
    opt.setAttribute('aria-selected', String(active));
    opt.classList.toggle('active', active);
    opt.tabIndex = active ? 0 : -1;
  }
  updateCues();
}

/* ================== Quiet level cue: filled green dot + label, opens Settings -> Curriculum ================== */

export function mountCurriculumCue(host, opts) {
  if (!host || typeof document === 'undefined') return null;
  const options = opts || {};
  const doc = host.ownerDocument;
  if (host.dataset.currMounted === '1') {
    updateCues();
    return host.querySelector('.curr-cue');
  }
  host.dataset.currMounted = '1';
  while (host.firstChild) host.removeChild(host.firstChild);
  const info = getCurriculumInfo(getCurriculum());
  const variant = options.variant || 'compact';
  const wrap = variant === 'home' ? node(doc, 'div', 'curr-home') : host;
  const btn = node(doc, 'button', 'curr-cue');
  btn.type = 'button';
  btn.setAttribute('data-open-curriculum', '');
  btn.setAttribute('data-curr-cue', '');
  btn.setAttribute('lang', 'en');
  btn.setAttribute('dir', 'ltr');
  const dot = node(doc, 'span', 'curr-dot');
  dot.setAttribute('aria-hidden', 'true');
  const text = node(doc, 'span', 'curr-cue-label', info.label);
  btn.appendChild(dot);
  btn.appendChild(text);
  if (variant === 'compact') {
    btn.appendChild(node(doc, 'span', 'curr-cue-hint', 'Change in Settings'));
    host.appendChild(btn);
  } else {
    wrap.appendChild(btn);
    const note = node(doc, 'p', 'curr-home-note', info.label + ': ' + info.summary);
    note.setAttribute('data-curr-cue-note', '');
    wrap.appendChild(note);
    if (wrap !== host) host.appendChild(wrap);
  }
  updateCues();
  return btn;
}

export function updateCues() {
  if (typeof document === 'undefined') return;
  const info = getCurriculumInfo(getCurriculum());
  for (const cue of document.querySelectorAll('[data-curr-cue]')) {
    const label = cue.querySelector('.curr-cue-label');
    if (label) label.textContent = info.label;
    cue.setAttribute('aria-label', 'Curriculum: ' + info.label + '. Change in Settings.');
    cue.setAttribute('title', 'Curriculum: ' + info.label + '. Opens Settings → Curriculum.');
  }
  for (const note of document.querySelectorAll('[data-curr-cue-note]')) {
    note.textContent = info.label + ': ' + info.summary;
  }
}

/* ================== Live page tailoring: playground.html hints and index.html cue ================== */

function renderPlaygroundTailor() {
  const host = typeof document !== 'undefined' ? document.getElementById('pgCurriculumTailor') : null;
  if (!host) return;
  const info = getCurriculumInfo(getCurriculum());
  const p = info.playground;
  const set = (sel, value) => {
    const el = host.querySelector(sel);
    if (el) el.textContent = value;
  };
  set('[data-curr-tailor="framing"]', p.framing);
  set('[data-curr-tailor="formula"]', p.formula);
  set('[data-curr-tailor="hint"]', p.hint);
  set('[data-curr-tailor="experiment"]', 'Suggested experiment: ' + p.experiment);
  host.setAttribute('data-curr', info.id);
}

function buildPlaygroundTailor() {
  const host = typeof document !== 'undefined' ? document.getElementById('pgCurriculumTailor') : null;
  if (!host) return;
  if (host.dataset.built === '1') { renderPlaygroundTailor(); return; }
  const doc = host.ownerDocument;
  host.dataset.built = '1';
  host.setAttribute('lang', 'en');
  host.setAttribute('dir', 'ltr');
  while (host.firstChild) host.removeChild(host.firstChild);
  const row = node(doc, 'div', 'curr-tailor-row');
  const cueHost = node(doc, 'span', 'curr-tailor-cue');
  row.appendChild(cueHost);
  row.appendChild(node(doc, 'span', 'curr-tailor-tag', 'Playground hints for this level'));
  const frame = node(doc, 'p', 'curr-tailor-frame');
  frame.setAttribute('data-curr-tailor', 'framing');
  const formula = node(doc, 'p', 'curr-formula');
  formula.setAttribute('data-curr-tailor', 'formula');
  formula.setAttribute('dir', 'ltr');
  const hint = node(doc, 'p', 'curr-tailor-hint');
  hint.setAttribute('data-curr-tailor', 'hint');
  const experiment = node(doc, 'p', 'curr-tailor-exp');
  experiment.setAttribute('data-curr-tailor', 'experiment');
  host.appendChild(row);
  host.appendChild(frame);
  host.appendChild(formula);
  host.appendChild(hint);
  host.appendChild(experiment);
  mountCurriculumCue(cueHost, { variant: 'compact' });
  renderPlaygroundTailor();
}

export function initPageTailoring() {
  if (typeof document === 'undefined') return;
  const home = document.getElementById('homeCurriculumCue');
  if (home) mountCurriculumCue(home, { variant: 'home' });
  buildPlaygroundTailor();
  updateCues();
}

let pageTailoringBound = false;
export function bindCurriculumUi() {
  if (typeof document === 'undefined') return;
  initCurriculumUi();
  initPageTailoring();
  if (!pageTailoringBound) {
    pageTailoringBound = true;
    onCurriculumChange(() => {
      syncCurriculumUi();
      renderPlaygroundTailor();
    });
  }
}
