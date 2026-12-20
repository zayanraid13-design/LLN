/* LLN render.js - rendering and view updates for the simulator. */
import { $$, nf, esc, MAX_VARS, RENDER_CAP, rgba, mix, isDyscalculia, fmtNum, fmtDec, fmtPct, fmtPctNum, fmtCountOutOf, fmtNaturalPct, naturalPctParts, isoText, numIso } from './util.js';
import { diceRestAngle } from './anim-math.js';
import { bandBounds } from './stats.js';
import { series, colorFor, LOADED_DIE_ICO, BIASED_COIN_ICO, MYSTERY_COIN_ICO, state, untilState, batchState, stateHooks, totalWeight, idxOf, selIdx, varWindow, CONV_MODE_TITLE, GAP_PILL_TITLE, currentMean, meanStats, varValue, theoShort, detectStage, STAGE_META, actionMeta, els, quickBtns, convSize, convHover, displayVarName, displayVarColor, displayVarBorder } from './state.js';
export { displayVarName, displayVarColor };
const swatchStyle = (v, i) => {
  const c = displayVarColor(v, i);
  return state.mysteryActive
    ? 'background:' + c + ';box-shadow:0 0 0 1px ' + displayVarBorder()
    : 'background:' + c + ';box-shadow:0 0 8px ' + rgba(c, .45);
};
const swatchFlat = (v, i) => {
  const c = displayVarColor(v, i);
  return state.mysteryActive
    ? 'background:' + c + ';box-shadow:0 0 0 1px ' + displayVarBorder()
    : 'background:' + c;
};
import { drawConvergence } from './charts.js';
import { renderBatch } from './batch.js';
import { cpSetOpen } from './presets.js';
import { syncQuizUi } from './quiz.js';
import { t } from './i18n.js';
import { decorateMathDom } from './dyscalculia-dom.js';
let varPagers = [];
let resultsCache = null, resultsRows = [], lastRecentKey = '';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const shownName = (name, idx, multi) => state.mysteryActive ? displayVarName(name, idx, multi) : (OUTCOME_KEYS[String(name||'').toLowerCase()] ? t(OUTCOME_KEYS[String(name||'').toLowerCase()]) : (name||'Var'));






const capFirst = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const countText = v => isDyscalculia() ? fmtNum(v) : nf.format(v);
const isoCountText = v => isDyscalculia() ? isoText(fmtNum(v)) : nf.format(v);
const fracText = (cnt, n) => isDyscalculia() ? fmtCountOutOf(cnt, n) : cnt + '/' + n;
function splitNaturalPct(v, digits){
  if (!isDyscalculia()) return { main: fmtPct(v, digits), nat: '' };
  return naturalPctParts(v, digits);
}
function expCellHtml(v, digits){
  const { main, nat } = splitNaturalPct(v, digits);
  return numIso(esc(main)) + (nat ? '<span class="dys-nat">' + esc(nat) + '</span>' : '');
}
export function invalidateRenderCaches(){ resultsCache = null; resultsRows = []; lastRecentKey = ''; }
export function updateActionCopy(){
  const m = actionMeta();
  els.spinCardTitle.textContent = m.Verb;
  els.quickLabel.textContent = t('pg.quickLabel', { verb: m.verb });
  els.keysHint.textContent = t('pg.keysHint', { verb: m.Verb.toUpperCase() });
  els.quickRow.setAttribute('aria-label', t('pg.quickAria', { verb: m.verb }));
  els.customNote.innerHTML = t('pg.customNote', { verb: m.Verb, noun: m.noun });
  decorateMathDom(els.customNote);
  els.liveBadgeText.textContent = m.badge;
  els.statTotalLabel.textContent = t('pg.totalLabel', { nouns: m.nouns });
  els.batchSpinsLabel.textContent = t('pg.batchSpinsLabel', { unit: capFirst(m.short) });
  els.spinBtn.title = t('pg.spinBtnTitle', { verb: m.Verb });
  const cl = t('pg.customNCount', { noun: m.noun });
  els.customN.setAttribute('aria-label', cl);
  els.customN.title = t('pg.customNTitle', { label: cl, verb: m.verb });
  els.customFocus.title = t('pg.customFocusTitle', { noun: m.noun });
  quickBtns.forEach((b, i) => { b.title = t('pg.quickBtnTitle', { verb: m.verb, n: isDyscalculia() ? fmtNum(+b.dataset.quick) : (+b.dataset.quick), key: (i + 1) }); });
  if (stateHooks.updateSpinLabel) stateHooks.updateSpinLabel();
  updateUntilCopy();
}

export function updateUntilCopy(){
  const m = actionMeta();
  const band = els.untilMode.value === 'band';
  els.untilHits.hidden = band;
  els.untilTarget.hidden = band;
  els.untilBtnLabel.textContent = untilState.busy ? t('common.computing') : t('pg.untilBtn', { verb: m.Verb });
  els.untilBtn.title = t('pg.untilBtnTitle', { verb: m.Verb });
  els.untilLabel.textContent = band ? t('pg.untilLabelBand', { verb: m.Verb }) : t('pg.untilLabel', { verb: m.Verb });
}

export function updateStage(){
  const prev = state.stage.kind;
  state.stage = detectStage();
  const k = state.stage.kind, meta = STAGE_META[k];
  if (state.hideCard && state.mystery){
    els.stageTitle.textContent = t('stage.mystery');
    els.stageIco.innerHTML = MYSTERY_COIN_ICO;
  } else if (state.hideCard){
    els.stageTitle.textContent = t('stage.'+k);
    els.stageIco.innerHTML = meta.ico;
  } else {
    els.stageTitle.textContent = state.activePreset ? (state.activePreset.key === 'custom' ? (state.activePreset.name || t('preset.custom')) : t('preset.' + state.activePreset.key)) : t('stage.'+k);
    els.stageIco.innerHTML = state.activePreset?.key === 'loaded'
      ? LOADED_DIE_ICO
      : state.activePreset?.key === 'biased'
        ? BIASED_COIN_ICO
        : meta.ico;
  }
  updateActionCopy();
  if (state.lastWinner) showResult(); else if (!state.spinning) updateStatusReady();
  if (convSize.w > 0) drawConvergence();
  if (k !== prev){
    state.particles.length = 0;
    state.pulse = 0;
    state.lampGlow = [0, 0, 0];
    const lw = state.lastWinner;
    const li = lw ? idxOf(lw.id) : -1;
    if (k === 'coin') state.wheelAngle = (li >= 0 ? state.stage.coin[li] : 0) * Math.PI;
    else if (k === 'dice') state.wheelAngle = diceRestAngle(li >= 0 ? state.stage.face[li] : 1);
    else if (k === 'traffic') state.wheelAngle = li >= 0 ? state.stage.lamp[li] : 0;
  }
  $$('.var-row', els.varList).forEach(row => {
    const i = +row.dataset.i, v = state.variables[i];
    if (!v || v.id !== row.dataset.id) return; /* skip stale rows from before a variable-set swap */
    const d = row.querySelector('.dot');
    const c = displayVarColor(v, i);
    d.style.background = c;
    d.style.boxShadow = state.mysteryActive ? '0 0 0 1px ' + displayVarBorder() : '0 0 8px ' + rgba(c, .45);
  });
}

export function createVarPager(){
  const wrap = document.createElement('div');
  wrap.className = 'var-pager';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', t('pg.varPagesAria'));
  wrap.hidden = true;
  const capText = isDyscalculia() ? fmtNum(RENDER_CAP) : RENDER_CAP;
  wrap.innerHTML =
    '<button type="button" class="btn ghost var-page var-prev" data-lock title="' + esc(t('pg.pagerPrevTitle', { cap: capText })) + '">' + esc(t('pg.pagerPrev', { cap: capText })) + '</button>' +
    '<span class="var-range mono" title="' + esc(t('pg.pagerRangeTitle')) + '"></span>' +
    '<button type="button" class="btn ghost var-page var-next" data-lock title="' + esc(t('pg.pagerNextTitle', { cap: capText })) + '">' + esc(t('pg.pagerNext', { cap: capText })) + '</button>';
  const pager = { wrap, prev: wrap.querySelector('.var-prev'), range: wrap.querySelector('.var-range'), next: wrap.querySelector('.var-next') };
  pager.prev.addEventListener('click', () => pageVars(-RENDER_CAP));
  pager.next.addEventListener('click', () => pageVars(RENDER_CAP));
  varPagers.push(pager);
  return pager;
}

function pageVars(delta){
  state.varOffset = Math.max(0, state.varOffset + delta);
  convHover.active = false; convHover.varIdx = -1;
  renderVariableList(); renderMeta(); renderData();
  if (batchState.data) renderBatch(batchState.data);
}

export function updateVarPager(){
  const { K, from, to } = varWindow();
  const label = t('pg.pagerRange', { from: isoCountText(from + 1), to: isoCountText(to), total: isoCountText(K) });
  const capText = isDyscalculia() ? fmtNum(RENDER_CAP) : RENDER_CAP;
  for (const p of varPagers){
    p.wrap.hidden = K <= RENDER_CAP;
    p.range.textContent = label;
    p.wrap.setAttribute('aria-label', t('pg.varPagesAria'));
    p.prev.title = t('pg.pagerPrevTitle', { cap: capText });
    p.prev.textContent = t('pg.pagerPrev', { cap: capText });
    p.range.title = t('pg.pagerRangeTitle');
    p.next.title = t('pg.pagerNextTitle', { cap: capText });
    p.next.textContent = t('pg.pagerNext', { cap: capText });
    p.prev.disabled = state.spinning || from === 0;
    p.next.disabled = state.spinning || to >= K;
  }
}

export function renderVariableList(){
  updateStage(); /* refresh stage kind first: colorFor() must not see a stale coin/traffic map after the variable set changes */
  const list = els.varList, { K, from, to } = varWindow();
  let html = '';
  for (let i = from; i < to; i++){
    const v = state.variables[i];
    html += '<div class="var-row" data-id="' + v.id + '" data-i="' + i + '">' +
      '<span class="dot" style="' + swatchStyle(v, i) + '"></span>' +
      '<input class="field name-input" data-lock type="text" maxlength="28" value="' + esc(shownName(v.name, i, true)) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(t('pg.ariaName', { n: i + 1 })) + '"' + (state.mysteryActive ? ' readonly' : '') + '>' +
      (state.hideCard ? '<span class="var-masked mono" aria-label="' + esc(t('pg.weightHiddenAria')) + '">•••</span>' : '<input class="field num weight-input" data-lock type="number" min="0" max="1000000" step="0.5" inputmode="decimal" value="' + v.weight + '" aria-label="' + esc(t('pg.ariaWeight', { n: i + 1 })) + '">') +
      '<input class="field num value-input" data-lock type="number" min="-1000000" max="1000000" step="any" inputmode="decimal" value="' + v.value + '" aria-label="' + esc(t('pg.ariaValue', { n: i + 1 })) + '" title="' + esc(t('pg.valueTitle')) + '">' +
      '<span class="var-pct mono">' + (state.hideCard ? '••%' : theoShort(i)) + '</span>' +
      '<button type="button" class="icon-btn remove" data-lock title="' + esc(t('pg.removeVar', { name: shownName(v.name, i, true) })) + '" aria-label="' + esc(t('pg.removeVar', { name: shownName(v.name, i, true) })) + '">×</button></div>';
  }
  list.innerHTML = html;
  els.varEmpty.hidden = K > 0;
  list.hidden = K === 0;
  updateVarPager();
  els.varCount.textContent = isoCountText(K) + ' / ' + isoCountText(MAX_VARS);
  els.addBtn.disabled = K >= MAX_VARS;
  els.clearBtn.disabled = K === 0;
  els.equalizeBtn.disabled = K === 0;
  els.normalizeBtn.disabled = K === 0 || totalWeight() <= 0;
  applyHideLocks();
}

export function applyHideLocks(){
  if (!state.hideCard) return;
  [els.addBtn, els.clearBtn, els.equalizeBtn, els.normalizeBtn, els.genK, els.genBtn].forEach(b => { b.disabled = true; });
  $$('.remove', els.varList).forEach(b => { b.disabled = true; });
  const cpOpen = document.getElementById('customPresetOpen'); if (cpOpen) cpOpen.disabled = true;
}

export function updateHideCardUi(){
  const h = state.hideCard;
  els.hideCardBtn.textContent = t(h ? 'pg.showCard' : 'pg.hideCard');
  els.hideCardBtn.setAttribute('aria-pressed', String(h));
  els.hideCardBtn.classList.toggle('active', h);
  els.presetsMysteryBanner.hidden = !h;
  els.presetGrid.hidden = h;
  if (h){ cpSetOpen(false); applyHideLocks(); }
  else {
    els.genK.disabled = els.genBtn.disabled = state.spinning || untilState.busy;
    const cpOpen = document.getElementById('customPresetOpen');
    if (cpOpen) cpOpen.disabled = state.spinning || untilState.busy;
  }
  syncQuizUi();
}

export function updatePctLabels(){
  if (state.hideCard) return;
  $$('.var-row', els.varList).forEach(row => {
    row.querySelector('.var-pct').textContent = theoShort(+row.dataset.i);
  });
}

export function renderMeta(){
  updateStage();
  resultsCache = null;
  lastRecentKey = '';
  const { K, from, to } = varWindow(), shown = to - from, capped = K > shown;
  const sel = els.chartVar;
  if (!K){
    sel.innerHTML = '<option>' + esc(t('pg.noVariables')) + '</option>';
    sel.disabled = true;
    els.untilTarget.innerHTML = '<option>' + esc(t('pg.noVariables')) + '</option>';
    els.untilTarget.disabled = true;
  } else {
    sel.disabled = false;
    let opts = '';
    for (let i = from; i < to; i++)
      opts += '<option value="' + state.variables[i].id + '">' + esc(shownName(state.variables[i].name, i, true)) + '</option>';
    const winOpts = opts;
    const si = idxOf(state.selected);
    if (si >= 0 && (si < from || si >= to)) opts += '<option value="' + state.variables[si].id + '">' + esc(shownName(state.variables[si].name, si, true)) + '</option>';
    sel.innerHTML = opts;
    sel.value = state.selected;
    const ut = els.untilTarget;
    const want = idxOf(ut.value) >= 0 ? ut.value : (si >= 0 ? state.selected : state.variables[0].id);
    const wi = idxOf(want);
    ut.innerHTML = winOpts + ((wi < from || wi >= to) ? '<option value="' + want + '">' + esc(shownName(state.variables[wi].name, wi, true)) + '</option>' : '');
    ut.value = want;
    ut.disabled = false;
  }
  els.legendHead.hidden = K === 0;
  els.legendCount.textContent = isoCountText(K) + ' ' + t(K === 1 ? 'pg.variable' : 'pg.variables');
  els.legend.innerHTML = state.variables.slice(from, to).map((v, j) => {
    const i = from + j, c = displayVarColor(v, i);
    return '<button type="button" class="lg-chip' + (v.id === state.selected ? ' active' : '') + '" data-id="' + v.id + '" style="--c:' + c + '" title="' + t('pg.chartVariable',{name:shownName(v.name, i, true)}) + '"><span class="dot" style="' + swatchFlat(v, i) + '"></span><span class="lg-name">' + esc(shownName(v.name, i, true)) + '</span>' + (state.hideCard ? '' : '<span class="lg-pct mono">' + theoShort(i) + '</span>') + '</button>';
  }).join('') + (capped ? '<span class="lg-chip" style="pointer-events:none">' + esc(t('pg.moreVariables', { count: isoCountText(K - shown) })) + '</span>' : '');
  els.distList.innerHTML = K ? state.variables.slice(from, to).map((v, j) => {
    const i = from + j, c = displayVarColor(v, i);
    const fillStyle = state.mysteryActive ? 'background:' + c : 'background:' + c + ';background-image:linear-gradient(90deg,' + c + ',' + mix(c, '#ffffff', .3) + ')';
    return '<div class="dist-row" data-id="' + v.id + '" data-i="' + i + '" title="' + esc(t('pg.chartVariable',{name:shownName(v.name, i, true)})) + '"><span class="dot" style="' + swatchFlat(v, i) + '"></span><span class="dist-name">' + esc(shownName(v.name, i, true)) + '</span><div class="dist-track"><div class="dist-fill" style="width:0%;' + fillStyle + '"></div><span class="dist-target" style="left:0%"></span></div><span class="dist-val mono">—</span></div>';
  }).join('') + (capped ? '<div class="dist-empty">' + esc(t('pg.moreVarsSim', { count: isoCountText(K - shown), total: isoCountText(K) })) + '</div>' : '') : '<div class="dist-empty">' + esc(t('pg.noVariablesYet')) + '</div>';
  const stageLabel = state.activePreset ? (state.activePreset.key === 'custom' ? (state.activePreset.name || t('preset.custom')) : t('preset.' + state.activePreset.key)) : t('stage.' + state.stage.kind);
  els.wheelCanvas.setAttribute('aria-label', state.hideCard ? t('pg.stageMystery')
    : K
      ? t('pg.stageNamed', { name: stageLabel, list: state.variables.slice(from, to).map((v, j) => shownName(v.name, from + j, true) + ' ' + theoShort(from + j)).join(', ') + (capped ? ', …' : '') })
      : t('pg.stageEmpty', { name: stageLabel }));
  state.wheelDirty = true;
}

/* Subtitle under the chart head in Sample Mean mode: the numeric mapping x_i behind E[X] (blind tests mask E[X]) */
function updateConvMeanNote(){
  const el = els.convMeanNote;
  if (!el) return;
  const K = state.variables.length;
  if (!state.convMean || !K){ el.hidden = true; el.textContent = ''; return; }
  const SHOWN = 6, fmt = x => isDyscalculia() ? fmtDec(x, 4) : String(+x.toFixed(4));
  const parts = [];
  for (let i = 0; i < Math.min(K, SHOWN); i++){
    const raw = shownName(String(state.variables[i].name || ('Var ' + (i + 1))), i, true);
    const valText = fmt(varValue(i));
    parts.push((raw.length > 14 ? raw.slice(0, 13) + '…' : raw) + ' = ' + (isDyscalculia() ? isoText(valText) : valText));
  }
  const ms = meanStats();
  const listing = parts.join(', ') + (K > SHOWN ? ' ' + t('pg.moreCount', { count: isoCountText(K - SHOWN) }) : '');
  const meanText = ms.ok ? (isDyscalculia() ? isoText(fmtDec(ms.mean, 3)) : ms.mean.toFixed(3)) : '—';
  el.textContent = t('pg.meanNote', { parts: listing }) +
    ' · E[X] = ' + (state.hideCard ? t('pg.meanHidden') : meanText);
  el.hidden = false;
  decorateMathDom(el);
}

export function renderData(){
  const n = state.total, K = state.variables.length, tw = totalWeight();
  const { from, to } = varWindow();
  els.statVars.textContent = isDyscalculia() ? fmtNum(K) : K;
  els.statTotal.textContent = countText(n);
  els.equalizeBtn.disabled = K === 0 || state.hideCard;
  els.normalizeBtn.disabled = K === 0 || tw <= 0 || state.hideCard;

  const dysMode = isDyscalculia();
  if (!K){
    const emptyKey = 'empty:' + (dysMode ? '1' : '0');
    if (resultsCache !== emptyKey){
      els.resultsBody.innerHTML = '<tr class="empty-row"><td colspan="6">' + esc(t('pg.noVarsAddPreset')) + '</td></tr>';
      resultsCache = emptyKey;
      resultsRows = [];
    }
  } else {
    let maxC = 1;
    for (let i = from; i < to; i++) if (state.counts[i] > maxC) maxC = state.counts[i];
    const canReuse = resultsCache && typeof resultsCache === 'object' && resultsCache.dys === dysMode &&
      resultsCache.K === K && resultsCache.from === from && resultsCache.to === to &&
      resultsCache.hideCard === state.hideCard && resultsCache.mysteryActive === state.mysteryActive && resultsRows.length === (to - from) &&
      resultsRows.every((r, j) => r.id === state.variables[from + j].id && r.tr.isConnected);
    if (canReuse){
      for (let j = 0, i = from; i < to; i++, j++){
        const v = state.variables[i], row = resultsRows[j];
        const cnt = state.counts[i];
        const theo = tw > 0 ? v.weight / tw * 100 : 0;
        const exp = n > 0 ? cnt / n * 100 : null;
        let bandTxt = '—', bandTitle = '', expCls = '';
        if (n > 0 && !state.hideCard){
          const bb = bandBounds(theo / 100, n);
          const lo = bb[0] * 100, hi = bb[1] * 100;
          bandTxt = dysMode ? fmtPct(lo, 1) + '–' + fmtPct(hi, 1) : lo.toFixed(1) + '–' + hi.toFixed(1);
          if (dysMode) bandTitle = fmtNaturalPct(lo, 1) + ' – ' + fmtNaturalPct(hi, 1);
          expCls = (exp >= lo - 1e-9 && exp <= hi + 1e-9) ? ' good' : ' warn';
        }
        const barW = (cnt / maxC * 100).toFixed(1);
        row.tr.classList.toggle('active', v.id === state.selected);
        row.bar.style.width = barW + '%';
        row.val.textContent = countText(cnt);
        row.frac.textContent = n > 0 ? fracText(cnt, n) : '—';
        row.exp.className = 'exp mono num-pill' + expCls;
        if (exp == null) row.exp.textContent = '—';
        else if (dysMode){
          const { main, nat } = splitNaturalPct(exp, 2);
          row.exp.textContent = '';
          const mainEl = document.createElement('span');
          mainEl.className = 'num-iso';
          mainEl.dir = 'ltr';
          mainEl.textContent = main;
          row.exp.appendChild(mainEl);
          if (nat){
            const natEl = document.createElement('span');
            natEl.className = 'dys-nat';
            natEl.textContent = nat;
            row.exp.appendChild(natEl);
          }
        } else row.exp.textContent = exp.toFixed(2) + '%';
        row.band.textContent = bandTxt;
        if (dysMode && bandTitle) row.band.title = bandTitle;
        else if (!dysMode && row.band.hasAttribute('title')) row.band.removeAttribute('title');
      }
    } else {
      let html = '';
      for (let i = from; i < to; i++){
        const v = state.variables[i], c = displayVarColor(v, i);
        const cnt = state.counts[i];
        const theo = tw > 0 ? v.weight / tw * 100 : 0;
        const exp = n > 0 ? cnt / n * 100 : null;
        let bandTxt = '—', bandTitle = '', expCls = '';
        if (n > 0 && !state.hideCard){
          const bb = bandBounds(theo / 100, n);
          const lo = bb[0] * 100, hi = bb[1] * 100;
          bandTxt = dysMode ? fmtPct(lo, 1) + '–' + fmtPct(hi, 1) : lo.toFixed(1) + '–' + hi.toFixed(1);
          if (dysMode) bandTitle = fmtNaturalPct(lo, 1) + ' – ' + fmtNaturalPct(hi, 1);
          expCls = (exp >= lo - 1e-9 && exp <= hi + 1e-9) ? ' good' : ' warn';
        }
        const barW = (cnt / maxC * 100).toFixed(1);
        const expCell = exp == null ? '—'
          : dysMode ? expCellHtml(exp, 2)
          : exp.toFixed(2) + '%';
        const theoCell = state.hideCard ? '—'
          : dysMode ? expCellHtml(theo, 2)
          : theo.toFixed(2) + '%';
        html += '<tr data-id="' + v.id + '" class="' + (v.id === state.selected ? 'active' : '') + '" title="' + esc(t('pg.clickToChart', { name: shownName(v.name, i, true) })) + '">' +
          '<td><span class="name-cell"><span class="dot" style="' + swatchFlat(v, i) + '"></span><span>' + esc(shownName(v.name, i, true)) + '</span></span></td>' +
          '<td class="num count-cell"><span class="countbar" style="width:' + barW + '%;background:' + rgba(c, state.mysteryActive ? .32 : .15) + '"></span><span class="countval mono num-pill">' + countText(cnt) + '</span></td>' +
          '<td class="num"><span class="frac mono num-pill">' + (n > 0 ? fracText(cnt, n) : '—') + '</span></td>' +
          '<td class="num"><span class="exp mono num-pill' + expCls + '">' + expCell + '</span></td>' +
          '<td class="num"><span class="theo mono num-pill">' + theoCell + '</span></td>' +
          '<td class="num"><span class="band mono num-pill"' + (bandTitle ? ' title="' + esc(bandTitle) + '"' : '') + '>' + bandTxt + '</span></td></tr>';
      }
      if (from > 0 || to < K) html += '<tr class="empty-row"><td colspan="6">' + esc(t('pg.showingVars', { from: isoCountText(from + 1), to: isoCountText(to), total: isoCountText(K) })) + '</td></tr>';
      els.resultsBody.innerHTML = html;
      resultsRows = Array.from(els.resultsBody.querySelectorAll('tr[data-id]')).map(tr => ({
        id: tr.dataset.id,
        tr,
        bar: tr.querySelector('.countbar'),
        val: tr.querySelector('.countval'),
        frac: tr.querySelector('.frac'),
        exp: tr.querySelector('.exp'),
        band: tr.querySelector('.band')
      }));
      resultsCache = { K, from, to, hideCard: state.hideCard, mysteryActive: state.mysteryActive, dys: dysMode };
    }
  }

  const theoArr = state.variables.map(v => tw > 0 ? v.weight / tw * 100 : 0);
  const expArr = state.variables.map((v, i) => n > 0 ? state.counts[i] / n * 100 : 0);
  const scaleMax = (state.hideCard ? Math.max(10, ...expArr) : Math.max(10, ...theoArr, ...expArr)) * 1.12;
  $$('.dist-row', els.distList).forEach(row => {
    const i = +row.dataset.i;
    row.classList.toggle('active', state.variables[i].id === state.selected);
    row.querySelector('.dist-fill').style.width = (expArr[i] / scaleMax * 100) + '%';
    const tgt = row.querySelector('.dist-target');
    tgt.style.display = state.hideCard ? 'none' : '';
    tgt.style.left = (theoArr[i] / scaleMax * 100) + '%';
    tgt.title = state.hideCard ? '' : t('pg.theoreticalPct', { pct: isDyscalculia() ? fmtPctNum(theoArr[i], 2) : theoArr[i].toFixed(2) });
    row.querySelector('.dist-val').textContent = n > 0 ? (isDyscalculia() ? fmtPct(expArr[i], 1) : expArr[i].toFixed(1) + '%') : '—';
  });

  $$('.lg-chip', els.legend).forEach(ch => ch.classList.toggle('active', ch.dataset.id === state.selected));
  const si = selIdx();
  const canOverlay = K >= 2;
  const meanMode = state.convMean;
  const overlay = state.convAll && canOverlay && !meanMode;
  const gapMode = state.convMode === 'gap' && !state.hideCard;
  els.convMeanBtn.setAttribute('aria-pressed', String(meanMode));
  els.convMeanBtn.classList.toggle('active', meanMode);
  els.convModeBtn.disabled = state.hideCard;
  els.convModeBtn.textContent = meanMode ? t('pg.gap') : t('pg.gapPp');
  els.convModeBtn.title = state.hideCard ? t('pg.convModeHiddenTitle') : meanMode ? t('pg.convModeMeanTitle') : t('pg.convModeTitle');
  els.convModeBtn.setAttribute('aria-pressed', String(gapMode));
  els.convModeBtn.classList.toggle('active', gapMode);
  els.convAllBtn.disabled = !canOverlay || meanMode;
  els.convAllBtn.title = meanMode ? t('pg.allMeanDisabledTitle') : canOverlay
    ? (K > RENDER_CAP ? t('pg.allOverlayPageTitle') : t('pg.allOverlayTitle', { k: isDyscalculia() ? fmtNum(K) : K }))
    : t('pg.allNeedTwoTitle');
  els.convAllBtn.setAttribute('aria-pressed', String(overlay));
  els.convAllBtn.classList.toggle('active', overlay);
  const ciDisabled = meanMode || (state.convMode === 'gap' && !state.hideCard) || (state.convAll && canOverlay);
  els.convCiBtn.disabled = ciDisabled;
  els.convCiBtn.title = ciDisabled ? t('pg.ciDisabledTitle') : t('pg.ciTitle');
  els.convCiBtn.setAttribute('aria-pressed', String(state.convCi && !ciDisabled));
  els.convCiBtn.classList.toggle('active', state.convCi && !ciDisabled);
  const convPrefix = gapMode ? t('pg.gapPp') : t('pg.convergenceTitle');
  if (si >= 0){
    els.convDot.style.display = '';
    els.convDot.style.background = meanMode ? (state.mysteryActive ? (state.theme === 'dark' ? '#e5e7eb' : '#14161a') : series()[3]) : displayVarColor(state.variables[si], si);
    els.convTitle.textContent = meanMode ? ((gapMode && meanStats().ok) ? t('pg.sampleMeanGap') : t('pg.sampleMean')) : overlay
      ? (K > RENDER_CAP ? t('pg.convTitleRange', { prefix: convPrefix, from: isoCountText(from + 1), to: isoCountText(to), k: isoCountText(K) }) : t('pg.convTitleAll', { prefix: convPrefix, k: isDyscalculia() ? isoText(fmtNum(K)) : K }))
      : t('pg.convTitleVar', { prefix: convPrefix, name: shownName(state.variables[si].name, si) });
  } else {
    els.convDot.style.display = 'none';
    els.convTitle.textContent = convPrefix;
  }

  els.gapPill.title = meanMode ? t('pg.gapPillMeanTitle') : t('pg.gapPillTip');
  if (state.hideCard){
    els.gapPill.title = t('pg.chancesHidden');
    els.gapPill.textContent = t('pg.gapDash');
    els.gapPill.className = 'pill';
  } else if (meanMode){
    const ms = meanStats();
    if (n > 0 && ms.ok){
      const gap = Math.abs(currentMean() - ms.mean);
      const inBandM = gap <= 1.96 * ms.sd / Math.sqrt(n) + 1e-9 * Math.max(1, Math.abs(ms.mean));
      els.gapPill.textContent = '|x̄ₙ − E[X]| ' + (isDyscalculia() ? isoText(fmtDec(gap, 3)) : gap.toFixed(3));
      els.gapPill.className = 'pill ' + (inBandM ? 'good' : 'warn');
    } else {
      els.gapPill.textContent = '|x̄ₙ − E[X]| —';
      els.gapPill.className = 'pill';
    }
  } else if (si >= 0 && n > 0){
    const gap = Math.abs(expArr[si] - theoArr[si]);
    const gb = bandBounds(theoArr[si] / 100, n);
    const gapIn = expArr[si] >= gb[0] * 100 - 1e-9 && expArr[si] <= gb[1] * 100 + 1e-9;
    els.gapPill.textContent = t('pg.gapValue', { gap: isDyscalculia() ? isoText(fmtDec(gap, 2)) : gap.toFixed(2) });
    els.gapPill.className = 'pill ' + (gapIn ? 'good' : 'warn');
  } else {
    els.gapPill.textContent = t('pg.gapDash');
    els.gapPill.className = 'pill';
  }

  let active = 0, inBand = 0, maxGap = -1, maxGapIdx = -1, sumGap = 0;
  for (let i = 0; i < K; i++){
    if (state.variables[i].weight <= 0) continue;
    active++;
    if (n > 0){
      const theo = theoArr[i], exp = expArr[i];
      const ib = bandBounds(theo / 100, n);
      const lo = ib[0] * 100, hi = ib[1] * 100;
      if (exp >= lo - 1e-9 && exp <= hi + 1e-9) inBand++;
      const gap = Math.abs(exp - theo);
      sumGap += gap;
      if (gap > maxGap){ maxGap = gap; maxGapIdx = i; }
    }
  }
  if (state.hideCard){
    els.insightsStatus.textContent = n > 0 ? t('pg.hidden') : t('pg.idle');
    els.insightsStatus.className = 'pill';
    els.insBand.textContent = '—';
    els.insMaxGap.textContent = '—';
    els.insMaxGapSub.textContent = t('pg.chancesHidden');
  } else if (n > 0 && active > 0){
    const ratio = inBand / active;
    if (n < 30){
      els.insightsStatus.textContent = t('pg.settling');
      els.insightsStatus.className = 'pill';
    } else if (ratio >= 0.9){
      els.insightsStatus.textContent = t('pg.converged');
      els.insightsStatus.className = 'pill good';
    } else {
      els.insightsStatus.textContent = t('pg.outlier');
      els.insightsStatus.className = 'pill warn';
    }
    els.insBand.textContent = isDyscalculia()
      ? isoText(fmtCountOutOf(inBand, active)) + ' · ' + isoText(fmtPct(Math.round(ratio * 100), 0))
      : inBand + ' / ' + active + ' · ' + Math.round(ratio * 100) + '%';
    els.insMaxGap.textContent = isDyscalculia() ? isoText(fmtDec(maxGap, 2)) + ' pp' : maxGap.toFixed(2) + ' pp';
    els.insMaxGapSub.textContent = maxGapIdx >= 0 ? t('pg.insAvg', { name: shownName(state.variables[maxGapIdx].name, maxGapIdx), avg: isDyscalculia() ? isoText(fmtDec(sumGap / active, 2)) : (sumGap / active).toFixed(2) }) : '—';
  } else {
    els.insightsStatus.textContent = t('pg.idle');
    els.insightsStatus.className = 'pill';
    els.insBand.textContent = '—';
    els.insMaxGap.textContent = '—';
    els.insMaxGapSub.textContent = '—';
  }
  const curS = state.curStreak, bestS = state.bestStreak;
  const streakHtml = (s) => (n > 0 && s.idx >= 0 && s.idx < K)
    ? (isDyscalculia()
      ? esc(shownName(state.variables[s.idx].name, s.idx)) + ' <span class="math-op">×</span> <span class="num-iso" dir="ltr">' + esc(fmtNum(s.len)) + '</span>'
      : esc(shownName(state.variables[s.idx].name, s.idx)) + ' ×' + esc(isoCountText(s.len)))
    : '—';
  els.insCurStreak.innerHTML = streakHtml(curS);
  els.insBestStreak.innerHTML = streakHtml(bestS);
  const recentKey = (n === 0 || !state.recent.length)
    ? 'empty'
    : state.selected + '|' + state.recent.join(',');
  if (recentKey !== lastRecentKey){
    lastRecentKey = recentKey;
    if (recentKey === 'empty'){
      els.insRecent.innerHTML = '<span class="ins-empty">—</span>';
    } else {
      let rHtml = '';
      for (let i = 0; i < state.recent.length; i++){
        const id = state.recent[i], idx = idxOf(id);
        if (idx < 0) continue;
        const c = displayVarColor(state.variables[idx], idx), nm = shownName(state.variables[idx].name, idx, true);
        const selLabel = esc(t('pg.selectVar', { name: nm }));
        const chipStyle = state.mysteryActive ? 'background:' + c + ';box-shadow:0 0 0 1px ' + displayVarBorder() : 'background:' + c;
        rHtml += '<button type="button" class="ins-chip' + (id === state.selected ? ' active' : '') + '" data-id="' + id + '" style="' + chipStyle + '" title="' + selLabel + '" aria-label="' + selLabel + '"></button>';
      }
      els.insRecent.innerHTML = rHtml || '<span class="ins-empty">—</span>';
    }
  }

  const canSpin = K > 0 && tw > 0 && !state.spinning;
  els.spinBtn.disabled = !canSpin;
  els.streamBtn.disabled = !!state.anim || K === 0 || tw <= 0;
  quickBtns.forEach(b => b.disabled = !canSpin);
  els.untilBtn.disabled = !canSpin;
  els.untilTarget.disabled = K === 0 || state.spinning;
  updateUntilCopy();
  els.resetBtn.disabled = state.spinning;
  els.exportCsv.disabled = n === 0 || state.spinning;
  els.exportJson.disabled = n === 0 || state.spinning;
  els.convPngBtn.disabled = state.total === 0 || !state.variables.length;
  els.stagePngBtn.disabled = !state.variables.length || state.spinning;
  const exportN = isDyscalculia() ? isoText(fmtNum(n)) : n;
  els.exportCsv.title = n === 0 ? t('pg.exportFirst', { verb: actionMeta().Verb }) : t('pg.downloadCsv', { n: exportN });
  els.exportJson.title = n === 0 ? t('pg.exportFirst', { verb: actionMeta().Verb }) : t('pg.downloadJson', { n: exportN });
  els.spinHint.hidden = !(K === 0 || tw <= 0);
  els.spinHint.textContent = K === 0 ? t('pg.hintAddVars', { verb: actionMeta().verb }) : t('pg.hintPositiveWeight');

  els.convCanvas.setAttribute('aria-label', meanMode ? t('pg.convAriaMean', { n: isoCountText(n), nouns: actionMeta().nouns }) : si >= 0
    ? t('pg.convAriaVar', { name: shownName(state.variables[si].name, si), n: isoCountText(n), nouns: actionMeta().nouns })
    : t('pg.convAriaNone'));

  updateConvMeanNote();
  if (stateHooks.updateConvOverlapNote) stateHooks.updateConvOverlapNote();
  drawConvergence();
  decorateMathDom(document.querySelector('main.app') || document);
}

export function updateStatusReady(){
  const m = actionMeta();
  if (state.variables.length === 0){
    els.wheelStatus.textContent = t('pg.hintAddVars', { verb: m.verb });
  } else if (totalWeight() <= 0){
    els.wheelStatus.textContent = t('pg.hintPositiveWeight');
  } else {
    els.wheelStatus.innerHTML = t('pg.ready',{verb:m.Verb,verbLower:m.verb,key:'<kbd>S</kbd>'}).replace('1–4','<kbd>1</kbd>–<kbd>4</kbd>');
  }
  decorateMathDom(els.wheelStatus);
}

export function showResult(){
  const lw = state.lastWinner;
  if (!lw){ updateStatusReady(); return; }
  const i = idxOf(lw.id);
  const c = i >= 0 ? displayVarColor(state.variables[i], i) : '#ffb020';
  const statusDot = state.mysteryActive ? 'background:' + c + ';box-shadow:0 0 0 1px ' + displayVarBorder() : 'background:' + c;
  const wonN = isDyscalculia() ? numIso(fmtNum(lw.n)) : nf.format(lw.n);
  els.wheelStatus.innerHTML = '<span class="dot" style="' + statusDot + '"></span><span>' + t('pg.landed',{name:esc(shownName(lw.name, i))}) + '</span><span class="mono muted">· ' + actionMeta().noun + ' #' + wonN + '</span>';
  decorateMathDom(els.wheelStatus);
}

export function setBusy(b){
  $$('[data-lock]').forEach(el => { el.disabled = b; });
  els.skipBtn.disabled = !state.anim;
  els.stagePngBtn.disabled = !state.variables.length || b;
  els.streamBtn.disabled = !!state.anim || !state.variables.length || totalWeight() <= 0;
  document.body.classList.toggle('spinning', b);
  document.body.classList.toggle('streaming', state.streaming);
  els.liveBadge.hidden = !b;
  els.spinProgress.style.visibility = b ? 'visible' : 'hidden';
  if (b && !state.streaming) els.spinLabel.textContent = actionMeta().prog + '…'; else if (stateHooks.updateSpinLabel) stateHooks.updateSpinLabel();
  if (!b){
    els.addBtn.disabled = state.variables.length >= MAX_VARS;
    els.clearBtn.disabled = state.variables.length === 0;
    els.equalizeBtn.disabled = state.variables.length === 0;
    els.normalizeBtn.disabled = state.variables.length === 0 || totalWeight() <= 0;
    els.untilBtn.disabled = !state.variables.length || totalWeight() <= 0;
    els.untilTarget.disabled = !state.variables.length;
    applyHideLocks();
  }
  updateVarPager(); /* on lock AND unlock: the data-lock sweep above would otherwise re-enable pagers sitting at a page boundary */
}

