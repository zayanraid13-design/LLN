import { TAU, DICE_TILT, clamp, nf, reduced, MAX_CUSTOM } from './util.js';
import { makeRng } from './rng.js';
import { bandBounds } from './stats.js';
import {
  state, untilState, syncState, ApiSync, totalWeight, toast, idxOf, selIdx,
  pushHistory, computeSegments, displayVarColor, actionMeta, els, displayVarName
} from './state.js';
import { drawStage, spawnParticles, updateParticles } from './stage.js';
import { drawConvergence } from './charts.js';
import { t } from './i18n.js';
const OUTCOME_KEYS = { heads:'outcome.heads', tails:'outcome.tails', red:'outcome.red', amber:'outcome.amber', green:'outcome.green', win:'outcome.win', lose:'outcome.lose', miss:'outcome.miss', hit:'outcome.hit', 'face 1':'outcome.face1', 'face 2':'outcome.face2', 'face 3':'outcome.face3', 'face 4':'outcome.face4', 'face 5':'outcome.face5', 'face 6':'outcome.face6' };
const outcomeName = (raw, idx, multi) => state.mysteryActive ? displayVarName(raw, idx, multi) : (OUTCOME_KEYS[String(raw || '').toLowerCase()] ? t(OUTCOME_KEYS[String(raw || '').toLowerCase()]) : raw);
import { AudioFX, chime } from './audio.js';
import { renderData, showResult, setBusy, updateStatusReady, updateUntilCopy, updateActionCopy } from './render.js';
let lastT = performance.now(), lastData = 0;
export function buildPicker(rng = state.rng){
  /* Cumulative-weight table + binary search: identical outcome order to a linear scan, O(log K) per spin. `rng` defaults to the live session RNG; Simulate-until passes a private copy. */
  const cum = [], pos = [];
  let acc = 0;
  state.variables.forEach((v, i) => {
    if (v.weight > 0){ acc += v.weight; cum.push(acc); pos.push(i); }
  });
  return () => {
    const u = rng.next() * acc;
    let lo = 0, hi = cum.length;
    while (lo < hi){ const m = (lo + hi) >> 1; if (cum[m] > u) hi = m; else lo = m + 1; }
    return pos[lo < pos.length ? lo : pos.length - 1];
  };
}

export function applyOutcomes(outcomes, from, to){
  const cur = state.curStreak, best = state.bestStreak;
  for (let i = from; i < to; i++){
    const idx = outcomes[i];
    state.counts[idx]++;
    state.total++;
    if (idx === cur.idx){
      cur.len++;
    } else {
      cur.idx = idx;
      cur.len = 1;
    }
    if (cur.len > best.len){
      best.idx = cur.idx;
      best.len = cur.len;
    }
    if (state.total >= state.nextSample){
      pushHistory();
      state.nextSample = state.total < 20 ? state.total + 1 : Math.ceil(state.total * 1.22);
    }
  }
  if (to > from){
    const tail = outcomes.slice(Math.max(from, to - 12), to);
    for (let i = 0; i < tail.length; i++){
      const v = state.variables[tail[i]];
      if (v) state.recent.push(v.id);
    }
    if (state.recent.length > 12) state.recent = state.recent.slice(-12);
  }
}

export function startSpin(batch, btn){
  if (state.spinning || untilState.busy) return;
  if (!state.variables.length || totalWeight() <= 0){
    toast(t('pg.toast.needVarsPositive'), { type: 'warn' });
    return;
  }
  syncState.localDirty = true;
  if (state.seedInput.trim()){
    const rng = makeRng(state.effectiveSeed);
    rng.a = state.rng.a;
    const pick = buildPicker(rng);
    const outcomes = new Array(batch);
    for (let i = 0; i < batch; i++) outcomes[i] = pick();
    const nextRngA = rng.a;
    if (!ApiSync.available()){
      startOutcomes(outcomes, btn, null, null, nextRngA);
      return;
    }
    const added_counts = new Array(state.variables.length).fill(0);
    for (let i = 0; i < batch - 1; i++) added_counts[outcomes[i]]++;
    const winner_index = outcomes[batch - 1];
    startSpinServer(batch, btn, { outcomes, added_counts, winner_index, nextRngA });
    return;
  }
  if (ApiSync.available()) startSpinServer(batch, btn);
  else startSpinLocal(batch, btn);
}

export function startSpinLocal(batch, btn){
  const pick = buildPicker();
  const outcomes = new Array(batch);
  for (let i = 0; i < batch; i++) outcomes[i] = pick();
  startOutcomes(outcomes, btn);
}

export async function startSpinServer(batch, btn, precomputed = null){
  const epoch = ++untilState.epoch; /* same cancel token as Simulate-until: reset/restore/structural changes bump it */
  let timedOut = false;
  let timeoutId;
  let plan = null;
  untilState.busy = true; /* re-entry guard shared with Simulate-until / Live stream */
  setBusy(true);
  els.spinProgress.textContent = t('pg.waitServer');
  try {
    plan = await Promise.race([
      ApiSync.planSpin(batch, () => epoch === untilState.epoch && !timedOut, null, precomputed), /* phase 1: server draws the spin but does not commit it */
      new Promise(resolve => { timeoutId = setTimeout(() => { timedOut = true; resolve(null); }, 2000); })
    ]);
  } catch(e){
    plan = null;
  } finally {
    clearTimeout(timeoutId);
    timedOut = true;
    untilState.busy = false;
    updateUntilCopy();
    setBusy(false);
  }
  if (epoch !== untilState.epoch){ ApiSync.cancelSpin(); toast(t('pg.toast.spinCancelled'), { type: 'info' }); return; }
  if (plan) startOutcomes(plan.outcomes, btn, null, plan.token, precomputed ? precomputed.nextRngA : null); /* phase 2 (commit) runs in finishSpin() or the skipAll branch */
  else {
    if (precomputed) startOutcomes(precomputed.outcomes, btn, null, null, precomputed.nextRngA);
    else startSpinLocal(batch, btn); /* server unavailable or out of step: local rng.js spin */
  }
}

export function startOutcomes(outcomes, btn, onDone, pendingToken, nextRngA = null){
  if (nextRngA != null) state.rng.a = nextRngA;
  const batch = outcomes.length;
  const winner = outcomes[batch - 1];
  const kind = state.stage.kind;
  let from = state.wheelAngle, to = from, lamp = 0;

  if (kind === 'coin'){
    const face = state.stage.coin[winner];
    const cur = Math.round(from / Math.PI);
    from = cur * Math.PI;
    let H = reduced ? 2 : (batch >= 1000 ? 16 : batch >= 100 ? 14 : batch >= 10 ? 12 : 9);
    const need = ((face - (cur % 2)) % 2 + 2) % 2;
    if (H % 2 !== need) H++;
    to = from + H * Math.PI;
  } else if (kind === 'dice'){
    const revs = reduced ? 0 : (batch >= 1000 ? 8 : batch >= 100 ? 6 : batch >= 10 ? 5 : 4);
    const k2 = Math.ceil((from + revs * TAU - DICE_TILT) / TAU);
    to = DICE_TILT + k2 * TAU;
  } else if (kind === 'traffic'){
    lamp = state.stage.lamp[winner];
    let S = reduced ? 4 : (batch >= 1000 ? 26 : batch >= 100 ? 20 : batch >= 10 ? 16 : 11);
    while (S % 3 !== lamp) S++;
    from = 0; to = S;
  } else {
    const segs = computeSegments();
    const seg = segs.find(s => s.idx === winner);
    const phi = seg.start + (seg.end - seg.start) * (0.18 + 0.64 * Math.random());
    const revs = reduced ? 0 : (batch >= 1000 ? 9 : batch >= 100 ? 7 : batch >= 10 ? 6 : 4);
    const base = -phi;
    const k2 = Math.ceil((state.wheelAngle + revs * TAU - base) / TAU);
    to = base + k2 * TAU;
  }
  if (state.skipAll){
    applyOutcomes(outcomes, 0, batch);
    if (pendingToken) ApiSync.commitSpin(pendingToken); /* skipAll never reaches finishSpin(): commit the server spin here */
    if (!state.history.length || state.history[state.history.length - 1].n !== state.total) pushHistory();
    if (kind === 'coin') state.wheelAngle = state.stage.coin[winner] * Math.PI;
    else if (kind === 'dice') state.wheelAngle = DICE_TILT;
    else if (kind === 'traffic') state.wheelAngle = lamp;
    else state.wheelAngle = ((to % TAU) + TAU) % TAU;
    const wv = state.variables[winner];
    state.lastWinner = { id: wv.id, name: wv.name || 'Var', n: state.total };
    state.pulse = 1; state.chartPulse = 1.2; state.wobble = 0.6;
    if (!reduced) spawnParticles(displayVarColor(state.variables[winner], winner));
    renderData();
    showResult();
    const tr = els.resultsBody.querySelector('tr[data-id="' + wv.id + '"]');
    if (tr) tr.classList.add('flash');
    if (state.sound) chime(winner, 1);
    if (onDone) onDone();
    return;
  }
  const dur = reduced ? 260 : (batch >= 1000 ? 2600 : batch >= 100 ? 2000 : batch >= 10 ? 1500 : 2100);
  state.anim = {
    t0: performance.now(), dur, from, to, outcomes, applied: 0, batch, winner,
    kind, e: 0, lamp,
    btn: btn && btn !== els.spinBtn ? btn : null,
    onDone: onDone || null,
    pendingToken: pendingToken || null /* uncommitted server spin; committed in finishSpin() */
  };
  state.spinning = true;
  setBusy(true);
  if (state.anim.btn) state.anim.btn.classList.add('running');
  els.spinProgress.textContent = t('pg.progressApplied', { batch, applied: 0, total: nf.format(batch) });
}

export async function runSpinUntil(){
  if (untilState.busy || state.spinning || !state.variables.length || totalWeight() <= 0) return;
  syncState.localDirty = true;
  const band = els.untilMode.value === 'band';
  let met = false, k = 0, hits = 0, name = '', ti = -1;
  if (!band){
    k = clamp(Math.round(parseFloat(els.untilHits.value) || 1), 1, MAX_CUSTOM);
    els.untilHits.value = k;
    ti = idxOf(els.untilTarget.value);
    if (ti < 0) ti = selIdx();
    if (ti < 0 || state.variables[ti].weight <= 0){
      toast(t('pg.toast.zeroWeight'), { type: 'warn' });
      return;
    }
    name = outcomeName(state.variables[ti].name || 'Var');
  }
  /* Precompute on a PRIVATE copy of the session RNG, time-sliced so the page stays responsive. state.rng only advances (below) if the run finishes uncancelled. */
  const epoch = ++untilState.epoch;
  const rng = makeRng(state.effectiveSeed);
  rng.a = state.rng.a;
  const outcomes = [];
  let ready = false;
  untilState.busy = true;
  setBusy(true); /* locks data-lock controls; #skipBtn stays disabled until startOutcomes() creates an animation */
  els.untilBtnLabel.textContent = t('common.computing');
  els.spinProgress.textContent = t('pg.precomputing');
  try {
    const pick = buildPicker(rng);
    let sliceStart = performance.now();
    const tick = async n => {
      /* returns false when the run was cancelled while yielding */
      if ((n & 63) !== 0 || performance.now() - sliceStart <= 12) return true;
      els.spinProgress.textContent = t('pg.precomputingN', { n: nf.format(n), noun: actionMeta().nouns });
      await new Promise(r => setTimeout(r, 0));
      sliceStart = performance.now();
      return epoch === untilState.epoch;
    };
    if (band){
      const tw = totalWeight();
      const active = [], p = [];
      state.variables.forEach((v, i) => { if (v.weight > 0){ active.push(i); p.push(v.weight / tw); } });
      const A = active.length;
      const stride = A > 200 ? Math.max(1, Math.floor(A / 20)) : 1; /* exact (stride 1) for up to 200 active variables */
      const simCounts = state.counts.slice();
      let simTotal = state.total, lastBad = 0;
      const okAt = j => {
        const b = bandBounds(p[j], simTotal), e = simCounts[active[j]] / simTotal * 100; /* same % scale and 1e-9 tolerance as renderData() */
        return e >= b[0] * 100 - 1e-9 && e <= b[1] * 100 + 1e-9;
      };
      const inBand = () => {
        if (!okAt(lastBad)) return false; /* most recent offender first: cheap early exit */
        for (let j = 0; j < A; j++){ if (!okAt(j)){ lastBad = j; return false; } }
        return true;
      };
      for (let n = 1; n <= MAX_CUSTOM; n++){
        const idx = pick();
        outcomes.push(idx);
        simCounts[idx]++;
        simTotal++;
        if (simTotal >= 30 && (n % stride === 0 || n === MAX_CUSTOM) && inBand()){ met = true; break; }
        if ((n & 63) === 0 && !(await tick(n))) break;
      }
    } else {
      for (let n = 0; n < MAX_CUSTOM; n++){
        const idx = pick();
        outcomes.push(idx);
        if (idx === ti && ++hits === k){ met = true; break; }
        if (((n + 1) & 63) === 0 && !(await tick(n + 1))) break;
      }
    }
    ready = epoch === untilState.epoch && !state.spinning && !state.streaming;
  } finally {
    /* always restore the UI, on success, cancel or error, before (possibly) handing off to startOutcomes() */
    untilState.busy = false;
    updateUntilCopy();
    if (!state.spinning) setBusy(false);
  }
  if (!ready){
    if (epoch !== untilState.epoch) toast(t('pg.toast.simCancelled'), { type: 'info' });
    return; /* state.rng untouched */
  }
  state.rng.a = rng.a; /* valid, non-cancelled run: commit the RNG advance exactly once */
  const n = outcomes.length;
  startOutcomes(outcomes, els.untilBtn, () => {
    const m = actionMeta();
    const cnt = nf.format(n) + ' ' + (n === 1 ? m.noun : m.nouns);
    if (band){
      if (met) toast(t('pg.toast.bandMet', { count: cnt }), { type: 'success' });
      else toast(t('pg.toast.bandCap', { cap: nf.format(MAX_CUSTOM), count: cnt }), { type: 'warn' });
    } else if (met){
      toast(t('pg.toast.hitMet', { name, k: nf.format(k), count: cnt }), { type: 'success' });
    } else {
      toast(t('pg.toast.hitCap', { cap: nf.format(MAX_CUSTOM), count: cnt, name, hits: nf.format(hits), k: nf.format(k) }), { type: 'warn' });
    }
    if (state.sound) AudioFX.completeTone(met);
  });
}

export function startStream(){
  if (state.spinning || untilState.busy || state.streaming || !state.variables.length || totalWeight() <= 0) return;
  syncState.localDirty = true;
  state.streamPicker = buildPicker();
  state.streaming = true;
  state.spinning = true;
  state.streamLast = 0;
  els.streamBtn.classList.add('active');
  els.streamBtn.setAttribute('aria-pressed', 'true');
  els.streamLabel.textContent = t('pg.stopStream');
  setBusy(true);
  els.liveBadgeText.textContent = t('pg.badgeStreaming');
}

export function stopStream(){
  if (!state.streaming) return;
  state.streaming = false;
  state.spinning = false;
  state.streamPicker = null;
  if (!state.history.length || state.history[state.history.length - 1].n !== state.total) pushHistory();
  els.streamBtn.classList.remove('active');
  els.streamBtn.setAttribute('aria-pressed', 'false');
  els.streamLabel.textContent = t('mc.stream');
  updateActionCopy();
  setBusy(false);
  renderData();
  showResult();
}

export function finishSpin(a){
  if (a.kind === 'dice') state.wheelAngle = DICE_TILT;
  else if (a.kind === 'traffic') state.wheelAngle = a.lamp;
  else state.wheelAngle = ((a.to % TAU) + TAU) % TAU;
  state.anim = null;
  state.spinning = false;
  if (a.pendingToken){ const tk = a.pendingToken; a.pendingToken = null; ApiSync.commitSpin(tk); } /* server stats mutate only now that the animation is done */
  if (a.btn) a.btn.classList.remove('running');
  if (!state.history.length || state.history[state.history.length - 1].n !== state.total) pushHistory();
  const wv = state.variables[a.winner];
  state.lastWinner = { id: wv.id, name: wv.name || 'Var', n: state.total };
  state.pulse = 1; state.chartPulse = 1.2; state.wobble = 1;
  if (!reduced) spawnParticles(displayVarColor(state.variables[a.winner], a.winner));
  setBusy(false);
  renderData();
  showResult();
  const tr = els.resultsBody.querySelector('tr[data-id="' + wv.id + '"]');
  if (tr) tr.classList.add('flash');
  if (state.sound) chime(a.winner, 1);
  if (a.onDone) a.onDone();
}

export function skipCurrentSpin(){
  const a = state.anim;
  if (!a) return;
  if (a.applied < a.batch){ applyOutcomes(a.outcomes, a.applied, a.batch); a.applied = a.batch; }
  finishSpin(a);
}

export function loop(now){
  requestAnimationFrame(loop);
  const dt = clamp((now - lastT) / 1000, 0, 0.05);
  lastT = now;
  if (state.anim){
    const a = state.anim;
    const prog = clamp((now - a.t0) / a.dur, 0, 1);
    const e = 1 - Math.pow(1 - prog, 4);
    a.e = e;
    state.wheelAngle = a.from + (a.to - a.from) * e;
    const stepSize = a.kind === 'traffic' ? 1 : (a.kind === 'coin' ? Math.PI : TAU / Math.max(4, Math.min(16, state.variables.length || 8)));
    const curStep = Math.floor(state.wheelAngle / stepSize);
    if (a.lastStep !== curStep){
      a.lastStep = curStep;
      if (state.sound && prog < 0.98) AudioFX.stepTick(a.kind, 1 - prog);
    }
    const target = Math.min(a.batch, Math.floor(e * a.batch));
    if (target > a.applied){
      applyOutcomes(a.outcomes, a.applied, target);
      a.applied = target;
      els.spinProgress.textContent = t('pg.progressApplied', { batch: a.batch, applied: nf.format(a.applied), total: nf.format(a.batch) });
      if (now - lastData > (state.variables.length > 200 ? 500 : 90) && prog < 1){ lastData = now; renderData(); }
    }
    if (prog >= 1) finishSpin(a);
  } else if (state.streaming){
    if (state.stage.kind === 'wheel') state.wheelAngle = (state.wheelAngle + dt * 5) % TAU;
    const many = state.variables.length > 200;
    let batch, interval;
    if (state.total < 25){ batch = 1; interval = 170; }
    else if (state.total < 250){ batch = 5; interval = 80; }
    else if (state.total < 2500){ batch = 40; interval = many ? 180 : 60; }
    else { batch = 250; interval = many ? 220 : 60; }
    if (now - state.streamLast >= interval){
      state.streamLast = now;
      const outcomes = new Array(batch);
      for (let i = 0; i < batch; i++) outcomes[i] = state.streamPicker();
      applyOutcomes(outcomes, 0, batch);
      const w = outcomes[batch - 1];
      const wv = state.variables[w];
      state.lastWinner = { id: wv.id, name: wv.name || 'Var', n: state.total };
      const kind = state.stage.kind;
      if (kind === 'coin') state.wheelAngle = state.stage.coin[w] * Math.PI;
      else if (kind === 'dice') state.wheelAngle = DICE_TILT;
      else if (kind === 'traffic') state.wheelAngle = state.stage.lamp[w];
      state.pulse = 0.6; state.chartPulse = 0.6;
      els.spinProgress.textContent = t('pg.streamingTotal', { total: nf.format(state.total) });
      renderData();
      showResult();
      if (state.sound){
        if (batch === 1) chime(w, 0.35);
        else AudioFX.stepTick(kind, 0.5, 95);
      }
    }
  } else if (!reduced && state.variables.length && state.stage.kind === 'wheel' && state.total === 0 && !state.lastWinner){
    /* ambient drift only before the first spin: once a slice has landed it must stay aligned under the pointer */
    state.wheelAngle = (state.wheelAngle + dt * 0.05) % TAU;
  }
  state.pulse = Math.max(0, state.pulse - dt * 0.8);
  state.wobble = Math.max(0, state.wobble - dt * 2.2);
  updateParticles(dt);
  drawStage(now, dt);
  if (state.chartPulse > 0){
    state.chartPulse = Math.max(0, state.chartPulse - dt);
    drawConvergence();
  }
}
