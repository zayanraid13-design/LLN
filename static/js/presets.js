/* Built-in/custom preset grid and mystery setup. */
import { $, $$, clamp, esc, store } from './util.js';
import { AudioFX } from './audio.js';
import { PRESETS, state, untilState, stateHooks, uid, inferValue, els, toast } from './state.js';
import { getPalette } from './settings.js';
import { initEmojiPicker } from './emoji-picker.js';
import { t } from './i18n.js';
initEmojiPicker();
const CP_KEY = 'lln-custom-presets';
const MAX_CUSTOM_PRESETS = 50, MAX_CUSTOM_SLICES = 200;
export function loadCustomPresets(){
  try {
    const a = JSON.parse(store.get(CP_KEY) || '[]');
    return (Array.isArray(a) ? a : []).filter(p => {
      if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim() ||
          !Array.isArray(p.vars) || p.vars.length < 1 || p.vars.length > MAX_CUSTOM_SLICES ||
          !p.vars.every(v => Array.isArray(v) && v.length >= 2 && typeof v[0] === 'string' && v[0].trim().length > 0 &&
            typeof v[1] === 'number' && Number.isFinite(v[1]) && v[1] >= 0)) return false;
      const total = p.vars.reduce((sum, v) => sum + v[1], 0);
      return Number.isFinite(total) && total > 0;
    });
  } catch(e){ return []; }
}

export function saveCustomPresets(list){ store.set(CP_KEY, JSON.stringify(list)); }

export function appendCustomPresets(){
  const activeCustom = !state.mysteryActive && state.activePreset && state.activePreset.key === 'custom' ? state.activePreset.name : null;
  const html = loadCustomPresets().map((p, i) => {
    const dots = p.vars.slice(0, 8).map((_, j) => '<span class="p-dot pd' + j + '"></span>').join('');
    const delLabel = t('pg.deletePreset', { name: p.name });
    const isActive = activeCustom === p.name;
    return '<div class="preset-wrap">' +
      '<button type="button" class="preset' + (isActive ? ' active' : '') + '" data-custom-preset="' + i + '" data-lock aria-pressed="' + isActive + '" title="' + esc(t('preset.loadCustom',{name:p.name})) + '"><span class="p-top"><span class="p-ico" aria-hidden="true">🔨</span><span class="p-name">' + esc(p.name) + '</span></span><span class="p-desc">' + esc(t(p.vars.length === 1 ? 'pg.presetSlicesOne' : 'pg.presetSlicesMany', { count: p.vars.length })) + '</span><span class="p-dots" aria-hidden="true">' + dots + '</span></button>' +
      '<button type="button" class="preset-del" data-custom-del="' + i + '" data-lock title="' + esc(delLabel) + '" aria-label="' + esc(delLabel) + '">×</button></div>';
  }).join('');
  els.presetGrid.insertAdjacentHTML('beforeend', html +
    '<button type="button" class="preset preset-make" id="customPresetOpen" data-lock aria-expanded="' + !els.cpForm.hidden + '" aria-controls="customPresetForm" title="' + t('preset.makeTitle') + '"><span class="p-top"><span class="p-ico" aria-hidden="true">🔨</span><span class="p-name">' + t('preset.custom') + '</span><div class="spacer"></div><kbd>L</kbd></span><span class="p-desc">' + t('preset.custom.desc') + '</span></button>');
}

export function buildPresets(){ buildBuiltins(); appendCustomPresets(); }

function buildBuiltins(){
  const palette = getPalette(state.theme);
  const special = { coin: palette.coin, traffic: palette.traffic };
  const keys = { coin:'D', biased:'F', loaded:'G', die:'H', traffic:'J', longshot:'K' };
  const activeKey = !state.mysteryActive && state.activePreset ? state.activePreset.key : null;
  els.presetGrid.innerHTML = Object.keys(PRESETS).map(key => {
    const p = PRESETS[key];
    const k = keys[key];
    const isActive = key === activeKey;
    const sc = special[key];
    const dotCls = key === 'coin' ? 'sw-coin-' : key === 'traffic' ? 'sw-tr-' : 'pd';
    const dots = p.vars.map((_, i) => '<span class="p-dot ' + dotCls + (dotCls === 'pd' ? i % 8 : i) + '"></span>').join('');
    return '<button type="button" class="preset' + (isActive ? ' active' : '') + '" data-preset="' + key + '" data-lock aria-pressed="' + isActive + '" title="' + esc(t('preset.load',{name:t('preset.'+key),key:k})) + '"><span class="p-top"><span class="p-ico" aria-hidden="true">' + p.icon + '</span><span class="p-name">' + esc(t('preset.'+key)) + '</span><div class="spacer"></div><kbd>' + k + '</kbd></span><span class="p-desc">' + esc(t('preset.'+key+'.desc')) + '</span><span class="p-dots" aria-hidden="true">' + dots + '</span></button>';
  }).join('');
}

export function cpSetOpen(open){
  els.cpForm.hidden = !open;
  if (!open) document.dispatchEvent(new CustomEvent('emoji-picker:close-within', { detail: { root: els.cpForm } }));
  const b = $('#customPresetOpen');
  if (b) b.setAttribute('aria-expanded', String(open));
}

export function cpRead(){
  return $$('.cp-row', els.cpRows).map(r => ({ name: $('.cp-name', r).value, weight: $('.cp-weight', r).value }));
}

export function cpRender(rows){
  els.cpRows.innerHTML = rows.map((r, i) =>
    '<div class="cp-row"><span class="dot pd' + (i % 8) + '"></span>' +
    '<div class="emoji-input-wrap cp-name-wrap"><input class="field cp-name" type="text" maxlength="28" value="' + esc(r.name) + '" placeholder="' + esc(t('pg.slicePlaceholder', { n: i + 1 })) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(t('pg.sliceNameAria', { n: i + 1 })) + '"><button type="button" class="btn ghost emoji-trigger" aria-label="' + esc(t('common.insertEmoji')) + '" title="' + esc(t('common.insertEmoji')) + '" aria-haspopup="dialog" aria-expanded="false" aria-controls="emojiPickerPopover">😊</button></div>' +
    '<input class="field num cp-weight" type="number" min="0" step="0.5" inputmode="decimal" value="' + esc(r.weight) + '" aria-label="' + esc(t('pg.sliceWeightAria', { n: i + 1 })) + '">' +
    '<button type="button" class="icon-btn cp-rm"' + (rows.length <= 2 ? ' disabled' : '') + ' title="' + esc(t('pg.removeSlice')) + '" aria-label="' + esc(t('pg.removeSliceAria', { n: i + 1 })) + '">×</button></div>').join('');
}

export function cpReset(){
  els.cpName.value = '';
  cpRender([1, 2, 3].map(n => ({ name: t('pg.sliceN', { n }), weight: 1 })));
}

export function loadCustom(p){
  const valid = p && typeof p === 'object' && typeof p.name === 'string' && p.name.trim().length > 0 &&
    Array.isArray(p.vars) && p.vars.length >= 1 && p.vars.length <= MAX_CUSTOM_SLICES &&
    p.vars.every(v => Array.isArray(v) && v.length >= 2 && typeof v[0] === 'string' && v[0].trim().length > 0 &&
      typeof v[1] === 'number' && Number.isFinite(v[1]) && v[1] >= 0);
  const total = valid ? p.vars.reduce((sum, v) => sum + v[1], 0) : 0;
  if (!valid || !Number.isFinite(total) || total <= 0){
    toast(t('pg.toast.invalidPreset'), { type: 'warn' });
    return;
  }
  const vs = state.variables;
  if (state.total === 0 && state.customWheel && state.activePreset && state.activePreset.key === 'custom' &&
      state.activePreset.name === p.name && vs.length === p.vars.length &&
      p.vars.every(([nm, w], i) => vs[i].name === nm && vs[i].weight === w && vs[i].value === inferValue(nm, i))){
    toast(t('pg.toast.alreadyLoaded', { name: p.name }), { type: 'info' });
    return;
  }
  stateHooks.applyStructural(t('pg.undo.presetLoaded', { name: p.name }), () => {
    state.variables = p.vars.map(([nm, w], i) => ({ id: uid(), name: String(nm), weight: +w, value: inferValue(nm, i) }));
  }, { customWheel: true, preset: { key: 'custom', name: p.name } });
  AudioFX.presetLoad();
}

export function cpDoSave(){
  if (state.spinning) return;
  const used = new Set();
  const vars = cpRead().map((r, i) => {
    const base = r.name.trim() || t('pg.sliceN', { n: i + 1 });
    let nm = base, k = 2;
    while (used.has(nm.toLowerCase())) nm = base + ' ' + k++; /* unique names keep /api/variables valid */
    used.add(nm.toLowerCase());
    const w = parseFloat(r.weight);
    return [nm, isFinite(w) ? clamp(w, 0, 1e6) : 0];
  });
  if (!vars.some(v => v[1] > 0)){ toast(t('pg.toast.sliceWeight'), { type: 'warn' }); return; }
  if (vars.length > MAX_CUSTOM_SLICES){ toast(t('pg.toast.maxSlices'), { type: 'warn' }); return; }
  const preset = { name: els.cpName.value.trim() || t('pg.customWheelDefault'), vars };
  const list = loadCustomPresets();
  if (list.length >= MAX_CUSTOM_PRESETS){ toast(t('pg.toast.maxCustomPresets'), { type: 'warn' }); return; }
  list.push(preset);
  if (!store.set(CP_KEY, JSON.stringify(list))){ toast(t('pg.toast.storageFull'), { type: 'warn' }); return; }
  buildPresets();
  cpSetOpen(false);
  loadCustom(preset);
}

export function setMystery(){
  if (state.spinning || untilState.busy) return;
  const pool = Object.keys(PRESETS).map(key => ({ kind: 'builtin', key, name: PRESETS[key].name, vars: PRESETS[key].vars }))
    .concat(loadCustomPresets().filter(p => p.vars.some(v => +v[1] > 0)).map(p => ({ kind: 'custom', key: 'custom', name: p.name, vars: p.vars })));
  if (!pool.length) return;
  const ap = state.activePreset;
  const others = pool.length > 1 && ap ? pool.filter(p => !(p.key === ap.key && p.name === ap.name)) : pool;
  const cand = others.length ? others : pool;
  const pick = cand[Math.floor(Math.random() * cand.length)];
  cpSetOpen(false);
  stateHooks.applyStructural(t('pg.undo.mysteryLoaded'), () => {
    state.hideCard = true; state.mystery = true; state.mysteryActive = true; /* set inside the callback so Undo's snapshot still holds the previous visibility */
    state.variables = pick.vars.map(([nm, w], i) => ({ id: uid(), name: String(nm), weight: +w, value: inferValue(nm, i) }));
  }, { customWheel: pick.kind === 'custom', preset: { key: pick.key, name: pick.name } });
  stateHooks.resetQuiz();
  stateHooks.updateHideCardUi();
  AudioFX.presetLoad();
}
