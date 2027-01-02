/* LLN app.js - ES module entrypoint: render, spin/stream/until engine, main loop, event wiring, boot(). */
import {
  TAU, DICE_TILT, $, $$, clamp, nf, reduced, store, esc,
  MAX_VARS, MAX_CUSTOM, RENDER_CAP, rgba, mix, isDyscalculia, fmtNum, isoText
} from './util.js';
import { makeRng } from './rng.js';
import { decorateMathDom } from './dyscalculia-dom.js';
import { bandBounds } from './stats.js';
import {
  themeColors, series, colorFor,
  LOADED_DIE_ICO, BIASED_COIN_ICO, MYSTERY_COIN_ICO, PRESETS,
  uid, state, untilState, batchState, syncState, stateHooks,
  totalWeight, idxOf, selIdx, varWindow, computeSegments,
  VALUE_LIMIT, CONV_MODE_TITLE, GAP_PILL_TITLE,
  inferValue, meanOf, currentMean, meanStats, recomputeHistoryMeans, theoShort,
  detectStage, STAGE_META, actionMeta,
  els, quickBtns, wheelSize, convSize, convHover, toast,
  initRng, pushHistory, resetCountsCore, ensureSelected, displayVarName,
  ApiSync, syncBackend, syncVariablesPayload, scheduleVariablesSync, hydrateFromServer,
  snapshot, undoToast
} from './state.js';
import { drawStage, spawnParticles, updateParticles } from './stage.js';
import {
  convYRange, convX, drawConvergence, convPadR
} from './charts.js';
import { clearBatch, renderBatch, runBatch, setBatchBusy, resizeBatchChart } from './batch.js';
import { AudioFX, chime } from './audio.js';
import { exportCSV, exportJSON, exportBatchCSV, exportBatchJSON, exportCanvasPng } from './export.js';
import { Modals } from './modals.js';
import { Settings } from './settings.js';
window.__llnBootedCount = (window.__llnBootedCount || 0) + 1;
import { buildPresets, cpSetOpen, cpRead, cpRender, cpReset, cpDoSave, loadCustom, loadCustomPresets, saveCustomPresets, setMystery } from './presets.js';
import { updateActionCopy, updateUntilCopy, updateStage, createVarPager, updateVarPager, renderVariableList, applyHideLocks, updateHideCardUi, updatePctLabels, renderMeta, renderData, updateStatusReady, showResult, setBusy, invalidateRenderCaches } from './render.js';
import { buildPicker, applyOutcomes, startSpin, startSpinLocal, startSpinServer, startOutcomes, runSpinUntil, startStream, stopStream, finishSpin, skipCurrentSpin, loop } from './spin.js';
import { syncQuizUi, resetQuiz, initQuiz } from './quiz.js';
import { t, applyTranslations } from './i18n.js';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const outcomeName = (raw, idx, multi) => state.mysteryActive ? displayVarName(raw, idx, multi) : (OUTCOME_KEYS[String(raw || '').toLowerCase()] ? t(OUTCOME_KEYS[String(raw || '').toLowerCase()]) : raw);






/* ================= CORE MUTATIONS ================= */
function applyStructural(label, fn, opts = {}){
  if (state.spinning) return;
  syncState.localDirty = true;
  const snap = snapshot();
  fn();
  clearBatch(false); /* variables changed: any batch results are stale */
  state.customWheel = !!opts.customWheel;
  state.activePreset = opts.preset ? { key: opts.preset.key, name: opts.preset.name } : null;
  buildPresets();
  ensureSelected();
  resetCountsCore();
  renderVariableList(); renderMeta(); renderData();
  updateStatusReady();
  clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0;
  if (opts.api) syncBackend(opts.api[0], opts.api[1]); /* dedicated endpoint: /api/preset, /api/generate, /api/variables/clear */
  else syncBackend('/api/variables', syncVariablesPayload());
  undoToast(label, snap);
}
let lastEditToast = 0;
function countsChangedByEdit(){
  if (state.total > 0){
    resetCountsCore();
    const now = performance.now();
    if (now - lastEditToast > 1500){
      lastEditToast = now;
      toast(t('pg.toast.countsReset'), { type: 'info' });
    }
    updateStatusReady();
  }
}
function selectVariable(id){
  state.selected = id;
  const sv = state.variables[idxOf(id)];
  if (sv && ApiSync.available()) syncBackend('/api/selected', { name: String(sv.name || 'Var').trim() });
  if (els.chartVar.value !== id) els.chartVar.value = id;
  renderData();
  if (batchState.data) renderBatch(batchState.data);
}

/* ================= RENDER: VARIABLE LIST ================= */
/* Unified pager registry: every pager bar is { wrap, prev, range, next }; state.varOffset / varWindow() stay the single source of truth. */
const varPagers = [];



/* Blind-test mode: keep every weight-changing control disabled while the card is hidden */




/* ================= RENDER: META & DATA ================= */
let resultsCache = null;
let resultsRows = [];
let lastRecentKey = '';



/* Disclaimer shown only for Gap (pp) + Overlay all (never in Sample Mean mode, where overlay is unavailable) */
function updateConvOverlapNote(){
  stateHooks.updateConvOverlapNote = updateConvOverlapNote;
  els.convOverlapNote.hidden = !(state.convMode === 'gap' && state.convAll && !state.convMean && state.variables.length >= 2);
}


/* ================= STATUS BANNER ================= */



/* ================= BUSY LOCK ================= */


/* ================= SPIN ENGINE ================= */










/* ================= MAIN LOOP (single rAF) ================= */
let lastT = performance.now(), lastData = 0;


/* ================= THEME & SFX ================= */
/* Theme, SFX and ambience controls live in the Settings modal. settings.js owns dataset.theme, localStorage and the modal buttons;
   app.js only re-renders the canvases/charts when the theme changes (registered below as the onThemeChange hook). */
function setTheme(t){
  state.theme = t;
  renderVariableList(); renderMeta(); renderData();
  if (batchState.data) renderBatch(batchState.data);
  if (state.spinning) setBusy(true);
}


const CP_KEY = 'lln-custom-presets';














/* ================= RESIZE ================= */
function fit(canvas, stage, storeObj){
  const r = stage.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0){ storeObj.w = 0; storeObj.h = 0; return; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  storeObj.w = w; storeObj.h = h; storeObj.dpr = dpr;
}
function resizeAll(){
  fit(els.wheelCanvas, els.wheelStage, wheelSize);
  fit(els.convCanvas, els.convStage, convSize);
  drawConvergence();
}

/* ================= EVENT WIRING ================= */
const guideLink = $('#guideLink');
if (guideLink) guideLink.setAttribute('href', './lln.html');

els.presetGrid.addEventListener('click', e => {
  if (e.target.closest('#customPresetOpen')){
    if (state.hideCard) return;
    if (els.cpForm.hidden){ cpReset(); cpSetOpen(true); els.cpName.focus(); } else cpSetOpen(false);
    return;
  }
  const del = e.target.closest('.preset-del');
  if (del){
    const list = loadCustomPresets(), gone = list.splice(+del.dataset.customDel, 1)[0];
    saveCustomPresets(list);
    buildPresets();
    if (gone) toast(t('pg.toast.deleted', { name: gone.name }), { type: 'info' });
    return;
  }
  const chip = e.target.closest('.preset');
  if (!chip || chip.disabled) return;
  cpSetOpen(false);
  if (chip.dataset.customPreset != null){
    const cp = loadCustomPresets()[+chip.dataset.customPreset];
    if (cp) loadCustom(cp);
    return;
  }
  const p = PRESETS[chip.dataset.preset];
  if (!p) return;
  /* Already loaded and untouched (same names + weights, standard stage, 0 spins): don't reload, snapshot or clear the batch */
  const vs = state.variables;
  if (state.total === 0 && !state.customWheel && state.activePreset && state.activePreset.key === chip.dataset.preset &&
      vs.length === p.vars.length && p.vars.every(([nm, w], i) => vs[i].name === nm && vs[i].weight === w && vs[i].value === inferValue(nm, i))){
    toast(t('pg.toast.alreadyLoaded', { name: t('preset.' + chip.dataset.preset) }), { type: 'info' });
    return;
  }
  applyStructural(t('pg.undo.presetLoaded', { name: t('preset.' + chip.dataset.preset) }), () => {
    state.variables = p.vars.map(([nm, w], i) => ({ id: uid(), name: nm, weight: w, value: inferValue(nm, i) }));
  }, { preset: { key: chip.dataset.preset, name: p.name }, api: ['/api/preset', { name: p.name }] });
  AudioFX.presetLoad();
});

els.cpAdd.addEventListener('click', () => {
  const rows = cpRead();
  if (rows.length >= 200){ toast(t('pg.toast.maxSlices'), { type: 'warn' }); return; }
  rows.push({ name: 'Slice ' + (rows.length + 1), weight: 1 });
  cpRender(rows);
  const last = $$('.cp-name', els.cpRows).pop();
  if (last){ last.focus(); last.select(); }
});
els.cpRows.addEventListener('click', e => {
  const b = e.target.closest('.cp-rm');
  if (!b || b.disabled) return;
  const rows = cpRead();
  rows.splice($$('.cp-row', els.cpRows).indexOf(b.closest('.cp-row')), 1);
  cpRender(rows);
});
els.cpSave.addEventListener('click', cpDoSave);
els.cpCancel.addEventListener('click', () => cpSetOpen(false));

els.hideCardBtn.addEventListener('click', () => {
  if (state.spinning || untilState.busy) return;
  state.hideCard = !state.hideCard;
  state.mystery = false; /* plain Hide/Show card keeps the default stage visual; only Set Mystery uses the mystery coin */
  state.mysteryActive = false;
  state.wheelDirty = true;
  if (state.hideCard) resetQuiz();
  updateHideCardUi();
  renderVariableList(); renderMeta(); renderData();
  if (batchState.data) renderBatch(batchState.data);
});
els.mysteryBtn.addEventListener('click', setMystery);

els.addBtn.addEventListener('click', () => {
  if (state.variables.length >= MAX_VARS) return;
  applyStructural(t('pg.undo.varAdded'), () => {
    const names = new Set(state.variables.map(v => v.name));
    let k = 1;
    while (names.has('Var ' + k)) k++;
    state.variables.push({ id: uid(), name: 'Var ' + k, weight: 1, value: inferValue('Var ' + k, state.variables.length) });
  });
});
els.clearBtn.addEventListener('click', () => {
  if (!state.variables.length) return;
  applyStructural(t('pg.undo.allCleared'), () => { state.variables = []; }, { api: ['/api/variables/clear', {}] });
});
els.equalizeBtn.addEventListener('click', () => {
  if (state.spinning || !state.variables.length) return;
  if (state.variables.every(v => v.weight === 1)) return;
  syncState.localDirty = true;
  const snap = snapshot();
  state.activePreset = null;
  buildPresets();
  clearBatch(false);
  state.variables.forEach(v => { v.weight = 1; });
  resetCountsCore();
  renderVariableList();
  renderMeta();
  renderData();
  updateStatusReady();
  clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0;
  syncBackend('/api/variables', syncVariablesPayload());
  undoToast(t('pg.undo.weightsEqualized'), snap);
});
els.normalizeBtn.addEventListener('click', () => {
  const tw = totalWeight();
  if (state.spinning || !state.variables.length || tw <= 0) return;
  syncState.localDirty = true;
  const snap = snapshot();
  state.activePreset = null;
  buildPresets();
  clearBatch(false);
  state.variables.forEach(v => { v.weight = Math.max(0, Math.round((v.weight / tw * 100) * 1000) / 1000); });
  resetCountsCore();
  renderVariableList();
  renderMeta();
  renderData();
  updateStatusReady();
  clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0;
  syncBackend('/api/variables', syncVariablesPayload());
  undoToast(t('pg.undo.weightsNormalized'), snap);
});
els.genBtn.addEventListener('click', () => {
  const k = clamp(Math.round(parseFloat(els.genK.value) || 4), 2, MAX_VARS);
  els.genK.value = k;
  applyStructural(t('pg.undo.generated', { k }), () => {
    state.variables = Array.from({ length: k }, (_, i) => ({ id: uid(), name: 'Var ' + (i + 1), weight: 1, value: i + 1 }));
  }, { api: ['/api/generate', { k }] });
});
els.genK.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); els.genBtn.click(); } });

/* A built-in preset stays "active" only while its stage identity (detectStage kind) and its variable-name contract still hold; custom presets keep their label. */
function presetContractBroken(prevKind){
  const ap = state.activePreset;
  if (!ap || !PRESETS[ap.key]) return false;
  if (detectStage().kind !== prevKind) return true;
  const want = PRESETS[ap.key].vars.map(r => String(r[0]).toLowerCase());
  const have = state.variables.map(v => String(v.name).trim().toLowerCase());
  return want.length !== have.length || want.some((n, j) => n !== have[j]);
}
let weightSnap = null, weightSnapId = null, weightBefore = 0; /* pre-edit state captured when a weight field gains focus */
els.varList.addEventListener('focusin', e => {
  if (!e.target.classList || !e.target.classList.contains('weight-input')) return;
  const row = e.target.closest('.var-row');
  const v = row && state.variables[+row.dataset.i];
  if (!v || v.id !== row.dataset.id) return;
  weightSnap = snapshot(); weightSnapId = v.id; weightBefore = v.weight;
});
els.varList.addEventListener('input', e => {
  const row = e.target.closest('.var-row');
  if (!row) return;
  const i = +row.dataset.i, v = state.variables[i];
  if (!v || v.id !== row.dataset.id) return;
  syncState.localDirty = true;
  if (e.target.classList.contains('name-input')){
    const prevKind = state.stage.kind;
    v.name = e.target.value;
    if (presetContractBroken(prevKind)){ state.activePreset = null; buildPresets(); }
    if (batchState.data && Array.isArray(batchState.data.names) && batchState.data.names.length === state.variables.length){
      batchState.data.names[i] = v.name || 'Var'; /* keep batch labels in sync; counts and batch results stay intact */
      if (!els.batchBody.hidden && !batchState.busy) renderBatch(batchState.data);
    }
    renderMeta(); renderData();
    scheduleVariablesSync();
  } else if (e.target.classList.contains('weight-input')){
    /* live share preview only: counts and batch are NOT wiped mid-keystroke (that happens once, on commit) */
    const w = parseFloat(e.target.value);
    v.weight = isFinite(w) ? clamp(w, 0, 1e6) : 0;
    updatePctLabels();
    state.wheelDirty = true;
    if (!state.lastWinner && !state.spinning) updateStatusReady();
  }
});
els.varList.addEventListener('change', e => {
  const row = e.target.closest('.var-row');
  if (!row) return;
  const i = +row.dataset.i, v = state.variables[i];
  if (!v || v.id !== row.dataset.id) return;
  syncState.localDirty = true;
  if (e.target.classList.contains('weight-input')){
    const w = parseFloat(e.target.value);
    v.weight = isFinite(w) ? clamp(w, 0, 1e6) : 0;
    e.target.value = v.weight;
    if (weightSnap && weightSnapId === v.id && v.weight !== weightBefore){
      state.activePreset = null;
      buildPresets();
      clearBatch(false); /* weights changed: batch results are stale */
      countsChangedByEdit();
      updatePctLabels(); renderMeta(); renderData();
      undoToast(t('pg.undo.weightsUpdated'), weightSnap);
    } else {
      updatePctLabels(); renderMeta(); renderData(); /* value reverted (or no snapshot): resync visuals only */
    }
    if (!state.lastWinner && !state.spinning) updateStatusReady();
    weightSnap = null; weightSnapId = null;
  } else if (e.target.classList.contains('value-input')){
    const x = parseFloat(e.target.value);
    if (isFinite(x)) v.value = clamp(x, -VALUE_LIMIT, VALUE_LIMIT);
    e.target.value = v.value;
    recomputeHistoryMeans();
    renderData();
    syncBackend('/api/variables/' + encodeURIComponent(v.name) + '/value', { value: v.value }, 'PUT');
    return; /* value edits preserve counts and history */
  } else if (e.target.classList.contains('name-input')){
    const base = state.variables[i].name.trim() || ('Var ' + (i + 1));
    let name = base, suffix = 2;
    const collides = candidate => state.variables.some((other, j) => j !== i && other.name.trim() === candidate);
    const hadCollision = collides(base);
    while (collides(name)) name = base + ' ' + suffix++;
    state.variables[i].name = name;
    e.target.value = name;
    if (hadCollision) toast(t('pg.toast.renamed', { name }), { type: 'info' });
    if (batchState.data && Array.isArray(batchState.data.names) && batchState.data.names.length === state.variables.length){
      batchState.data.names[i] = name;
      if (!els.batchBody.hidden && !batchState.busy) renderBatch(batchState.data);
    }
    renderMeta(); renderData();
  }
  clearTimeout(syncState.varsSyncTimer); syncState.varsSyncTimer = 0;
  syncBackend('/api/variables', syncVariablesPayload());
});
els.varList.addEventListener('click', e => {
  const btn = e.target.closest('.remove');
  if (!btn || btn.disabled) return;
  const row = btn.closest('.var-row');
  const i = +row.dataset.i, v = state.variables[i];
  if (!v || v.id !== row.dataset.id) return;
  const name = outcomeName(v.name || 'Var');
  applyStructural(t('pg.undo.removed', { name }), () => { state.variables.splice(i, 1); });
});
let varsHidden = false;
els.varToggle.addEventListener('click', () => {
  varsHidden = !varsHidden;
  els.variablesCard.classList.toggle('vars-hidden', varsHidden);
  els.varToggle.textContent = t(varsHidden ? 'settings.show' : 'settings.hide');
  els.varToggle.setAttribute('aria-expanded', String(!varsHidden));
});
/* Mount the six synchronized pagers (all share state.varOffset / varWindow() through varPagers + updateVarPager()):
   above and below #varList, inside #legendHead, under the distribution subhead,
   above the Results table (#resultsCard) and above the Batch Comparison legend (#batchCard). */
els.varList.before(createVarPager().wrap);
els.varList.after(createVarPager().wrap);
els.legendToggle.before(createVarPager().wrap);
els.distList.before(createVarPager().wrap);
$('.results-wrap', $('#resultsCard')).before(createVarPager().wrap);
els.batchLegend.before(createVarPager().wrap);
let legendHidden = false;
els.legendToggle.addEventListener('click', () => {
  legendHidden = !legendHidden;
  els.wheelCard.classList.toggle('legend-hidden', legendHidden);
  els.legendToggle.textContent = t(legendHidden ? 'settings.show' : 'settings.hide');
  els.legendToggle.setAttribute('aria-expanded', String(!legendHidden));
});

/* Streamlined main spin control: the big button runs the custom count, label tracks it live */
function updateSpinLabel(){
  stateHooks.updateSpinLabel = updateSpinLabel;
  const n = clamp(Math.round(parseFloat(els.customN.value) || 1), 1, MAX_CUSTOM);
  els.spinLabel.textContent = actionMeta().Verb + ' ×' + (isDyscalculia() ? fmtNum(n) : nf.format(n));
}
const customN = () => {
  els.customN.value = clamp(Math.round(parseFloat(els.customN.value) || 1), 1, MAX_CUSTOM);
  updateSpinLabel();
  return +els.customN.value;
};
els.spinBtn.addEventListener('click', () => startSpin(customN(), els.spinBtn));
els.untilBtn.addEventListener('click', runSpinUntil);
els.untilMode.addEventListener('change', updateUntilCopy);
els.untilHits.addEventListener('change', () => { els.untilHits.value = clamp(Math.round(parseFloat(els.untilHits.value) || 1), 1, MAX_CUSTOM); });
els.streamBtn.addEventListener('click', () => state.streaming ? stopStream() : startStream());
els.skipBtn.addEventListener('click', skipCurrentSpin);
els.skipAllBtn.addEventListener('click', () => {
  state.skipAll = !state.skipAll;
  els.skipAllBtn.setAttribute('aria-pressed', String(state.skipAll));
  els.skipAllBtn.classList.toggle('active', state.skipAll);
  els.skipAllBtn.textContent = t(state.skipAll ? 'mc.skipAllOn' : 'mc.skipAllOff');
  if (state.skipAll && state.anim) skipCurrentSpin();
});
els.customN.addEventListener('input', updateSpinLabel);
function focusCustom(){
  if (els.customN.disabled) return;
  const adv = els.customN.closest && els.customN.closest('details.advanced-panel');
  if (adv) adv.open = true;
  els.customN.scrollIntoView({ block: 'nearest' });
  els.customN.focus();
  els.customN.select();
  els.customN.classList.add('kbd-hit');
  setTimeout(() => els.customN.classList.remove('kbd-hit'), 320);
}
els.customFocus.addEventListener('click', focusCustom);
/* After a quick spin, bring off-screen results into view once the animation ends. */
function revealResults(){
  const card = $('#resultsCard');
  if (!card) return;
  const r = card.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  if (r.top < vh && r.bottom > 0) return; /* results already on screen */
  const bar = document.querySelector('.topbar');
  const off = (bar ? bar.getBoundingClientRect().height : 0) + 8;
  window.scrollTo({ top: Math.max(0, (window.scrollY || window.pageYOffset || 0) + r.top - off), behavior: reduced ? 'auto' : 'smooth' });
}
function revealResultsAfterSpin(){
  if (state.spinning || untilState.busy || state.streaming){ setTimeout(revealResultsAfterSpin, 80); return; }
  revealResults();
}
quickBtns.forEach(b => b.addEventListener('click', () => {
  startSpin(+b.dataset.quick || customN(), b);
  if (state.spinning || state.total > 0) setTimeout(revealResultsAfterSpin, 80);
}));

els.resetBtn.addEventListener('click', () => {
  if (state.spinning) return;
  if (state.total === 0){ toast(t('pg.toast.countsZero'), { type: 'info' }); return; }
  syncState.localDirty = true;
  const snap = snapshot();
  resetCountsCore();
  renderData();
  updateStatusReady();
  syncBackend('/api/reset', {});
  undoToast(t('pg.undo.countsReset'), snap);
});
els.exportCsv.addEventListener('click', exportCSV);
els.exportJson.addEventListener('click', exportJSON);

els.seedInput.addEventListener('change', () => {
  if (state.spinning) return;
  const val = els.seedInput.value.trim();
  if (val === state.seedInput) return;
  syncState.localDirty = true;
  const snap = state.total > 0 ? snapshot() : null;
  state.seedInput = val;
  state.effectiveSeed = val || state.sessionSeed;
  resetCountsCore();
  renderData();
  updateStatusReady();
  syncBackend('/api/reset', {});
  const msg = val ? t('pg.toast.seedAppliedUndo', { seed: val }) : t('pg.toast.seedClearedUndo');
  if (snap) undoToast(msg, snap);
  else toast(val ? t('pg.toast.seedApplied', { seed: val }) : t('pg.toast.seedCleared'), { type: 'info' });
});
els.seedInput.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
els.diceBtn.addEventListener('click', () => {
  els.seedInput.value = Math.random().toString(36).slice(2, 8);
  els.seedInput.dispatchEvent(new Event('change'));
});

function encodeCfg(obj){
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeCfg(str){
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}
els.shareBtn.addEventListener('click', () => {
  const payload = {
    v: state.variables.map(v => [v.name, v.weight, v.value]),
    s: state.seedInput || undefined,
    c: state.customWheel || undefined,
    p: state.activePreset || undefined,
    h: state.hideCard ? (state.mystery ? 2 : 1) : undefined
  };
  const encoded = encodeCfg(payload);
  history.replaceState(null, '', '#cfg=' + encoded);
  const url = location.href;
  const fallbackToast = () => toast(t('pg.toast.linkUpdated'), { type: 'info' });
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(
      () => toast(t('pg.toast.linkCopied'), { type: 'success' }),
      fallbackToast
    );
  } else {
    fallbackToast();
  }
});

els.chartVar.addEventListener('change', () => selectVariable(els.chartVar.value));
els.convModeBtn.addEventListener('click', () => {
  state.convMode = state.convMode === 'gap' ? 'rate' : 'gap';
  const isGap = state.convMode === 'gap';
  els.convModeBtn.setAttribute('aria-pressed', String(isGap));
  els.convModeBtn.classList.toggle('active', isGap);
  renderData();
  drawConvergence();
});
els.convMeanBtn.addEventListener('click', () => {
  state.convMean = !state.convMean;
  renderData();
});
els.convCiBtn.addEventListener('click', () => { state.convCi = !state.convCi; renderData(); });
els.convScaleBtn.addEventListener('click', () => {
  state.convScale = state.convScale === 'linear' ? 'log' : 'linear';
  const isLinear = state.convScale === 'linear';
  els.convScaleBtn.setAttribute('aria-pressed', String(isLinear));
  els.convScaleBtn.classList.toggle('active', isLinear);
  els.convScaleBtn.textContent = t(isLinear ? 'mc.linearX' : 'mc.logX');
  drawConvergence();
});
els.convAllBtn.addEventListener('click', () => {
  const K = state.variables.length;
  if (K < 2) return;
  state.convAll = !state.convAll;
  els.convAllBtn.setAttribute('aria-pressed', String(state.convAll));
  els.convAllBtn.classList.toggle('active', state.convAll);
  const si = selIdx();
  const { from, to } = varWindow();
  const convPrefix = state.convMode === 'gap' ? t('pg.gapPp') : t('pg.convergenceTitle');
  els.convTitle.textContent = state.convAll
    ? (K > RENDER_CAP
      ? t('pg.convTitleRange', { prefix: convPrefix, from: isDyscalculia() ? isoText(fmtNum(from + 1)) : nf.format(from + 1), to: isDyscalculia() ? isoText(fmtNum(to)) : nf.format(to), k: isDyscalculia() ? isoText(fmtNum(K)) : nf.format(K) })
      : t('pg.convTitleAll', { prefix: convPrefix, k: isDyscalculia() ? isoText(fmtNum(K)) : K }))
    : (si >= 0 ? t('pg.convTitleVar', { prefix: convPrefix, name: outcomeName(state.variables[si].name, si) }) : convPrefix);
  updateConvOverlapNote();
  drawConvergence();
});
els.convPngBtn.addEventListener('click', () => {
  if (state.total === 0 || !state.variables.length) return;
  const gapExport = state.convMode === 'gap' && !state.hideCard;
  const prefix = state.convMean ? (gapExport ? 'lln_mean_gap_n' : 'lln_mean_n') : gapExport ? 'lln_gap_n' : 'lln_convergence_n';
  exportCanvasPng(els.convCanvas, prefix + state.total + '.png');
});
els.stagePngBtn.addEventListener('click', () => {
  if (!state.variables.length || state.spinning) return;
  exportCanvasPng(els.wheelCanvas, 'lln_stage_n' + state.total + '.png');
});
els.resultsBody.addEventListener('click', e => {
  const tr = e.target.closest('tr[data-id]');
  if (tr) selectVariable(tr.dataset.id);
});
els.legend.addEventListener('click', e => {
  const chip = e.target.closest('.lg-chip');
  if (chip) selectVariable(chip.dataset.id);
});
els.distList.addEventListener('click', e => {
  const row = e.target.closest('.dist-row');
  if (row) selectVariable(row.dataset.id);
});
els.insRecent.addEventListener('click', e => {
  const chip = e.target.closest('.ins-chip[data-id]');
  if (chip) selectVariable(chip.dataset.id);
});

/* Convergence hover: nearest history point by the same plot box + log-x mapping as drawConvergence() */
function setConvHover(active, idx, varIdx = -1){
  if (convHover.active === active && convHover.idx === idx && convHover.varIdx === varIdx) return;
  convHover.active = active; convHover.idx = idx; convHover.varIdx = varIdx;
  els.convCanvas.style.cursor = active ? 'crosshair' : '';
  drawConvergence();
}
els.convCanvas.addEventListener('pointermove', e => {
  const hist = state.history, si = selIdx();
  if (state.total <= 0 || !hist.length || si < 0) return setConvHover(false, -1, -1);
  const rect = els.convCanvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const padL = 48, padR = convPadR(), padT = 14, padB = 28;
  if (mx < padL || mx > convSize.w - padR || my < padT || my > convSize.h - padB) return setConvHover(false, -1, -1);
  const pw = convSize.w - padL - padR, ph = convSize.h - padT - padB;
  const xMax = Math.max(10, state.total);
  let best = 0, bd = Infinity;
  for (let i = 0; i < hist.length; i++){
    const d = Math.abs(convX(hist[i].n, padL, pw, xMax) - mx);
    if (d < bd){ bd = d; best = i; }
  }
  const K = state.variables.length;
  const overlay = state.convAll && K >= 2 && !state.convMean;
  let varIdx = -1;
  if (overlay){
    const { from, to } = varWindow();
    const tw = totalWeight();
    const p = tw > 0 ? state.variables[si].weight / tw : 0;
    const ps = state.variables.map(vr => tw > 0 ? vr.weight / tw : 0);
    const { lo, hi } = convYRange(si, from, to, true, ps, p, xMax);
    const Y = f => padT + (1 - (f - lo) / (hi - lo)) * ph;
    const pt = hist[best];
    const gapMode = state.convMode === 'gap' && !state.hideCard;
    let bestDy = Infinity;
    for (let i = from; i < to; i++){
      const v = gapMode ? Math.abs(pt.f[i] - ps[i]) : pt.f[i];
      const dy = Math.abs(Y(v) - my);
      if (dy < bestDy){ bestDy = dy; varIdx = i; }
    }
  }
  setConvHover(true, best, varIdx);
});
const convLeave = () => setConvHover(false, -1, -1);
els.convCanvas.addEventListener('pointerleave', convLeave);
els.convCanvas.addEventListener('pointercancel', convLeave);

els.batchRun.addEventListener('click', runBatch);
els.batchClear.addEventListener('click', () => {
  if (!batchState.data || batchState.busy) return;
  clearBatch(true);
});
els.batchPngBtn.addEventListener('click', () => {
  if (!batchState.data || batchState.busy || els.batchCanvas.parentNode.hidden) return;
  exportCanvasPng(els.batchCanvas, 'lln_batch_' + batchState.data.trial_count + 'x' + batchState.data.spins_per_trial + '.png');
});
els.batchCsvBtn.addEventListener('click', exportBatchCSV);
els.batchJsonBtn.addEventListener('click', exportBatchJSON);
[els.batchTrials, els.batchSpins].forEach(inp =>
  inp.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); runBatch(); } }));
els.batchToggle.addEventListener('click', () => {
  const hide = !els.batchBody.hidden;
  els.batchBody.hidden = hide;
  els.batchToggle.textContent = t(hide ? 'settings.show' : 'settings.hide');
  els.batchToggle.setAttribute('aria-expanded', String(!hide));
  if (!hide) resizeBatchChart();
});

let pendingShortcut = null;
function armShortcut(key, message){
  if (pendingShortcut) clearTimeout(pendingShortcut.timer);
  const pending = { key, until: Date.now() + 2500, timer: null };
  pending.timer = setTimeout(() => { if (pendingShortcut === pending) pendingShortcut = null; }, 2500);
  pendingShortcut = pending;
  toast(message, { type: 'warn' });
}

document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const target = e.target;
  if (target && target.tagName === 'INPUT' && e.key === 'Enter'){
    if (target === els.customN) customN();
    target.blur();
    return;
  }
  if (target && (target.isContentEditable || (target.closest && target.closest('input,textarea,select')))) return;
  /* '#' (Settings) is handled by settings.js on both pages */
  if (e.key === 'Escape' && Modals.openKey()){
    e.preventDefault();
    Modals.toggle(Modals.openKey(), false);
    return;
  }
  if (e.key === 'Backspace' || e.key === 'Escape'){
    /* dismiss the newest visible toast; with none showing, fall through so the key keeps its normal behaviour */
    const live = $$('.toast:not(.leaving)', els.toasts);
    const top = live[live.length - 1];
    if (top && top._dismiss){ e.preventDefault(); top._dismiss(); }
    return;
  }
  if (Modals.openKey()) return; /* a dialog is open: letter/number shortcuts must not fire on the inert page behind it */
  if (e.key === 't' || e.key === 'T'){ location.href = './questions.html'; return; }
  if (e.key === 'i' || e.key === 'I'){ location.href = './lln.html'; return; }
  if (e.key === 'y' || e.key === 'Y'){ location.href = './index.html'; return; }
  let btn = null;
  if (e.key >= '1' && e.key <= '4') btn = quickBtns[+e.key - 1];
  else if (e.key === '5'){ e.preventDefault(); focusCustom(); return; }
  else if (e.key === 's' || e.key === 'S') btn = els.spinBtn;
  else if (e.key === 'u' || e.key === 'U') btn = els.untilBtn;
  else if (e.key === 'p' || e.key === 'P') btn = els.streamBtn;
  else if (e.key === 'r' || e.key === 'R'){
    if (state.total > 0){
      if (pendingShortcut?.key === 'r' && Date.now() <= pendingShortcut.until){ clearTimeout(pendingShortcut.timer); pendingShortcut = null; btn = els.resetBtn; }
      else { armShortcut('r', t('pg.toast.pressRAgain')); return; }
    } else btn = els.resetBtn;
  }
  else if (e.key === 'b' || e.key === 'B') btn = els.batchRun;
  else if (e.key === 'n' || e.key === 'N') btn = els.batchClear;
  else if (e.key === 'c' || e.key === 'C'){
    if (state.variables.length > 0){
      if (pendingShortcut?.key === 'c' && Date.now() <= pendingShortcut.until){ clearTimeout(pendingShortcut.timer); pendingShortcut = null; btn = els.clearBtn; }
      else { armShortcut('c', t('pg.toast.pressCAgain')); return; }
    } else btn = els.clearBtn;
  }
  else {
    const k = e.key.toLowerCase();
    const keyMap = { d: 'coin', f: 'biased', g: 'loaded', h: 'die', j: 'traffic', k: 'longshot' };
    if (keyMap[k]) btn = els.presetGrid.querySelector('[data-preset="' + keyMap[k] + '"]');
    else if (k === 'l'){ if (state.hideCard) return; btn = $('#customPresetOpen'); }
  }
  if (!btn) return;
  e.preventDefault();
  if (btn.disabled) return;
  btn.classList.add('kbd-hit');
  setTimeout(() => btn.classList.remove('kbd-hit'), 320);
  btn.click();
});

/* An uncommitted server spin must not outlive the page: drop it on the server (no-op when nothing is pending, on file:// and on static hosts) */
window.addEventListener('pagehide', () => ApiSync.cancelOnUnload());
window.addEventListener('beforeunload', () => ApiSync.cancelOnUnload());

/* ================= BOOT ================= */
let a11yListenerBound = false;
function boot(){
  Object.assign(stateHooks, {
    applyStructural,
    syncPresets: buildPresets,
    resetQuiz,
    updateSpinLabel,
    updateConvOverlapNote,
    updateHideCardUi,
    renderVariableList,
    renderMeta,
    renderData,
    showResult,
    updateStatusReady,
    renderBatch,
    clearBatch,
    setBatchBusy
  });
  initQuiz();
  state.sessionSeed = Math.random().toString(36).slice(2, 10);
  state.effectiveSeed = state.sessionSeed;
  let hydrated = false;
  if (location.hash.startsWith('#cfg=')){
    try {
      const cfg = decodeCfg(location.hash.slice(5));
      const cfgTotal = cfg && Array.isArray(cfg.v) ? cfg.v.reduce((total, e) => total + e[1], 0) : 0;
      const valid = cfg && typeof cfg === 'object' && !Array.isArray(cfg) &&
        Array.isArray(cfg.v) && cfg.v.length >= 1 && cfg.v.length <= MAX_VARS &&
        cfg.v.every(e => Array.isArray(e) && (e.length === 2 || (e.length === 3 && typeof e[2] === 'number' && Number.isFinite(e[2]))) && typeof e[0] === 'string' && e[0].trim().length > 0 && typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] >= 0) &&
        cfg.v.some(e => e[1] > 0) && Number.isFinite(cfgTotal) && cfgTotal > 0;
      if (valid){
        state.variables = cfg.v.map(([nm, w, val], i) => ({ id: uid(), name: nm, weight: w, value: Number.isFinite(val) ? clamp(val, -VALUE_LIMIT, VALUE_LIMIT) : inferValue(nm, i) }));
        state.counts = state.variables.map(() => 0);
        if (typeof cfg.s === 'string' && cfg.s.trim()){
          state.seedInput = cfg.s.trim();
          state.effectiveSeed = state.seedInput;
          els.seedInput.value = state.seedInput;
        }
        state.customWheel = !!cfg.c;
        state.hideCard = !!cfg.h;
        state.mystery = cfg.h === 2;
        state.mysteryActive = state.mystery;
        state.activePreset = (cfg.p && typeof cfg.p === 'object' && typeof cfg.p.key === 'string' && typeof cfg.p.name === 'string')
          ? { key: cfg.p.key, name: cfg.p.name }
          : null;
        hydrated = true;
      }
    } catch(e){}
    if (!hydrated) toast(t('pg.toast.invalidShare'), { type: 'warn' });
  }
  initRng();
  /* guide deep links: ?preset= &scale= &mode= &overlay= &mean= &varhide= &spin= &stream= &batch= &until= */
  let launchParams = null;
  if (!hydrated && location.search){
    try { launchParams = new URLSearchParams(location.search); } catch(e){}
  }
  if (launchParams && ['batch', 'until', 'varhide'].some(k => launchParams.has(k))) Settings.setFocusMode(false);
  if (launchParams){
    let pk = launchParams.get('preset');
    if (!(pk && Object.prototype.hasOwnProperty.call(PRESETS, pk))){
      pk = ['spin', 'stream', 'batch', 'until'].some(k => launchParams.has(k)) ? 'biased' : null;
    }
    if (pk){
      state.variables = PRESETS[pk].vars.map(([nm, w], i) => ({ id: uid(), name: nm, weight: w, value: inferValue(nm, i) }));
      state.activePreset = { key: pk, name: PRESETS[pk].name };
      state.counts = state.variables.map(() => 0);
      hydrated = true; /* keeps hydrateFromServer() from overwriting the requested preset */
    }
  }
  if (!hydrated){
    state.variables = PRESETS.coin.vars.map(([nm, w], i) => ({ id: uid(), name: nm, weight: w, value: inferValue(nm, i) }));
    state.activePreset = { key: 'coin', name: PRESETS.coin.name };
    state.counts = state.variables.map(() => 0);
  }
  ensureSelected();
  buildPresets();
  updateHideCardUi();
  AudioFX.bindState(state); /* state.sound mirrors the persisted 'lln-sfx-on' switch */
  Settings.setHooks({ onThemeChange: setTheme, toast });
  window.addEventListener('lln:colorblindchange', () => {
    state.wheelDirty = true;
    buildPresets();
    renderVariableList();
    renderMeta();
    renderData();
    if (batchState.data) renderBatch(batchState.data);
  });
  if (!a11yListenerBound){
    a11yListenerBound = true;
    window.addEventListener('lln:a11ychange', () => {
      invalidateRenderCaches();
      renderVariableList();
      renderMeta();
      renderData();
      if (batchState.data) renderBatch(batchState.data);
      if (state.lastWinner) showResult();
      state.wheelDirty = true;
      decorateMathDom(document);
    });
  }
  window.addEventListener('lln:langchange',()=>{
    applyTranslations(document);
    buildPresets(); updateHideCardUi(); renderVariableList(); renderMeta(); renderData();
    showResult(); updateStatusReady(); updateSpinLabel(); updateActionCopy();
    els.skipAllBtn.textContent = t(state.skipAll ? 'mc.skipAllOn' : 'mc.skipAllOff');
    els.skipAllBtn.title = t('mc.skipAllTitle');
    els.convScaleBtn.textContent = t(state.convScale === 'linear' ? 'mc.linearX' : 'mc.logX');
    els.varToggle.textContent = t(varsHidden ? 'settings.show' : 'settings.hide');
    els.legendToggle.textContent = t(legendHidden ? 'settings.show' : 'settings.hide');
    els.batchToggle.textContent = t(els.batchBody.hidden ? 'settings.show' : 'settings.hide');
    els.streamLabel.textContent = state.streaming ? t('pg.stopStream') : t('mc.stream');
    if (state.streaming) els.liveBadgeText.textContent = t('pg.badgeStreaming');
    setBatchBusy(batchState.busy);
    drawConvergence(); if (batchState.data) renderBatch(batchState.data);
    setTheme(state.theme); resizeAll();
    decorateMathDom(document);
  });
  updateStatusReady();
  updateSpinLabel();
  if (launchParams){
    const sc = launchParams.get('scale');
    if (sc === 'linear' || sc === 'log'){
      state.convScale = sc;
      const isLinear = sc === 'linear';
      els.convScaleBtn.setAttribute('aria-pressed', String(isLinear));
      els.convScaleBtn.classList.toggle('active', isLinear);
      els.convScaleBtn.textContent = t(isLinear ? 'mc.linearX' : 'mc.logX');
    }
    const md = launchParams.get('mode');
    if (md === 'gap' || md === 'rate'){
      state.convMode = md;
      els.convModeBtn.setAttribute('aria-pressed', String(md === 'gap'));
      els.convModeBtn.classList.toggle('active', md === 'gap');
    }
    const ov = launchParams.get('overlay');
    if ((ov === '1' || ov === '0') && state.variables.length >= 2){
      state.convAll = ov === '1';
      els.convAllBtn.setAttribute('aria-pressed', String(state.convAll));
      els.convAllBtn.classList.toggle('active', state.convAll);
    }
    const mn = launchParams.get('mean');
    if (mn === '1' || mn === '0'){
      state.convMean = mn === '1';
      els.convMeanBtn.setAttribute('aria-pressed', String(state.convMean));
      els.convMeanBtn.classList.toggle('active', state.convMean);
    }
    if (launchParams.get('varhide') === '1'){
      varsHidden = true;
      els.variablesCard.classList.add('vars-hidden');
      els.varToggle.textContent = t('settings.show');
      els.varToggle.setAttribute('aria-expanded', 'false');
    }
  }
  renderVariableList(); renderMeta(); renderData();
  resizeAll();
  decorateMathDom(document);
  if ('ResizeObserver' in window){
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resizeAll();
      });
    });
    ro.observe(els.wheelStage);
    ro.observe(els.convStage);
  } else {
    window.addEventListener('resize', resizeAll);
  }
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(loop); });
  if (launchParams){
    const lp = launchParams;
    const batch = lp.get('batch'), until = lp.get('until'), spin = parseInt(lp.get('spin'), 10);
    const showChartOpts = ['mean', 'mode', 'overlay', 'scale'].some(k => lp.has(k));
    const scrollBehavior = reduced ? 'auto' : 'smooth';
    const scrollTo = id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: scrollBehavior, block: 'center' }); };
    const spotlightControl = (selector) => {
      let el = null;
      try { el = selector ? document.querySelector(selector) : null; } catch (e) {}
      if (!el) el = els.spinBtn;
      if (!el) return;
      const adv = el.closest('details.advanced-panel');
      if (adv && !adv.open) adv.open = true;
      try { el.scrollIntoView({ behavior: scrollBehavior, block: 'center' }); } catch (e) { try { el.scrollIntoView(); } catch (_) {} }
      el.classList.remove('tryit-spotlight');
      void el.offsetWidth;
      el.classList.add('tryit-spotlight');
      window.setTimeout(() => el.classList.remove('tryit-spotlight'), 680);
    };
    let tryitSelector = '';
    try {
      const raw = sessionStorage.getItem('lln:tryit-target');
      sessionStorage.removeItem('lln:tryit-target');
      if (raw){
        const intent = JSON.parse(raw);
        if (intent && typeof intent.selector === 'string' && Date.now() - Number(intent.ts || 0) < 30000) tryitSelector = intent.selector;
      }
    } catch (e) {}
    if (tryitSelector) window.setTimeout(() => spotlightControl(tryitSelector), 220);
    try { if (location.protocol !== 'file:') history.replaceState(null, '', location.pathname + location.hash); } catch(e) {}
    setTimeout(() => {
      if (batch){
        const [m, n] = batch.split(',').map(s => parseInt(s, 10));
        if (m > 0 && n > 0){
          els.batchTrials.value = clamp(m, 1, 50);
          els.batchSpins.value = clamp(n, 1, 100000);
          scrollTo('batchCard');
          runBatch();
          return;
        }
      }
      if (until === 'band' || until === 'hits'){
        els.untilMode.value = until;
        updateUntilCopy();
        scrollTo('spinCard');
        runSpinUntil();
        return;
      }
      if (lp.get('stream') === '1'){
        scrollTo('chartsCard');
        startStream();
        return;
      }
      if (Number.isFinite(spin) && spin >= 1){
        const n = clamp(spin, 1, 100000);
        els.customN.value = n;
        updateSpinLabel();
        scrollTo('spinCard');
        startSpin(n, els.spinBtn);
        return;
      }
      if (showChartOpts){ renderData(); scrollTo('chartsCard'); return; }
      if (lp.get('varhide') === '1') scrollTo('variablesCard');
      else if (lp.get('preset')) scrollTo('presetsCard');
    }, 60);
  }
  /* never let an unreachable Google Fonts host delay the re-render: race fonts.ready against a short timeout */
  if (document.fonts && document.fonts.ready){
    Promise.race([document.fonts.ready.catch(() => null), new Promise(r => setTimeout(r, 2500))]).then(() => renderData());
  }
  if (ApiSync.available()){
    if (hydrated) syncBackend('/api/variables', syncVariablesPayload()); /* make the backend match the #cfg= share link */
    else hydrateFromServer();
  }
}
boot();
/* ================= UNDO SHORTCUT (Z / Ctrl+Z / Cmd+Z) ================= */
document.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.shiftKey) return;
  if (e.key.toLowerCase() !== 'z') return;

  // Let normal text undo work if typing inside an input/textarea/select
  const t = e.target;
  if (t && (t.isContentEditable || (t.closest && t.closest('input,textarea,select')))) return;

  // Don't trigger if a modal (like Settings or Keys) is open
  if (Modals.openKey()) return;

  // Find the Undo button inside the active toast notification and click it
  const undoBtn = els.toasts.querySelector('.t-action');
  if (undoBtn) {
    e.preventDefault();
    undoBtn.click();
  }
});

