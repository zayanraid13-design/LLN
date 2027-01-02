/* LLN state.js - shared state, PRESETS, els, palette helpers, numeric values, ApiSync, snapshots/restore. */
import { $, $$, clamp, esc, rgba, MAX_VARS, RENDER_CAP, TAU } from './util.js';
import { makeRng } from './rng.js';
import { t } from './i18n.js';
import { getPalette, getColorblindMode } from './settings.js';

/* ================= PALETTES ================= */
export const SERIES = {
  dark:  getPalette('dark', 'default').series,
  light: getPalette('light', 'default').series
};
export function themeColors(){
  const dark = state.theme === 'dark';
  const mode = getColorblindMode();
  const pal = getPalette(state.theme, mode);
  const def = mode === 'default';
  return {
    ink:     dark ? '#e8eaed' : '#1b1e22',
    muted:   dark ? '#b4bbc4' : '#4b535c',
    faint:   dark ? '#8b939d' : '#5f6873',
    grid:    dark ? 'rgba(232,234,237,.08)' : 'rgba(27,30,34,.08)',
    surface: dark ? '#171a1e' : '#ffffff',
    hub:     dark ? '#1d2126' : '#f7f8f9',
    ring:    dark ? '#3a414a' : '#d8dce0',
    band:    rgba(pal.band, def ? (dark ? .14 : .10) : (dark ? .20 : .16)),
    bandEdge:rgba(pal.bandEdge, def ? (dark ? .34 : .30) : (dark ? .55 : .45)),
    ciBand:  rgba(pal.ciBand, def ? (dark ? .22 : .18) : (dark ? .26 : .22)),
    ciEdge:  rgba(pal.ciEdge, def ? (dark ? .95 : .90) : .95),
    theo:    pal.theo,
    pointer: pal.pointer,
    good:    pal.good,
    warn:    pal.warn,
    series:  pal.series
  };
}
export const series = () => getPalette(state.theme).series;
export function colorFor(i){
  const st = state.stage, pal = getPalette(state.theme);
  if (st.kind === 'traffic') return pal.traffic[st.lamp[i]];
  if (st.kind === 'coin') return pal.coin[st.coin[i]];
  return pal.series[i % 8];
}
/* Mystery display-color helpers: mask every visible variable swatch while a Set Mystery blind test is active. Real colors stay in state.variables. */
export const MYSTERY_DARK_COLOR = '#14161a';
export const MYSTERY_LIGHT_COLOR = '#111317';
export function displayVarColor(v, index = 0){
  if (state.mysteryActive === true) return state.theme === 'dark' ? MYSTERY_DARK_COLOR : MYSTERY_LIGHT_COLOR;
  return colorFor(index);
}
export function displayVarBorder(){
  if (state.mysteryActive !== true) return '';
  return state.theme === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.30)';
}
/* Token-linked swatch classes replace per-element inline colours; see base.css .sw-* rules. */
export function displayVarSwatch(v, index = 0){
  if (state.mysteryActive === true) return 'sw-mystery';
  const st = state.stage;
  if (st.kind === 'traffic') return 'sw-tr-' + (st.lamp[index] || 0);
  if (st.kind === 'coin') return 'sw-coin-' + (st.coin[index] || 0);
  return 'sw-' + (((index % 8) + 8) % 8);
}

/* ================= PRESETS ================= */
export const LOADED_DIE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 20.5 6.8 12 11.1 3.5 6.8Z" fill="#252b3d" stroke="#475569" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 6.8 12 11.1V21L3.5 16.7Z" fill="#141720" stroke="#475569" stroke-width="1.4" stroke-linejoin="round"/><path d="M20.5 6.8 12 11.1V21l8.5-4.3Z" fill="#0b0e16" stroke="#475569" stroke-width="1.4" stroke-linejoin="round"/><circle cx="9.1" cy="6.7" r="0.95" fill="#38bdf8"/><circle cx="11.8" cy="5.1" r="0.8" fill="#38bdf8"/><circle cx="14.7" cy="6.3" r="1.1" fill="#38bdf8"/><circle cx="10.4" cy="8.2" r="0.85" fill="#38bdf8"/><circle cx="12.6" cy="7.1" r="0.75" fill="#38bdf8"/><circle cx="14.3" cy="8.4" r="1.0" fill="#38bdf8"/><circle cx="6.2" cy="11.3" r="1.3" fill="#ffffff"/><circle cx="9.3" cy="16.3" r="1.3" fill="#ffffff"/><circle cx="14.7" cy="16.3" r="1.2" fill="#ffffff"/><circle cx="16.25" cy="13.8" r="1.2" fill="#ffffff"/><circle cx="17.8" cy="11.3" r="1.2" fill="#ffffff"/></svg>';
export const BIASED_COIN_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5A9.5 9.5 0 0 0 12 21.5Z" fill="#262c3a"/><path d="M12 2.5A9.5 9.5 0 0 1 12 21.5Z" fill="#fcd34d"/><path d="M12 2.5A9.5 9.5 0 0 1 12 21.5" fill="none" stroke="#d97706" stroke-width="1.5"/><path d="M12 2.5A9.5 9.5 0 0 0 12 21.5" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/><path d="M12 6.4A5.6 5.6 0 0 0 12 17.6" fill="none" stroke="#38bdf8" stroke-opacity="0.75" stroke-width="1.2"/><path d="M12 6.4A5.6 5.6 0 0 1 12 17.6" fill="none" stroke="#d97706" stroke-opacity="0.8" stroke-width="1.2"/></svg>';
export const MYSTERY_COIN_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="mysteryCoinClip"><circle cx="12" cy="12" r="9.5"/></clipPath></defs><circle cx="12" cy="12" r="9.5" fill="#0b0a14"/><path clip-path="url(#mysteryCoinClip)" d="M0 8 8 0M0 14 14 0M0 20 20 0M4 24 24 4M10 24 24 10M16 24 24 16" stroke="#ffffff" stroke-width="1.6" fill="none"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="#ffffff" stroke-width="0.8"/><text x="12" y="17" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="15" font-weight="900" fill="#7c3aed" stroke="#c4b5fd" stroke-width="0.5">?</text></svg>';
export const PRESETS = {
  coin:    { name:'Fair coin',     icon:'🪙', desc:'2 equal outcomes',   vars:[['Heads',1],['Tails',1]] },
  biased:  { name:'Biased Coin',   icon:BIASED_COIN_ICO, desc:'80% Heads, 20% Tails', vars:[['Heads',80],['Tails',20]] },
  loaded:  { name:'Loaded die',    icon:LOADED_DIE_ICO,  desc:'Six is 5× likelier', vars:[['Face 1',1],['Face 2',1],['Face 3',1],['Face 4',1],['Face 5',1],['Face 6',5]] },
  die:     { name:'Fair die',      icon:'🎲', desc:'6 equal faces',      vars:[['Face 1',1],['Face 2',1],['Face 3',1],['Face 4',1],['Face 5',1],['Face 6',1]] },
  traffic: { name:'Traffic light', icon:'🚦', desc:'45 / 10 / 45',       vars:[['Red',45],['Amber',10],['Green',45]] },
  longshot:{ name:'Long shot',     icon:'🍀', desc:'1% rare event',      vars:[['Miss',99],['Hit',1]] }
};

/* ================= STATE ================= */
let _uid = 0;
export const uid = () => 'v' + (++_uid);
export const state = {
  theme: document.documentElement.dataset.theme || 'dark',
  sound: false,
  variables: [], counts: [], total: 0,
  varOffset: 0,
  history: [], nextSample: 1,
  seedInput: '', sessionSeed: '', effectiveSeed: '',
  rng: makeRng('boot'),
  selected: null,
  curStreak: { idx: -1, len: 0 }, bestStreak: { idx: -1, len: 0 }, recent: [],
  spinning: false, anim: null, skipAll: false, convAll: false, convMode: 'rate', convScale: 'log', convMean: false, convCi: false,
  streaming: false, streamLast: 0, streamPicker: null,
  lastWinner: null,
  stage: { kind: 'wheel' }, customWheel: false, activePreset: null,
  lampGlow: [0, 0, 0],
  wheelAngle: 0, pulse: 0, chartPulse: 0, wobble: 0,
  wheelDirty: true,
  hideCard: false, mystery: false, mysteryActive: false,
  particles: []
};
/* Mystery display-name helper: masks every visible variable name while a Set Mystery blind test is active. Real names stay in state.variables. */
export function displayVarName(v, index, multi = false){
  if (state.mysteryActive === true) return multi && Number.isFinite(index) ? '? ' + (index + 1) : '?';
  const raw = (v && typeof v === 'object') ? (v.name ?? '') : v;
  return raw == null ? '' : String(raw);
}
export const untilState = { busy: false, epoch: 0 }; /* Simulate-until precompute: re-entry guard + cancel token (bumped by reset/restore/structural changes) */
export const batchState = { data: null, busy: false, epoch: 0 };
export const syncState = { varsSyncTimer: 0, localDirty: false }; /* debounce handle owned by ApiSync; structural paths clearTimeout() it before an immediate sync */
export const stateHooks = {
  resetQuiz: () => {},
  updateHideCardUi: () => {},
  renderVariableList: () => {},
  renderMeta: () => {},
  renderData: () => {},
  showResult: () => {},
  updateStatusReady: () => {},
  updateSpinLabel: () => {},
  updateConvOverlapNote: () => {},
  renderBatch: () => {},
  clearBatch: () => {},
  setBatchBusy: () => {},
  syncPresets: () => {}
};

export const totalWeight = () => state.variables.reduce((s, v) => s + v.weight, 0);
export const idxOf = id => state.variables.findIndex(v => v.id === id);
export const selIdx = () => idxOf(state.selected);
export function varWindow(){
  /* Active 200-variable slice shared by every rendered view; the simulation itself always uses all variables. */
  const K = state.variables.length;
  const from = Math.min(state.varOffset, Math.floor(Math.max(0, K - 1) / RENDER_CAP) * RENDER_CAP);
  state.varOffset = from;
  return { K, from, to: Math.min(K, from + RENDER_CAP) };
}
export function computeSegments(){
  const tw = totalWeight();
  if (tw <= 0) return [];
  if (state.hideCard){
    /* blind test: equal visual slices for active variables only (zero-weight stay at 0 degrees) */
    const active = [];
    state.variables.forEach((v, i) => { if (v.weight > 0) active.push(i); });
    if (!active.length) return [];
    const step = TAU / active.length;
    return active.map((idx, j) => ({ start: j * step, end: (j + 1) * step, idx }));
  }
  const out = []; let acc = 0;
  state.variables.forEach((v, i) => {
    if (v.weight <= 0) return;
    const start = acc / tw * TAU;
    acc += v.weight;
    out.push({ start, end: acc / tw * TAU, idx: i });
  });
  return out;
}

/* ================= NUMERIC VALUES (Sample Mean mode) ================= */
export const VALUE_LIMIT = 1e6;
export const CONV_MODE_TITLE = t('pg.convModeTitle');
export const GAP_PILL_TITLE = t('pg.gapPillTip');
/* Default numeric value of a variable: Heads 1 / Tails 0, Face 1..6 (or a die glyph) 1..6, a numeric name its own number, otherwise its 1-based position. */
export function inferValue(name, i){
  const s = String(name == null ? '' : name).trim(), l = s.toLowerCase();
  if (l === 'heads') return 1;
  if (l === 'tails') return 0;
  const f = /^(?:face|die)\s*([1-6])$/.exec(l);
  if (f) return +f[1];
  if (s.length === 1){ const g = '⚀⚁⚂⚃⚄⚅'.indexOf(s); if (g >= 0) return g + 1; }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)){ const x = +s; if (Number.isFinite(x)) return clamp(x, -VALUE_LIMIT, VALUE_LIMIT); }
  return (Number.isFinite(i) ? i : 0) + 1;
}
/* Always finite: a missing/non-finite stored value falls back to the name-inferred default (never NaN, never undefined) */
export const varValue = i => {
  const v = state.variables[i];
  if (!v) return (Number.isFinite(i) ? i : 0) + 1;
  return Number.isFinite(v.value) ? v.value : inferValue(v.name, i);
};
/* Sample mean sum(count_i * value_i) / total */
export function meanOf(counts, total){
  if (!(total > 0)) return 0;
  let s = 0;
  for (let i = 0; i < counts.length; i++) if (counts[i]) s += counts[i] * varValue(i);
  const m = s / total;
  return Number.isFinite(m) ? m : 0;
}
export const currentMean = () => meanOf(state.counts, state.total);
/* Theoretical E[X] = sum(p_i * value_i) and sigma = sqrt(sum(p_i * (value_i - E[X])^2)) over every variable, p_i = weight_i / total weight */
export function meanStats(){
  const tw = totalWeight(), K = state.variables.length;
  if (!K || !Number.isFinite(tw) || !(tw > 0)) return { mean: 0, sd: 0, ok: false };
  let m = 0;
  for (let i = 0; i < K; i++) m += state.variables[i].weight / tw * varValue(i);
  let s2 = 0;
  for (let i = 0; i < K; i++){ const d = varValue(i) - m; s2 += state.variables[i].weight / tw * d * d; }
  if (!Number.isFinite(m) || !Number.isFinite(s2)) return { mean: 0, sd: 0, ok: false }; /* never leak NaN into the chart */
  return { mean: m, sd: Math.sqrt(Math.max(0, s2)), ok: true };
}
/* After a value edit: same counts, new numbers, so rebuild each history mean from its stored fractions (new point objects: older snapshots keep theirs). */
export function recomputeHistoryMeans(){
  state.history = state.history.map(pt => {
    let s = 0;
    for (let i = 0; i < pt.f.length; i++) if (pt.f[i]) s += pt.f[i] * varValue(i);
    return { ...pt, mean: Number.isFinite(s) ? s : 0 };
  });
}
export function theoShort(i){
  const tw = totalWeight();
  const x = tw > 0 ? state.variables[i].weight / tw * 100 : 0;
  return (x >= 10 ? x.toFixed(0) : x.toFixed(1)) + '%';
}

/* ================= STAGE DETECTION ================= */
export function detectStage(){
  if (state.customWheel) return { kind: 'wheel' };
  const vs = state.variables;
  const nm = vs.map(v => String(v.name).trim().toLowerCase());
  if (vs.length === 2 && nm.includes('heads') && nm.includes('tails'))
    return { kind: 'coin', coin: nm.map(n => n === 'heads' ? 0 : 1) };
  if (vs.length === 3 && nm.includes('red') && nm.includes('amber') && nm.includes('green')){
    const slot = { red: 0, amber: 1, green: 2 };
    return { kind: 'traffic', lamp: nm.map(n => slot[n]) };
  }
  if (vs.length === 6){
    const faces = [], seen = new Set();
    let ok = true;
    for (let i = 0; i < 6; i++){
      const m = /^(?:face\s*|die\s*)?([1-6])$/.exec(nm[i]);
      let f = m ? +m[1] : null;
      if (f == null){ const d = '⚀⚁⚂⚃⚄⚅'.indexOf(String(vs[i].name).trim()); if (d >= 0) f = d + 1; }
      if (f == null || seen.has(f)){ ok = false; break; }
      seen.add(f); faces.push(f);
    }
    if (ok) return { kind: 'dice', face: faces };
  }
  return { kind: 'wheel' };
}
export const STAGE_META = {
  wheel:   { title: 'Wheel',         ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><use href="#ico-wheel"/></svg>' },
  coin:    { title: 'Coin',          ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#ico-coin"/></svg>' },
  traffic: { title: 'Traffic light', ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#ico-traffic"/></svg>' },
  dice:    { title: 'Dice',          ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><use href="#ico-die"/></svg>' }
};
const ACTION_KINDS = ['coin', 'dice', 'traffic'];
const ACTION_FIELDS = ['Verb', 'verb', 'prog', 'badge', 'noun', 'nouns', 'Nouns', 'short'];
/* Action wording follows the active language; canonical stage kinds stay coin/dice/traffic (wheel behaves as traffic). */
export const actionMeta = () => {
  const kind = state.mystery ? 'traffic' : (ACTION_KINDS.includes(state.stage.kind) ? state.stage.kind : 'traffic');
  const out = {};
  for (const field of ACTION_FIELDS) out[field] = t('act.' + kind + '.' + field);
  return out;
};

/* ================= ELEMENTS ================= */
export const els = {
  shareBtn: $('#shareBtn'),
  presetGrid: $('#presetGrid'),
  mysteryBtn: $('#mysteryBtn'), hideCardBtn: $('#hideCardBtn'), presetsMysteryBanner: $('#presetsMysteryBanner'),
  quizBox: $('#quizBox'), quizToggle: $('#quizToggle'), quizBody: $('#quizBody'),
  quizBiasBlock: $('#quizBiasBlock'), quizBiasYes: $('#quizBiasYes'), quizBiasNo: $('#quizBiasNo'), quizBiasFeedback: $('#quizBiasFeedback'),
  quizDisclaimer: $('#quizDisclaimer'),
  quizPresetBlock: $('#quizPresetBlock'), quizPresetForm: $('#quizPresetForm'), quizPresetInput: $('#quizPresetInput'), quizPresetSubmit: $('#quizPresetSubmit'), quizPresetFeedback: $('#quizPresetFeedback'),
  cpForm: $('#customPresetForm'), cpName: $('#cpName'), cpRows: $('#cpRows'), cpAdd: $('#cpAdd'), cpSave: $('#cpSave'), cpCancel: $('#cpCancel'),
  varCount: $('#varCount'), varList: $('#varList'), varEmpty: $('#varEmpty'),
  variablesCard: $('#variablesCard'), varToggle: $('#varToggle'),
  addBtn: $('#addBtn'), clearBtn: $('#clearBtn'), equalizeBtn: $('#equalizeBtn'), normalizeBtn: $('#normalizeBtn'), genK: $('#genK'), genBtn: $('#genBtn'),
  spinBtn: $('#spinBtn'), spinLabel: $('#spinLabel'), spinHint: $('#spinHint'),
  streamBtn: $('#streamBtn'), streamLabel: $('#streamLabel'),
  skipBtn: $('#skipBtn'), skipAllBtn: $('#skipAllBtn'), stagePngBtn: $('#stagePngBtn'),
  spinCardTitle: $('#spinCardTitle'), quickLabel: $('#quickLabel'), keysHint: $('#keysHint'), quickRow: $('#quickRow'), customNote: $('#customNote'),
  liveBadgeText: $('#liveBadgeText'), statTotalLabel: $('#statTotalLabel'), batchSpinsLabel: $('#batchSpinsLabel'),
  seedInput: $('#seedInput'), diceBtn: $('#diceBtn'), customN: $('#customN'), customFocus: $('#customFocus'),
  untilLabel: $('#untilLabel'), untilMode: $('#untilMode'), untilHits: $('#untilHits'), untilTarget: $('#untilTarget'), untilBtn: $('#untilBtn'), untilBtnLabel: $('#untilBtnLabel'),
  resetBtn: $('#resetBtn'), exportCsv: $('#exportCsv'), exportJson: $('#exportJson'),
  stageIco: $('#stageIco'), stageTitle: $('#stageTitle'),
  wheelStage: $('#wheelStage'), wheelCanvas: $('#wheelCanvas'),
  wheelStatus: $('#wheelStatus'), spinProgress: $('#spinProgress'), liveBadge: $('#liveBadge'), legend: $('#legend'),
  wheelCard: $('#wheelCard'), legendHead: $('#legendHead'), legendToggle: $('#legendToggle'), legendCount: $('#legendCount'),
  statVars: $('#statVars'), statTotal: $('#statTotal'), resultsBody: $('#resultsBody'),
  insightsStatus: $('#insightsStatus'), insBand: $('#insBand'), insMaxGap: $('#insMaxGap'), insMaxGapSub: $('#insMaxGapSub'),
  insCurStreak: $('#insCurStreak'), insBestStreak: $('#insBestStreak'), insRecent: $('#insRecent'),
  gapPill: $('#gapPill'), chartVar: $('#chartVar'), convTitle: $('#convTitle'), convDot: $('#convDot'), convModeBtn: $('#convModeBtn'), convMeanBtn: $('#convMeanBtn'), convScaleBtn: $('#convScaleBtn'), convAllBtn: $('#convAllBtn'), convCiBtn: $('#convCiBtn'), convPngBtn: $('#convPngBtn'),
  convStage: $('#convStage'), convCanvas: $('#convCanvas'), convOverlapNote: $('#convOverlapNote'), convMeanNote: $('#convMeanNote'), distList: $('#distList'),
  batchTrials: $('#batchTrials'), batchSpins: $('#batchSpins'), batchRun: $('#batchRun'),
  batchToggle: $('#batchToggle'), batchClear: $('#batchClear'), batchPngBtn: $('#batchPngBtn'), batchCsvBtn: $('#batchCsvBtn'), batchJsonBtn: $('#batchJsonBtn'), batchBody: $('#batchBody'), batchLegend: $('#batchLegend'),
  batchCanvas: $('#batchCanvas'), batchFallback: $('#batchFallback'),
  toasts: $('#toasts')
};
export const quickBtns = $$('[data-quick]');
export const wheelCtx = els.wheelCanvas.getContext('2d');
export const convCtx = els.convCanvas.getContext('2d');
export const wheelSize = { w: 0, h: 0, dpr: 1 };
export const convSize = { w: 0, h: 0, dpr: 1 };
export const convHover = { active: false, idx: -1, varIdx: -1 };

/* ================= TOASTS ================= */
const TICONS = {
  success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#ico-success"/></svg>',
  info:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><use href="#ico-info"/></svg>',
  warn:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#ico-warn"/></svg>',
  danger:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><use href="#ico-danger"/></svg>'
};
export function toast(msg, opts = {}){
  const { type = 'info', duration = 2800, action = null } = opts;
  const box = els.toasts;
  const maxToasts = (typeof window !== 'undefined' && window.innerWidth <= 560) ? 1 : 2;
  while (box.children.length >= maxToasts) box.firstChild.remove();
  const node = document.createElement('div');
  node.className = 'toast ' + type;
  node.innerHTML = '<span class="t-icon">' + (TICONS[type] || TICONS.info) + '</span><span class="t-msg">' + esc(msg) + '</span>';
  let timer = null;
  function dismiss(){
    if (timer) clearTimeout(timer);
    if (!node.parentNode) return;
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 220);
  }
  if (action){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 't-action'; b.textContent = action.label;
    b.addEventListener('click', () => { dismiss(); action.fn(); });
    node.appendChild(b);
  }
  const x = document.createElement('button');
  x.type = 'button'; x.className = 't-close'; x.setAttribute('aria-label', t('common.dismissNotification')); x.setAttribute('title', t('common.dismissTitle')); x.innerHTML = '×';
  x.addEventListener('click', dismiss);
  const hint = document.createElement('span');
  hint.className = 't-keyhint'; hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<kbd>Esc</kbd>/<kbd>⌫</kbd>';
  node.appendChild(hint);
  node.appendChild(x);
  box.appendChild(node);
  node._dismiss = dismiss; /* lets the Backspace/Escape shortcut dismiss this toast exactly like its × button */
  timer = setTimeout(dismiss, duration);
}

/* ================= CORE MUTATIONS ================= */
export function initRng(){ state.rng = makeRng(state.effectiveSeed); }
export function pushHistory(){
  state.history.push({ n: state.total, f: state.counts.map(c => state.total > 0 ? c / state.total : 0), mean: meanOf(state.counts, state.total) });
}
export function resetCountsCore(){
  syncState.localDirty = true;
  untilState.epoch++; /* any Simulate-until precompute in flight is now stale */
  ApiSync.cancelSpin(); /* ...and so is an uncommitted server spin plan */
  state.counts = state.variables.map(() => 0);
  state.total = 0; state.history = []; state.nextSample = 1;
  state.curStreak = { idx: -1, len: 0 }; state.bestStreak = { idx: -1, len: 0 }; state.recent = [];
  state.lastWinner = null; state.pulse = 0; state.chartPulse = 0;
  state.particles.length = 0;
  convHover.active = false; convHover.idx = -1; convHover.varIdx = -1;
  els.convCanvas.style.cursor = '';
  initRng();
}
export function ensureSelected(){
  if (!state.variables.some(v => v.id === state.selected))
    state.selected = state.variables.length ? state.variables[0].id : null;
}

/* ================= OPTIONAL BACKEND SYNC (FastAPI) ================= */
/* Mirrors variables/resets to web_app.py when served over HTTP. No-op on file://; 404/405, validation errors and offline failures are ignored so spins and animations never stall. */
export const ApiSync = (() => {
let backendAvailable = !!window.__LLN_BACKEND__ && location.protocol !== 'file:' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '[::1]'); /* only the FastAPI server marks its HTML with window.__LLN_BACKEND__; static hosts (including a static local server and Cloudflare Pages) never fire /api/* requests. Still flipped off once /api/* proves absent (404/405, non-JSON, offline) */
let syncChain = Promise.resolve();
let sessionId = null; /* per-tab server session: kept in sessionStorage and sent as X-Session-Id on every /api/* call, so separate tabs never share server state */
function sessionHeaders(){
  if (!sessionId){
    try { sessionId = sessionStorage.getItem('lln-session-id'); } catch(e){}
    if (!sessionId || !/^[A-Za-z0-9_-]{1,64}$/.test(sessionId)){
      const raw = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
      sessionId = raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
      try { sessionStorage.setItem('lln-session-id', sessionId); } catch(e){}
    }
  }
  return { 'X-Session-Id': sessionId };
}
/* Ordered request through the shared chain. Resolves to the parsed JSON body, or null on any failure (never rejects). */
function request(method, path, body){
  if (!backendAvailable || typeof fetch !== 'function') return Promise.resolve(null);
  const init = { method, headers: sessionHeaders() };
  if (method === 'POST' || method === 'PUT'){ init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body === undefined ? {} : body); }
  else init.cache = 'no-store';
  const run = syncChain.then(() =>
    fetch(path, init)
      .then(r => {
        if (r.status === 404 || r.status === 405){ backendAvailable = false; return null; }
        return r.ok ? r.json().catch(() => null) : null;
      })
      .catch(() => null)
  ).catch(() => null);
  syncChain = run; /* chained so requests reach the server in order */
  return run;
}
const post = (path, body) => request('POST', path, body);
function syncBackend(path, body, method = 'POST'){ syncState.localDirty = true; request(method, path, body); } /* fire-and-forget; never awaited by callers */
function syncVariablesPayload(){
  const used = new Set();
  const variables = state.variables.map((v, i) => {
    const base = String(v.name || '').trim() || ('Var ' + (i + 1));
    let name = base, suffix = 2;
    while (used.has(name)) name = base + ' ' + suffix++;
    used.add(name);
    return { name, weight: v.weight, value: v.value };
  });
  return {
    variables,
    preset: state.activePreset ? state.activePreset.name : null
  };
}
function scheduleVariablesSync(){
  syncState.localDirty = true;
  if (!backendAvailable) return;
  clearTimeout(syncState.varsSyncTimer);
  syncState.varsSyncTimer = setTimeout(() => { syncState.varsSyncTimer = 0; syncBackend('/api/variables', syncVariablesPayload()); }, 400);
}
function hydrateFromServer(){
  if (syncState.localDirty || state.spinning || state.total > 0 || !backendAvailable || typeof fetch !== 'function') return;
  fetch('/api/state', { cache: 'no-store', headers: sessionHeaders() })
    .then(r => {
      const json = !!(r.headers.get('content-type') || '').includes('application/json');
      if (r.status === 404 || r.status === 405 || (r.ok && !json)){ backendAvailable = false; return null; } /* static host / wrong server */
      if (!r.ok) return null; /* transient server error: leave sync on, just skip hydration */
      return r.json().catch(() => { backendAvailable = false; return null; });
    })
    .catch(() => { backendAvailable = false; return null; }) /* network failure */
    .then(server => {
      if (!server || typeof server !== 'object') return; /* 404/405/offline/non-JSON: standalone page, nothing to sync */
      if (syncState.localDirty || state.spinning || state.total > 0) return; /* the user already started: don't clobber local state */
      const rows = server.variables;
      const usable = server.revision > 0 && Array.isArray(rows) && rows.length > 0 && rows.length <= MAX_VARS &&
        rows.every(r => r && typeof r.name === 'string' && Number.isFinite(+r.weight) && +r.weight >= 0);
      if (!usable){
        syncBackend('/api/variables', syncVariablesPayload()); /* server is empty/fresh: publish the initial set */
        return;
      }
      state.variables = rows.map((r, i) => ({ id: uid(), name: r.name, weight: +r.weight, value: (r.value != null && r.value !== '' && Number.isFinite(+r.value)) ? clamp(+r.value, -VALUE_LIMIT, VALUE_LIMIT) : inferValue(r.name, i) }));
      state.counts = rows.map(r => { const c = Math.floor(+r.count); return Number.isFinite(c) && c > 0 ? c : 0; });
      state.total = state.counts.reduce((a, b) => a + b, 0);
      state.history = []; state.nextSample = 1; state.varOffset = 0;
      const conv = server.convergence;
      if (conv && Array.isArray(conv.x) && conv.x.length > 0){
        if ((conv.mode === 'standard' || conv.mode === 'muted') && Array.isArray(conv.series) && conv.series.length === state.variables.length){
          for (let j = 0; j < conv.x.length; j++){
            if (!(conv.x[j] > 0)) continue;
            const raw = conv.series.map(s => s?.y?.[j]);
            if (!raw.every(v => v != null && Number.isFinite(Number(v)))) continue;
            const fNums = raw.map(v => clamp(Number(v) / 100, 0, 1));
            let mean = 0;
            for (let i = 0; i < fNums.length; i++) mean += fNums[i] * varValue(i);
            state.history.push({ n: conv.x[j], f: fNums, mean });
          }
        } else if (conv.mode === 'band' && Array.isArray(conv.y) && Number.isInteger(conv.selected_index) && conv.selected_index >= 0 && conv.selected_index < state.variables.length){
          const si = conv.selected_index;
          for (let j = 0; j < conv.x.length; j++){
            if (!(conv.x[j] > 0) || conv.y[j] == null || !Number.isFinite(Number(conv.y[j]))) continue;
            const fNums = state.variables.map(() => 0);
            fNums[si] = clamp(Number(conv.y[j]) / 100, 0, 1);
            let mean = 0;
            for (let i = 0; i < fNums.length; i++) mean += fNums[i] * varValue(i);
            state.history.push({ n: conv.x[j], f: fNums, mean });
          }
        }
      }
      if (state.total > 0){
        if (state.history.length === 0 || state.history[state.history.length - 1].n < state.total) pushHistory();
        else if (state.history[state.history.length - 1].n === state.total){
          state.history[state.history.length - 1] = { n: state.total, f: state.counts.map(c => state.total > 0 ? c / state.total : 0), mean: meanOf(state.counts, state.total) };
        }
        state.nextSample = state.total < 20 ? state.total + 1 : Math.ceil(state.total * 1.22);
      }
      const ap = server.active_preset;
      const keys = Object.keys(PRESETS);
      const pk = (typeof ap === 'string' && ap) ? (keys.includes(ap) ? ap : keys.find(k => PRESETS[k].name === ap)) : undefined;
      state.activePreset = pk ? { key: pk, name: PRESETS[pk].name }
        : (typeof ap === 'string' && ap ? { key: 'custom', name: ap } : null);
      state.customWheel = !!state.activePreset && state.activePreset.key === 'custom';
      const selIdxServer = typeof server.selected === 'string' ? rows.findIndex(r => r.name === server.selected) : -1;
      state.selected = selIdxServer >= 0 ? state.variables[selIdxServer].id : null;
      ensureSelected();
      stateHooks.renderVariableList();
      stateHooks.renderMeta();
      stateHooks.renderData();
      stateHooks.updateStatusReady();
    });
}
function sameVariables(rows){
  const vs = state.variables;
  return Array.isArray(rows) && rows.length === vs.length &&
    rows.every((r, i) => r && r.name === String(vs[i].name || 'Var').trim() && +r.weight === vs[i].weight);
}
/* Server plan/commit spins, two phases. Phase 1, planSpin(): /api/spin draws or replays the whole spin WITHOUT touching the server's stats.
   - Server-drawn spin: plan.added_counts (shuffled) plus plan.winner_index (always last) become the outcome order for the local animation.
   - Seeded (client-precomputed) spin: the full ordered outcomes array is sent as `outcomes`, so the server replays the same sequence and records every history checkpoint on commit, not only the final point.
   Phase 2, commitSpin(token): /api/spin/commit, called only once the animation has finished (or been skipped). cancelSpin() drops an uncommitted plan if the spin is aborted first.
   planSpin resolves to { outcomes, token }, or null on any mismatch/failure/cancellation so the caller falls back to the local rng.js spin. alive() turns false once a reset/restore/edit has cancelled this spin. */
let pendingToken = null; /* token of a planned but not yet committed/cancelled server spin */
async function planSpin(n, alive, seed = null, precomputed = null){
  if (!backendAvailable) return null;
  if (syncState.varsSyncTimer){ clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0; syncBackend('/api/variables', syncVariablesPayload()); } /* flush a pending debounced edit first */
  const before = await request('GET', '/api/state');
  if (!before || !alive()) return null;
  if (!sameVariables(before.variables)){ syncBackend('/api/variables', syncVariablesPayload()); return null; } /* server out of step (fresh or expired session): resync, spin locally this time */
  const plan = await post('/api/spin', precomputed
    ? { n, outcomes: precomputed.outcomes }
    : { n, seed });
  if (!plan || typeof plan.token !== 'string') return null;
  if (!alive()){ syncBackend('/api/spin/cancel', {}); return null; }
  if (precomputed){ pendingToken = plan.token; return { outcomes: precomputed.outcomes, token: plan.token }; }
  const counts = plan.added_counts, w = plan.winner_index;
  const valid = Array.isArray(counts) && counts.length === before.variables.length &&
    counts.every(c => Number.isInteger(c) && c >= 0) && counts.reduce((a, b) => a + b, 0) + 1 === n &&
    Number.isInteger(w) && w >= 0 && w < counts.length;
  if (!valid || !alive()){ syncBackend('/api/spin/cancel', {}); return null; } /* malformed plan, or aborted while /api/spin was in flight: drop it on the server */
  const out = [];
  counts.forEach((c, i) => { for (let j = 0; j < c; j++) out.push(i); });
  for (let i = out.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
  out.push(w);
  pendingToken = plan.token;
  return { outcomes: out, token: plan.token };
}
function commitSpin(token){
  if (!token) return Promise.resolve(null);
  if (pendingToken === token) pendingToken = null;
  return post('/api/spin/commit', { token });
}
function cancelSpin(){
  if (!pendingToken) return; /* nothing planned: reset/restore/structural paths call this unconditionally */
  pendingToken = null;
  syncBackend('/api/spin/cancel', {});
}
function cancelSpinOnUnload(){
  /* keepalive fetch rather than sendBeacon: the session lives in the X-Session-Id header, which sendBeacon cannot set */
  if (!pendingToken || !backendAvailable || typeof fetch !== 'function') return;
  pendingToken = null;
  try {
    fetch('/api/spin/cancel', { method: 'POST', headers: { ...sessionHeaders(), 'Content-Type': 'application/json' }, body: '{}', keepalive: true }).catch(() => {});
  } catch(e){}
}
return { available: () => backendAvailable, sync: syncBackend, payload: syncVariablesPayload, schedule: scheduleVariablesSync, hydrate: hydrateFromServer, headers: sessionHeaders, planSpin, commitSpin, cancelSpin, cancelOnUnload: cancelSpinOnUnload };
})();
export const { sync: syncBackend, payload: syncVariablesPayload, schedule: scheduleVariablesSync, hydrate: hydrateFromServer } = ApiSync;

/* ================= SNAPSHOTS & UNDO ================= */
export function cloneBatch(d){
  /* batchState.data is plain server JSON, so a deep clone keeps later mutations/clears from touching a stored snapshot */
  if (!d) return null;
  try { return structuredClone(d); } catch(e){ return JSON.parse(JSON.stringify(d)); }
}
export function snapshot(){
  return {
    variables: state.variables.map(v => ({ ...v })),
    counts: [...state.counts], total: state.total,
    history: state.history.slice(), nextSample: state.nextSample,
    curStreak: { ...state.curStreak }, bestStreak: { ...state.bestStreak }, recent: state.recent.slice(),
    lastWinner: state.lastWinner ? { ...state.lastWinner } : null,
    selected: state.selected,
    seedInput: state.seedInput, effectiveSeed: state.effectiveSeed, sessionSeed: state.sessionSeed,
    rngA: state.rng.a,
    customWheel: state.customWheel,
    hideCard: state.hideCard, mystery: state.mystery, mysteryActive: state.mysteryActive,
    activePreset: state.activePreset ? { ...state.activePreset } : null,
    batchData: cloneBatch(batchState.data)
  };
}
export function restore(s){
  if (state.spinning){ toast(t('pg.toast.finishFirst', { noun: actionMeta().noun }), { type: 'warn' }); return; }
  untilState.epoch++;
  ApiSync.cancelSpin();
  const varsChanged = state.variables.length !== s.variables.length ||
    state.variables.some((v, i) => v.name !== s.variables[i].name || v.weight !== s.variables[i].weight);
  state.variables = s.variables.map(v => ({ ...v }));
  if (varsChanged) batchState.epoch++; /* variables differ from now: discard any batch still in flight, it would be stale */
  state.counts = [...s.counts]; state.total = s.total;
  state.history = s.history.slice(); state.nextSample = s.nextSample;
  state.curStreak = s.curStreak ? { ...s.curStreak } : { idx: -1, len: 0 };
  state.bestStreak = s.bestStreak ? { ...s.bestStreak } : { idx: -1, len: 0 };
  state.recent = Array.isArray(s.recent) ? s.recent.slice() : [];
  state.lastWinner = s.lastWinner ? { ...s.lastWinner } : null;
  state.selected = s.selected;
  state.seedInput = s.seedInput; state.effectiveSeed = s.effectiveSeed; state.sessionSeed = s.sessionSeed;
  state.rng = makeRng(state.effectiveSeed); state.rng.a = s.rngA;
  state.customWheel = !!s.customWheel;
  state.activePreset = s.activePreset ? { ...s.activePreset } : null;
  state.hideCard = !!s.hideCard;
  state.mystery = state.hideCard && !!s.mystery;
  state.mysteryActive = state.mystery && !!s.mysteryActive;
  stateHooks.resetQuiz();
  stateHooks.updateHideCardUi();
  stateHooks.syncPresets();
  els.seedInput.value = s.seedInput;
  state.pulse = 0; state.chartPulse = 0; state.particles.length = 0;
  ensureSelected(); stateHooks.renderVariableList(); stateHooks.renderMeta(); stateHooks.renderData();
  clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0;
  syncBackend('/api/variables', syncVariablesPayload());
  if (s.batchData){
    /* the snapshot had batch results: bring them (and the card chrome) back */
    batchState.data = cloneBatch(s.batchData);
    els.batchBody.hidden = false;
    els.batchToggle.hidden = false;
    els.batchToggle.textContent = t('settings.hide');
    els.batchToggle.setAttribute('aria-expanded', 'true');
    stateHooks.setBatchBusy(batchState.busy); /* refreshes #batchClear.disabled via updateBatchClear() */
    stateHooks.renderBatch(batchState.data);
  } else {
    stateHooks.clearBatch(false); /* the snapshot had no batch: keep it cleared */
  }
  state.lastWinner ? stateHooks.showResult() : stateHooks.updateStatusReady();
  toast(t('pg.toast.restored'), { type: 'success' });
}
export function undoToast(label, snap){
  toast(label, { type: 'info', duration: 6000, action: { label: t('common.undoZ'), fn: () => restore(snap) } });
}
