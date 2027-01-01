import { clamp, rgba, mix, esc, reduced, RENDER_CAP, nf, DISPLAY, MONO, isDyscalculia, fmtNum, fmtDec, fmtPct, fmtNaturalPct, naturalPctParts, numIso, isoText } from './util.js';
import { bandBounds } from './stats.js';
import { state, els, batchState, themeColors, colorFor, selIdx, totalWeight, toast, ApiSync, syncVariablesPayload, displayVarName, displayVarColor, displayVarBorder } from './state.js';
import { AudioFX } from './audio.js';
import { t } from './i18n.js';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const outcomeName = (raw, idx, multi) => state.mysteryActive ? displayVarName(raw, idx, multi) : (OUTCOME_KEYS[String(raw || '').toLowerCase()] ? t(OUTCOME_KEYS[String(raw || '').toLowerCase()]) : raw);
const batchTooltipLabel = c => {
  const raw = c.dataset.type === 'line' ? t('pg.theoreticalP') : c.dataset.label;
  const prefix = String(raw || '').replace(/\s*:\s*$/, '').trim() + ': ';
  return prefix + (isDyscalculia() ? isoText(fmtNaturalPct(c.parsed.y, 1)) : c.parsed.y.toFixed(2) + '%');
};
const baseBatchYTick = v => v + '%';
const dysBatchYTick = v => fmtPct(v, 0);
function splitNaturalPct(v, digits){
  if (!isDyscalculia()) return { main: Number(v).toFixed(digits) + '%', nat: '' };
  return naturalPctParts(v, digits);
}
function syncDatasets(chart, next){
  const cur = chart.data.datasets;
  const compatible = Array.isArray(cur) && cur.length === next.length &&
    cur.every((ds, i) => (ds.type || 'bar') === (next[i].type || 'bar'));
  if (!compatible){ chart.data.datasets = next; return; }
  cur.forEach((ds, i) => {
    const src = next[i];
    if (Array.isArray(ds.data) && ds.data.length === src.data.length){
      for (let k = 0; k < src.data.length; k++) ds.data[k] = src.data[k];
    } else {
      ds.data = src.data;
    }
    for (const key of Object.keys(src)) if (key !== 'data') ds[key] = src[key];
    for (const key of ['borderDash', 'pointStyle']) if (!(key in src)) delete ds[key];
  });
}

let batchChart = null;
export function resizeBatchChart(){ if (batchChart) batchChart.resize(); }
async function apiPost(path, body){
  const r = await fetch(path, { method:'POST', headers:{'Content-Type':'application/json', ...ApiSync.headers()}, body:JSON.stringify(body) });
  if (!r.ok){ const j = await r.json().catch(() => null); const e = new Error((j && j.detail) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return r.json();
}
/* Client-side fallback (no backend): same payload shape as /api/batch. Uses Math.random(), never state.rng, so seeded sessions stay untouched.
   Time-sliced: yields to the event loop whenever a chunk exceeds ~12ms so the page never freezes; resolves null if `epoch` went stale (variables changed / batch cleared). */
async function runBatchLocal(M, N, epoch){
  const tw = totalWeight(), K = state.variables.length;
  const p = state.variables.map(v => v.weight / tw);
  const cum = new Array(K);
  let acc = 0;
  for (let i = 0; i < K; i++){ acc += p[i]; cum[i] = acc; }
  const trials = [];
  const total = M * N;
  let done = 0, sliceStart = performance.now();
  for (let trial = 0; trial < M; trial++){
    const counts = new Array(K).fill(0);
    for (let s = 0; s < N; s++){
      const u = Math.random() * acc;
      let lo = 0, hi = K - 1;
      while (lo < hi){ const m = (lo + hi) >> 1; if (cum[m] > u) hi = m; else lo = m + 1; }
      counts[lo]++;
      done++;
      if ((done & 1023) === 0 && performance.now() - sliceStart > 12){
        els.batchRun.textContent = t('pg.runningPct', { pct: Math.min(99, Math.floor(done / total * 100)) });
        await new Promise(r => setTimeout(r, 0));
        if (epoch !== batchState.epoch) return null;
        sliceStart = performance.now();
      }
    }
    trials.push({ index: trial + 1, counts, frequencies: counts.map(c => c / N) });
  }
  if (epoch !== batchState.epoch) return null;
  return { names: state.variables.map(v => v.name || 'Var'), p, trials, trial_count: M, spins_per_trial: N };
}
export function updateBatchClear(){
  els.batchClear.disabled = !batchState.data || batchState.busy;
  els.batchPngBtn.disabled = !batchState.data || batchState.busy || els.batchCanvas.parentNode.hidden;
  els.batchCsvBtn.disabled = !batchState.data || batchState.busy;
  els.batchJsonBtn.disabled = !batchState.data || batchState.busy;
}
export function setBatchBusy(b){
  batchState.busy = b;
  els.batchRun.disabled = b;
  els.batchRun.innerHTML = b ? t('common.running') : t('pg.runBatch')+' <kbd>B</kbd>';
  updateBatchClear();
}
/* Drops batch results only (never session counts, history or variables). Bumping batchState.epoch also discards any batch still in flight. */
export function clearBatch(notify = false){
  batchState.epoch++;
  batchState.data = null;
  els.batchBody.hidden = true;
  els.batchToggle.hidden = true;
  els.batchToggle.textContent = t('settings.hide');
  els.batchToggle.setAttribute('aria-expanded', 'true');
  updateBatchClear();
  if (notify) toast(t('pg.toast.batchCleared'), { type: 'info' });
}
export function renderBatch(d){
  const C = themeColors();
  const dys = isDyscalculia();
  const KL = d.names.length;
  const from = Math.min(state.varOffset, Math.floor(Math.max(0, KL - 1) / RENDER_CAP) * RENDER_CAP);
  const to = Math.min(KL, from + RENDER_CAP);
  const names = d.names.slice(from, to).map((nm, j) => outcomeName(nm, from + j, true));
  const p = d.p.slice(from, to).map(x => x * 100);
  const freqs = d.trials.map(t => t.frequencies.slice(from, to).map(f => f * 100));
  const M = freqs.length;
  const mystery = state.mysteryActive === true;
  const maskCol = displayVarColor(null, 0);
  const ramp = i => mystery ? maskCol : mix(C.series[0], C.series[1], M > 1 ? i / (M - 1) : 0);
  const barBorder = mystery ? displayVarBorder() : '';
  let wide = 0, wideName = names[0] || '';
  names.forEach((nm, j) => {
    const col = freqs.map(f => f[j]);
    const sp = Math.max(...col) - Math.min(...col);
    if (sp > wide){ wide = sp; wideName = nm; }
  });
  const selName = state.variables[selIdx()]?.name;
  const hitIdx = Math.max(0, d.names.indexOf(selName));
  const p0 = d.p[hitIdx] || 0;
  const bb0 = bandBounds(p0, d.spins_per_trial);
  const hits = d.trials.filter(t => {
    const e = t.frequencies[hitIdx] * 100; /* same % scale and 1e-9 tolerance as the results table */
    return e >= bb0[0] * 100 - 1e-9 && e <= bb0[1] * 100 + 1e-9;
  }).length;
  const MText = dys ? fmtNum(M) : String(M);
  const spinsText = dys ? fmtNum(d.spins_per_trial) : nf.format(d.spins_per_trial);
  const wideText = dys ? fmtDec(wide, 2) : wide.toFixed(2);
  els.batchLegend.innerHTML =
    '<span class="batch-key"><span class="batch-ramp"></span>'+esc(t('pg.trials'))+' 1–' + MText + '</span>' +
    (state.hideCard ? '' : '<span class="batch-key"><span class="batch-p"></span>'+esc(t('pg.theoreticalP'))+'</span>') +
    '<div class="spacer"></div><span class="pill">' + MText + ' × ' + spinsText +
    ' · ' + esc(t('pg.batchWidest', { wide: wideText, name: wideName })) +
    (state.hideCard ? '' : ' · ' + esc(t('pg.batchInBand', { hits: dys ? fmtNum(hits) : hits, m: MText, name: outcomeName(d.names[hitIdx] || '', hitIdx, true) }))) +
    (KL > to - from ? ' · ' + esc(t('pg.batchShowing', { shown: dys ? fmtNum(to - from) : to - from, total: dys ? fmtNum(KL) : nf.format(KL) })) : '') + '</span>';
  els.batchCanvas.setAttribute('aria-label', t('pg.batchAria', { m: MText, vars: dys ? fmtNum(names.length) : names.length }));

  if (!window.Chart){
    els.batchCanvas.parentNode.hidden = true;
    els.batchFallback.hidden = false;
    const caption = esc(t('pg.batchTableCaption'));
    const wrapOpen = '<p class="chart-note" style="margin:0 0 8px;font-size:11px;color:var(--muted)">' + esc(t('pg.batchFallback')) + '</p>' +
      '<p class="chart-note batch-scroll-hint" style="margin:0 0 8px;font-size:11px;color:var(--muted)">' + esc(t('pg.swipeHint')) + '</p>' +
      '<div class="batch-table-scroll" role="region" tabindex="0" aria-label="' + caption + '">';
    const wrapClose = '</div>';
    const head = '<caption class="sr-only">' + caption + '</caption><thead><tr><th scope="col">' + esc(t('pg.batchTrial')) + '</th>' +
      names.map(nm => '<th scope="col" class="num">' + esc(nm) + '</th>').join('') + '</tr></thead><tbody>';
    if (!dys){
      els.batchFallback.innerHTML = wrapOpen + '<table>' + head +
        freqs.map((f, i) => '<tr><th scope="row">#' + (i + 1) + '</th>' + f.map(x => '<td class="num mono">' + x.toFixed(2) + '%</td>').join('') + '</tr>').join('') +
        (state.hideCard ? '' : '<tr class="active"><th scope="row"><b>' + esc(t('pg.theoreticalP')) + '</b></th>' + p.map(x => '<td class="num mono">' + x.toFixed(2) + '%</td>').join('') + '</tr>') +
        '</tbody></table>' + wrapClose;
    } else {
      const pctCell = x => {
        const { main, nat } = splitNaturalPct(x, 2);
        return '<td class="num mono">' + numIso(esc(main)) + (nat ? '<span class="dys-nat">' + esc(nat) + '</span>' : '') + '</td>';
      };
      els.batchFallback.innerHTML = wrapOpen + '<table>' + head +
        freqs.map((f, i) => '<tr><th scope="row">' + numIso('#' + esc(fmtNum(i + 1))) + '</th>' + f.map(pctCell).join('') + '</tr>').join('') +
        (state.hideCard ? '' : '<tr class="active"><th scope="row"><b>' + esc(t('pg.theoreticalP')) + '</b></th>' + p.map(pctCell).join('') + '</tr>') +
        '</tbody></table>' + wrapClose;
    }
    updateBatchClear();
    return;
  }
  els.batchFallback.hidden = true;
  els.batchCanvas.parentNode.hidden = false;
  const datasets = freqs.map((f, i) => {
    const ds = {
      label: t('pg.batchTrialN', { n: dys ? fmtNum(i + 1) : i + 1 }), data: f,
      backgroundColor: mystery ? rgba(maskCol, .85) : rgba(ramp(i), .55),
      borderColor: mystery ? barBorder : rgba(ramp(i), .95),
      borderWidth: mystery ? 1.5 : 1, borderRadius: 3, categoryPercentage: .84, barPercentage: .94, order: 2
    };
    if (dys) ds.pointStyle = 'circle';
    return ds;
  });
  if (!state.hideCard){
    const badgeTxt = t('dys.badge.target');
    const targetLabel = dys && badgeTxt && badgeTxt !== 'dys.badge.target'
      ? t('pg.theoreticalP') + ' · ' + badgeTxt
      : t('pg.theoreticalP');
    const ds = {
      type: 'line', label: targetLabel, data: p, showLine: false,
      pointStyle: 'rectRot', pointRadius: 7, pointHoverRadius: 9,
      backgroundColor: C.pointer, borderColor: C.surface, borderWidth: 2, order: 1
    };
    if (dys){
      ds.showLine = true;
      ds.borderDash = [6, 4];
      ds.borderWidth = 2.5;
    }
    datasets.push(ds);
  }
  let yMax = 0;
  for (const f of freqs) for (const x of f) if (x > yMax) yMax = x;
  if (!state.hideCard) for (const x of p) if (x > yMax) yMax = x;
  const animDur = reduced ? 0 : (M * names.length > 2000 ? 0 : 450);
  if (batchChart){
    /* Update the live chart in place — no teardown/rebuild on every run or theme switch. */
    batchChart.data.labels = names;
    syncDatasets(batchChart, datasets);
    const o = batchChart.options;
    o.animation.duration = animDur;
    o.plugins.tooltip.backgroundColor = C.surface;
    o.plugins.tooltip.titleColor = C.ink;
    o.plugins.tooltip.bodyColor = C.muted;
    o.plugins.tooltip.borderColor = C.ring;
    o.scales.x.border.color = C.grid;
    o.scales.x.ticks.color = C.muted;
    o.scales.y.grid.color = C.grid;
    o.scales.y.ticks.color = C.muted;
    o.scales.y.suggestedMax = yMax * 1.18;
    o.scales.y.ticks.callback = dys ? dysBatchYTick : baseBatchYTick;
    if (dys){
      o.scales.x.ticks.autoSkip = true;
      o.scales.x.ticks.autoSkipPadding = 6;
      o.scales.x.ticks.maxRotation = 0;
      o.scales.y.ticks.maxTicksLimit = 4;
      o.scales.y.ticks.precision = 0;
    } else {
      delete o.scales.x.ticks.autoSkip;
      delete o.scales.x.ticks.autoSkipPadding;
      delete o.scales.x.ticks.maxRotation;
      delete o.scales.y.ticks.maxTicksLimit;
      delete o.scales.y.ticks.precision;
    }
    batchChart.update();
    updateBatchClear();
    return;
  }
  const xTicks = { color: C.muted, font: { family: DISPLAY, size: 11 } };
  const yTicks = { color: C.muted, font: { family: MONO, size: 10 }, callback: dys ? dysBatchYTick : baseBatchYTick };
  if (dys){
    xTicks.autoSkip = true; xTicks.autoSkipPadding = 6; xTicks.maxRotation = 0;
    yTicks.maxTicksLimit = 4; yTicks.precision = 0;
  }
  batchChart = new Chart(els.batchCanvas, {
    type: 'bar',
    data: { labels: names, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      animation: { duration: animDur },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: C.surface, titleColor: C.ink, bodyColor: C.muted,
          borderColor: C.ring, borderWidth: 1, padding: 9, displayColors: true,
          callbacks: { label: batchTooltipLabel }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { color: C.grid }, ticks: xTicks },
        y: {
          beginAtZero: true, suggestedMax: yMax * 1.18,
          grid: { color: C.grid }, border: { display: false },
          ticks: yTicks
        }
      }
    }
  });
  updateBatchClear();
}
export async function runBatch(){
  if (batchState.busy) return;
  if (!state.variables.length || totalWeight() <= 0){ toast(t('pg.toast.needVarsPositive'), { type: 'warn' }); return; }
  const M = clamp(Math.round(parseFloat(els.batchTrials.value) || 5), 1, 50);
  const N = clamp(Math.round(parseFloat(els.batchSpins.value) || 10000), 1, 100000);
  els.batchTrials.value = M; els.batchSpins.value = N;
  const epoch = batchState.epoch;
  setBatchBusy(true);
  try {
    /* Prefer the server (publish the active set, then run trials against copies); fall back to local JS on file:, network errors, 404 or 405. */
    let d = null;
    if (ApiSync.available()){
      try {
        d = await apiPost('/api/batch', { trials: M, spins_per_trial: N, variables: syncVariablesPayload().variables });
      } catch(err){
        if (err.status && err.status !== 404 && err.status !== 405) throw err;
      }
    }
    if (!d){
      if (M * N > 100000) await new Promise(r => requestAnimationFrame(r)); /* let "Running…" paint before the sync loop */
      d = await runBatchLocal(M, N, epoch);
      if (d === null){ /* aborted mid-run: variables changed or the batch was cleared */
        toast(t('pg.toast.batchStale'), { type: 'warn', duration: 4500 });
        return;
      }
    }
    if (!window.Chart && document.readyState !== 'complete')
      await new Promise(res => window.addEventListener('load', res, { once: true }));
    if (epoch !== batchState.epoch){
      toast(t('pg.toast.batchStale'), { type: 'warn', duration: 4500 });
      return;
    }
    batchState.data = d;
    renderBatch(d);
    els.batchBody.hidden = false;
    els.batchToggle.hidden = false;
    els.batchToggle.textContent = t('settings.hide');
    els.batchToggle.setAttribute('aria-expanded', 'true');
    toast(t('pg.toast.batchDone', { m: M, n: nf.format(N) }), { type: 'success' });
    if (state.sound) AudioFX.completeTone(true);
  } catch(err){
    toast(t('pg.toast.batchFailed', { error: err.message }), { type: 'warn', duration: 6000 });
  } finally {
    setBatchBusy(false);
  }
}
