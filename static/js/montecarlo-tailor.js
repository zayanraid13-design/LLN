/* LLN montecarlo-tailor.js - live curriculum tailoring for montecarlo.html.
   Reuses the shared curriculum store/dropdown (Settings -> Curriculum) and the quiet level cue.
   Updates framing, formula note, hint and a suggested experiment preset when the level changes. LF. */

import { getCurriculum, getCurriculumInfo, onCurriculumChange, mountCurriculumCue } from './curriculum.js';

export const MC_TAILOR = {
  ks3: {
    framing: 'KS3: probability scale, fair coverage and steady dartboard estimates.',
    formula: 'Estimate of π = 4 × darts inside ÷ total darts',
    hint: 'Try this: run 100 fair darts, then add 100 more. Compare the hits with about 79 expected hits.',
    experiment: 'Dartboard π → run 100 darts, then add 100 more.',
    preset: { label: 'Run 100 fair darts', mode: 'dartboard', count: 100, action: 'run' }
  },
  'gcse-f': {
    framing: 'GCSE Foundation: experimental probability, expected frequency n × p and sampling.',
    formula: 'Expected hits = n × π/4        π̂ = 4 × hits ÷ n',
    hint: 'Try this: run 200 darts and compare the hits with the expected 200 × π/4 ≈ 157.1.',
    experiment: 'Dartboard π → run 200 darts.',
    preset: { label: 'Run 200 darts', mode: 'dartboard', count: 200, action: 'run' }
  },
  'gcse-h': {
    framing: 'GCSE Higher: relative frequency, conditional probability and sampling bands.',
    formula: 'Relative frequency → π/4        P(A | B) = P(A ∩ B) ÷ P(B)',
    hint: 'Try this: run 1,000 darts with Log X and compare the estimate with the 95% guide.',
    experiment: 'Dartboard π → run 1,000 darts → Log X.',
    preset: { label: 'Run 1,000 darts with Log X', mode: 'dartboard', count: 1000, scale: 'log', action: 'run' }
  },
  'alevel-maths': {
    framing: 'A-Level Maths: binomial model X ~ B(n, π/4), E(X) and Var(X) for dartboard hits.',
    formula: 'X ~ B(n, π/4):  E(X) = nπ/4,  Var(X) = n(π/4)(1 − π/4),  π̂ = 4X/n',
    hint: 'Try this: run 400 darts and compare the hit count with E(X) ≈ 314.2, then add 1,200 more to see the spread shrink.',
    experiment: 'Dartboard π → 400 darts → +1,000 → +100 → +100.',
    preset: { label: 'Run 400 darts', mode: 'dartboard', count: 400, scale: 'log', action: 'run' }
  },
  'further-stats': {
    framing: 'A-Level Further Stats: standard error, 95% bands, convergence and the CLT.',
    formula: 'SE(p̂) = √(p(1 − p)/n),  SE(π̂) = 4·SE(p̂),  95% band: π ± 1.96·SE(π̂),  CLT: X̄ ≈ N(μ, σ²/n)',
    hint: 'Try this: run 400 darts with Log X, then add 1,200 more and compare the 95% guide widths.',
    experiment: 'Dartboard π → 1,600 darts → Log X → compare 95% guide widths.',
    preset: { label: 'Run 1,600 darts with Log X', mode: 'dartboard', count: 1600, scale: 'log', action: 'run' }
  }
};

function el(doc, tag, cls, text) {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function applyPreset(preset) {
  if (!preset || typeof document === 'undefined') return false;
  const setSelect = (id, value) => {
    const node = document.getElementById(id);
    if (!node || value == null) return;
    if (node.value !== value) {
      node.value = value;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };
  setSelect('mcMode', preset.mode);
  setSelect('mcIntegrand', preset.integrand);
  setSelect('mcEstimator', preset.estimator);
  if (preset.steps) {
    const steps = document.getElementById('mcWalkSteps');
    if (steps) {
      steps.value = String(preset.steps);
      steps.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  const seed = document.getElementById('mcSeedInput');
  if (seed && preset.seed) seed.value = preset.seed;
  const count = document.getElementById('mcCustomN');
  if (count && preset.count) {
    count.value = String(preset.count);
    count.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const scaleBtn = document.getElementById('mcScaleBtn');
  if (scaleBtn) {
    const wantLog = preset.scale === 'log';
    const isLinear = scaleBtn.getAttribute('aria-pressed') === 'true';
    if (wantLog === isLinear) scaleBtn.click();
  }
  /* Start the suggested experiment from zero samples so the preset label matches the run. */
  const resetBtn = document.getElementById('mcResetBtn');
  if (resetBtn && !resetBtn.disabled) resetBtn.click();
  if (preset.action === 'stream') {
    const streamBtn = document.getElementById('mcStreamBtn');
    if (streamBtn) streamBtn.click();
  } else {
    const runBtn = document.getElementById('mcRunBtn');
    if (runBtn) runBtn.click();
  }
  return true;
}

function renderTailor() {
  if (typeof document === 'undefined') return;
  const host = document.getElementById('mcCurriculumTailor');
  if (!host) return;
  const doc = host.ownerDocument;
  const info = getCurriculumInfo(getCurriculum());
  const data = MC_TAILOR[info.id] || MC_TAILOR.ks3;
  if (host.dataset.built !== '1') {
    host.dataset.built = '1';
    host.setAttribute('lang', 'en');
    host.setAttribute('dir', 'ltr');
    while (host.firstChild) host.removeChild(host.firstChild);
    const row = el(doc, 'div', 'curr-tailor-row');
    const cueHost = el(doc, 'span', 'curr-tailor-cue');
    row.appendChild(cueHost);
    row.appendChild(el(doc, 'span', 'curr-tailor-tag', 'Monte Carlo Lab hints for this level'));
    const frame = el(doc, 'p', 'curr-tailor-frame');
    frame.setAttribute('data-mc-tailor', 'framing');
    frame.setAttribute('data-curriculum-tailor', 'framing');
    const formula = el(doc, 'p', 'curr-formula');
    formula.setAttribute('data-mc-tailor', 'formula');
    formula.setAttribute('dir', 'ltr');
    const hint = el(doc, 'p', 'curr-tailor-hint');
    hint.setAttribute('data-mc-tailor', 'hint');
    const actions = el(doc, 'div', 'mc-tailor-actions');
    const run = el(doc, 'button', 'btn mc-tailor-run');
    run.type = 'button';
    run.setAttribute('data-mc-preset', '');
    actions.appendChild(run);
    const experiment = el(doc, 'p', 'curr-tailor-exp');
    experiment.setAttribute('data-mc-tailor', 'experiment');
    actions.appendChild(experiment);
    host.appendChild(row);
    host.appendChild(frame);
    host.appendChild(formula);
    host.appendChild(hint);
    host.appendChild(actions);
    mountCurriculumCue(cueHost, { variant: 'compact' });
    run.addEventListener('click', () => {
      const current = MC_TAILOR[getCurriculumInfo(getCurriculum()).id] || MC_TAILOR.ks3;
      applyPreset(current.preset);
    });
  }
  const set = (sel, value) => {
    const node = host.querySelector(sel);
    if (node) node.textContent = value;
  };
  set('[data-mc-tailor="framing"]', data.framing);
  set('[data-mc-tailor="formula"]', data.formula);
  set('[data-mc-tailor="hint"]', data.hint);
  set('[data-mc-tailor="experiment"]', 'Suggested experiment: ' + data.experiment);
  const run = host.querySelector('[data-mc-preset]');
  if (run) {
    run.textContent = data.preset.label;
    run.setAttribute('aria-label', 'Use suggested preset for ' + info.label + ': ' + data.preset.label);
    run.setAttribute('data-mc-preset', data.preset.mode + ':' + data.preset.count);
  }
  host.setAttribute('data-curr', info.id);
}

function markArrival() {
  if (typeof document === 'undefined' || typeof location === 'undefined') return;
  let fromGuide = false;
  try { fromGuide = new URLSearchParams(location.search).get('from') === 'mc-guide'; } catch (e) { fromGuide = false; }
  if (!fromGuide) return;
  const app = document.querySelector('.mc-app');
  if (!app) return;
  app.classList.add('mc-arrival');
  setTimeout(() => { try { app.classList.remove('mc-arrival'); } catch (e) {} }, 2600);
}

let tailorBound = false;
export function initMcTailor() {
  if (typeof document === 'undefined') return null;
  const host = document.getElementById('mcCurriculumTailor');
  if (!host) return null;
  renderTailor();
  if (!tailorBound) {
    tailorBound = true;
    onCurriculumChange(() => renderTailor());
  }
  markArrival();
  return { renderTailor, applyPreset };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMcTailor, { once: true });
  else initMcTailor();
}
