/* LLN lln-lesson-anims.js - offline SVG + Canvas 2D stage builders for the 4 LLN lessons x 5 levels.
   Each builder returns { update(step), destroy() } for createStepper. Zero innerHTML, zero inline style=. */

import { svgEl, clearNode, mountCanvas } from './lesson-anims.js';
import { bandNormal, bandNormalText, bandExact95, binomPmf, pctText } from './quiz-engine.js';

function txt(svg, x, y, s, cls, anchor) {
  svg.appendChild(svgEl('text', { x: x, y: y, 'text-anchor': anchor || 'middle', class: cls || 'fig-label' }, s));
}

function box(svg, x, y, w, h, cls, rx) {
  svg.appendChild(svgEl('rect', { x: x, y: y, width: Math.max(0, w), height: Math.max(0, h), rx: rx == null ? 4 : rx, class: cls }));
}

function bellPath(cx, base, sigmaPx, height) {
  let d = 'M ' + (cx - 3 * sigmaPx).toFixed(1) + ' ' + base;
  for (let z = -3; z <= 3.0001; z += 0.25) {
    const y = base - height * Math.exp(-0.5 * z * z);
    d += ' L ' + (cx + z * sigmaPx).toFixed(1) + ' ' + y.toFixed(1);
  }
  d += ' Z';
  return d;
}

/* ================== LESSON 1: Probability & Relative Frequency ================== */

function l1ks3(svg, step) {
  const sx = v => 60 + v * 360;
  const y = 46;
  box(svg, 60, y - 4, 360, 8, 'fig-track', 4);
  [0, 0.5, 1].forEach(v => {
    box(svg, sx(v) - 2, y - 10, 4, 20, 'fig-tick', 2);
    txt(svg, sx(v), y - 18, v === 0 ? '0' : v === 0.5 ? '1/2' : '1', 'fig-label');
  });
  if (step === 0) {
    box(svg, sx(0.5) - 8, y - 8, 16, 16, 'fig-marker', 8);
    txt(svg, 240, 90, 'P(Heads) = 1/2 (even chance)', 'fig-strong');
  }
  if (step === 3) {
    txt(svg, sx(0), y + 36, 'impossible', 'fig-small');
    txt(svg, sx(0.5), y + 36, 'even chance', 'fig-small');
    txt(svg, sx(1), y + 36, 'certain', 'fig-small');
    box(svg, sx(0.5) - 8, y - 8, 16, 16, 'fig-marker', 8);
  }
  const bx = 48, bw = 34, gap = 4, by = 122, bh = 44;
  const on = step === 1 || step === 2 ? 6 : 0;
  for (let i = 0; i < 10; i++) {
    box(svg, bx + i * (bw + gap), by, bw, bh, i < on ? 'fig-box fig-box-on' : 'fig-box', 4);
    txt(svg, bx + i * (bw + gap) + bw / 2, by + 27, i < on ? 'H' : '·', 'fig-small');
  }
  if (step === 1) txt(svg, 240, 194, '6 Heads in 10 flips: 6/10 = 60%', 'fig-strong');
  if (step === 2) {
    const ex = bx + 5 * (bw + gap) - gap / 2;
    svg.appendChild(svgEl('line', { x1: ex, x2: ex, y1: by - 14, y2: by + bh + 4, class: 'fig-expected' }));
    txt(svg, ex, by - 20, 'expected 5', 'fig-small');
    txt(svg, 240, 194, 'Expected Heads = 10 × 1/2 = 5', 'fig-strong');
  }
  if (step === 0) txt(svg, 240, 194, 'Two equally likely outcomes: Heads and Tails', 'fig-small');
  if (step === 3) txt(svg, 240, 194, 'Every probability lies on the 0–1 scale', 'fig-small');
}

function l1gf(svg, step) {
  const notes = [
    'Theoretical: P(Red) = 1/4 = 25%',
    '10 spins: 4 Red gives 4/10 = 40%',
    'Expected in 80 spins: 80 × 1/4 = 20',
    '1,000 spins: share settles near 25%'
  ];
  txt(svg, 240, 22, notes[step], 'fig-strong');
  const base = 178, k = 1.7;
  const exp = step === 0 || step === 2 ? null : step === 1 ? 40 : 25.4;
  const bars = [
    { x: 165, label: 'Theoretical', v: 25, cls: 'fig-bar' },
    { x: 315, label: 'Experiment', v: exp || 0, cls: 'fig-bar fig-bar-hi' }
  ];
  bars.forEach(b => {
    const h = b.v * k;
    if (b.v > 0) {
      box(svg, b.x - 36, base - h, 72, h, b.cls, 3);
      txt(svg, b.x, base - h - 8, pctText(b.v, b.v % 1 ? 1 : 0), 'fig-small');
    }
    txt(svg, b.x, base + 18, b.label, 'fig-small');
  });
  svg.appendChild(svgEl('line', { x1: 60, x2: 420, y1: base, y2: base, class: 'fig-axis' }));
  if (step === 2) txt(svg, 240, 124, '20 Red expected', 'fig-strong');
  if (step === 3) txt(svg, 240, 106, '≈ 25.4% after 1,000 spins', 'fig-small');
  txt(svg, 240, 212, 'Theoretical prediction · experimental data', 'fig-small');
}

function l1gh(svg, step) {
  box(svg, 30, 24, 420, 158, 'fig-panel', 8);
  svg.appendChild(svgEl('circle', { cx: 200, cy: 100, r: 58, class: step === 2 ? 'fig-venn fig-dim' : 'fig-venn' }));
  svg.appendChild(svgEl('circle', { cx: 280, cy: 100, r: 58, class: step === 2 ? 'fig-venn fig-venn-b-on' : 'fig-venn' }));
  txt(svg, 152, 52, 'A', 'fig-strong');
  txt(svg, 328, 52, 'B', 'fig-strong');
  const foot = [
    'P(A ∩ B) = 1/2 × 1/3 = 1/6',
    'P(A ∪ B) = 1/2 + 1/3 − 1/6 = 2/3',
    'P(A | B) = P(A ∩ B) ÷ P(B)',
    'P(A) × P(B) = 1/6 = P(A ∩ B): independent'
  ][step];
  txt(svg, 240, 96, '1/6', 'fig-strong');
  if (step === 2) txt(svg, 280, 164, 'restrict to B', 'fig-small');
  txt(svg, 240, 174, foot, 'fig-strong');
  txt(svg, 240, 202, 'P(A) = 1/2   ·   P(B) = 1/3', 'fig-small');
}

function binomBarsSvg(svg, n, p, isHi, base, maxH) {
  const left = 40, w = 400;
  let maxP = 0;
  for (let k = 0; k <= n; k++) maxP = Math.max(maxP, binomPmf(n, k, p));
  const bw = w / (n + 1) - 4;
  for (let k = 0; k <= n; k++) {
    const h = (binomPmf(n, k, p) / maxP) * maxH;
    const x = left + (k / (n + 1)) * w + 2;
    box(svg, x, base - h, bw, h, isHi(k) ? 'fig-bar fig-bar-hi' : 'fig-bar', 2);
    txt(svg, x + bw / 2, base + 14, String(k), 'fig-small');
  }
  svg.appendChild(svgEl('line', { x1: left, x2: left + w, y1: base, y2: base, class: 'fig-axis' }));
}

function l1al(svg, step) {
  const titles = ['X ~ B(10, 0.5)', 'Mean and variance of X', 'P(X = 6) ≈ 0.2051', 'P(X ≤ 2) ≈ 0.0547'];
  const foots = ['11 bars: k = 0 to 10', 'E(X) = np = 5,  Var(X) = np(1 − p) = 2.5', '210 × 0.5^10 ≈ 0.2051', 'Add the bars for k = 0, 1 and 2'];
  txt(svg, 240, 20, titles[step], 'fig-strong');
  binomBarsSvg(svg, 10, 0.5, k => (step === 2 && k === 6) || (step === 3 && k <= 2), 160, 108);
  if (step === 1) {
    const x5 = 40 + (5.5 / 11) * 400;
    svg.appendChild(svgEl('line', { x1: x5, x2: x5, y1: 40, y2: 160, class: 'fig-expected' }));
    txt(svg, x5, 34, 'E(X) = 5', 'fig-small');
  }
  txt(svg, 240, 198, foots[step], 'fig-strong');
}

function l1fs(svg, step) {
  const titles = ['One observation (schematic curve): var(X) = σ² = 36', 'Mean of n = 9: Var(X̄) = σ²/n = 4', 'Standard error: SE(X̄) = σ/√n = 2', 'Proportion: SE(p̂) = √(p(1 − p)/n)'];
  const foots = ['One observation: variance 36', 'Var(X̄) = 36/9 = 4', 'SE(X̄) = 6/3 = 2', 'The sample proportion p̂ is a sample mean of Bernoulli variables'];
  txt(svg, 240, 20, titles[step], 'fig-strong');
  const base = 164, cx = 240;
  svg.appendChild(svgEl('line', { x1: 40, x2: 440, y1: base, y2: base, class: 'fig-axis' }));
  svg.appendChild(svgEl('path', { d: bellPath(cx, base, 52, 100), class: 'fig-curve fig-curve-wide' }));
  if (step >= 1) svg.appendChild(svgEl('path', { d: bellPath(cx, base, 26, 118), class: 'fig-curve fig-curve-narrow' }));
  svg.appendChild(svgEl('line', { x1: cx, x2: cx, y1: 30, y2: base, class: 'fig-expected' }));
  txt(svg, 44, 44, 'σ² = 36', 'fig-small', 'start');
  txt(svg, 240, 198, foots[step], 'fig-strong');
}

/* ================== LESSON 2: Small-Sample Noise & Dilution ================== */

function l2ks3(svg, step) {
  if (step === 0) {
    txt(svg, 240, 26, 'n = 4 flips: one extra Head adds 25 pp', 'fig-strong');
    for (let i = 0; i < 4; i++) {
      box(svg, 120 + i * 64, 74, 52, 56, i < 1 ? 'fig-box fig-box-on' : 'fig-box', 6);
      txt(svg, 146 + i * 64, 108, i < 1 ? 'H' : 'T', 'fig-strong');
    }
    txt(svg, 240, 164, 'One extra Head: 1 ÷ 4 = 25 percentage points', 'fig-strong');
    txt(svg, 240, 194, 'Small sample: huge jump', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 20, 'n = 400 flips: one extra Head adds 0.25 pp', 'fig-strong');
    for (let i = 0; i < 400; i++) {
      const c = i % 20, r = Math.floor(i / 20);
      svg.appendChild(svgEl('circle', { cx: 86 + c * 16, cy: 44 + r * 7.4, r: 2.6, class: i === 0 ? 'fig-dot fig-dot-good' : 'fig-dot' }));
    }
    txt(svg, 240, 208, 'One extra Head: 1 ÷ 400 = 0.25 percentage points', 'fig-strong');
  } else if (step === 2) {
    txt(svg, 240, 26, '8 Heads in 10 flips: 80%', 'fig-strong');
    for (let i = 0; i < 10; i++) {
      box(svg, 48 + i * 39, 74, 33, 56, i < 8 ? 'fig-box fig-box-on' : 'fig-box', 4);
      txt(svg, 64.5 + i * 39, 107, i < 8 ? 'H' : 'T', 'fig-small');
    }
    txt(svg, 240, 164, '8 ÷ 10 = 80%', 'fig-strong');
    txt(svg, 240, 194, 'Surplus: 3 Heads above the expected 5', 'fig-small');
  } else {
    txt(svg, 240, 26, 'Add 990 fair flips (495 Heads): 503 / 1,000', 'fig-strong');
    box(svg, 60, 90, 360, 36, 'fig-track', 6);
    box(svg, 60, 90, 360 * 0.503, 36, 'fig-bar-h', 6);
    txt(svg, 240, 113, '50.3%', 'fig-strong');
    svg.appendChild(svgEl('line', { x1: 60 + 360 * 0.8, x2: 60 + 360 * 0.8, y1: 76, y2: 138, class: 'fig-expected' }));
    txt(svg, 60 + 360 * 0.8, 68, 'old 80%', 'fig-small');
    txt(svg, 240, 168, '(8 + 495) ÷ 1,000 = 50.3%', 'fig-strong');
    txt(svg, 240, 196, 'Diluted, not repaid', 'fig-small');
  }
}

function l2gf(svg, step) {
  const base = 172, k = 8.5;
  const bars = [
    { label: 'Expected (60)', v: 10, on: true },
    { label: 'Run A (60)', v: 7, on: step === 1 },
    { label: 'Run B (60)', v: 14, on: step === 2 }
  ];
  bars.forEach((b, i) => {
    const x = 90 + i * 120, h = b.v * k;
    box(svg, x, base - h, 56, h, b.on ? 'fig-bar fig-bar-hi' : 'fig-bar fig-dim', 3);
    txt(svg, x + 28, base - h - 8, String(b.v), 'fig-small');
    txt(svg, x + 28, base + 18, b.label, 'fig-small');
  });
  svg.appendChild(svgEl('line', { x1: 36, x2: 444, y1: base, y2: base, class: 'fig-axis' }));
  const notes = [
    'n = 60, p = 1/6: expected sixes = 60 × 1/6 = 10',
    'Run A gives 7 sixes: 7/60 ≈ 11.7%',
    'Run B gives 14 sixes: 14/60 ≈ 23.3%',
    '600 rolls: expected 100 sixes, share closer to 16.7%'
  ];
  txt(svg, 240, 212, notes[step], 'fig-strong');
}

function drawBag(svg, red, blue, label, sub) {
  box(svg, 110, 34, 260, 122, 'fig-panel', 10);
  const total = red + blue;
  for (let i = 0; i < total; i++) {
    const c = i % 11, r = Math.floor(i / 11);
    svg.appendChild(svgEl('circle', { cx: 142 + c * 21, cy: 66 + r * 26, r: 9, class: i < red ? 'fig-bag-r' : 'fig-bag-b' }));
  }
  txt(svg, 240, 180, label, 'fig-strong');
  txt(svg, 240, 204, sub, 'fig-small');
}

function l2gh(svg, step) {
  if (step === 0) {
    txt(svg, 240, 26, '8 Heads in 10 flips: 80%', 'fig-strong');
    for (let i = 0; i < 10; i++) box(svg, 48 + i * 39, 74, 33, 56, i < 8 ? 'fig-box fig-box-on' : 'fig-box', 4);
    txt(svg, 240, 162, 'The 3 extra Heads are not repaid', 'fig-strong');
    txt(svg, 240, 192, 'Add 990 fair flips next', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 26, '503 / 1,000 = 50.3%', 'fig-strong');
    box(svg, 60, 92, 360, 36, 'fig-track', 6);
    box(svg, 60, 92, 360 * 0.503, 36, 'fig-bar-h', 6);
    svg.appendChild(svgEl('line', { x1: 60 + 360 * 0.8, x2: 60 + 360 * 0.8, y1: 78, y2: 140, class: 'fig-expected' }));
    txt(svg, 60 + 360 * 0.8, 70, '80% start', 'fig-small');
    txt(svg, 240, 170, 'Dilution, not repayment', 'fig-strong');
    txt(svg, 240, 198, '(8 + 495) ÷ 1,000 = 50.3%', 'fig-small');
  } else if (step === 2) {
    txt(svg, 240, 20, 'With replacement: P(red) stays 6/10', 'fig-strong');
    drawBag(svg, 6, 4, 'After a red is drawn, it goes back', 'Bag: 6 red, 4 blue → next P(red) = 6/10');
  } else {
    txt(svg, 240, 20, 'Without replacement: 5 red out of 9 left', 'fig-strong');
    drawBag(svg, 5, 4, 'P(second red | first red) = 5/9 ≈ 55.6%', 'Bag: 5 red, 4 blue → NOT 6/10');
  }
}

function l2al(svg, step) {
  if (step === 0) {
    txt(svg, 240, 26, 'n = 4: one extra success adds 25 pp', 'fig-strong');
    for (let i = 0; i < 4; i++) box(svg, 120 + i * 64, 74, 52, 56, i < 1 ? 'fig-box fig-box-on' : 'fig-box', 6);
    txt(svg, 240, 166, '1/n = 1/4 = 25 percentage points', 'fig-strong');
    txt(svg, 240, 196, 'Small n: p̂ jumps in big steps', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 22, 'n = 400: one extra success adds 0.25 pp', 'fig-strong');
    for (let i = 0; i < 400; i++) {
      const c = i % 20, r = Math.floor(i / 20);
      svg.appendChild(svgEl('circle', { cx: 86 + c * 16, cy: 46 + r * 7.2, r: 2.5, class: i === 0 ? 'fig-dot fig-dot-good' : 'fig-dot' }));
    }
    txt(svg, 240, 208, '1/n = 1/400 = 0.25 percentage points', 'fig-strong');
  } else if (step === 2) {
    txt(svg, 240, 22, 'p = 0.5, n = 100: Var(p̂) = 0.0025, SE(p̂) = 0.05', 'fig-strong');
    const base = 168, cx = 240, sePx = 62;
    svg.appendChild(svgEl('line', { x1: 40, x2: 440, y1: base, y2: base, class: 'fig-axis' }));
    svg.appendChild(svgEl('path', { d: bellPath(cx, base, sePx, 110), class: 'fig-curve' }));
    svg.appendChild(svgEl('line', { x1: cx, x2: cx, y1: 36, y2: base, class: 'fig-expected' }));
    txt(svg, cx, base + 22, 'n = 100: SE = 0.05', 'fig-small');
  } else {
    txt(svg, 240, 22, 'n = 400: SE(p̂) = 0.025 — four times n halves SE', 'fig-strong');
    const base = 168, cx = 240;
    svg.appendChild(svgEl('line', { x1: 40, x2: 440, y1: base, y2: base, class: 'fig-axis' }));
    svg.appendChild(svgEl('path', { d: bellPath(cx, base, 62, 110), class: 'fig-curve fig-dim' }));
    svg.appendChild(svgEl('path', { d: bellPath(cx, base, 31, 126), class: 'fig-curve fig-curve-narrow' }));
    svg.appendChild(svgEl('line', { x1: cx, x2: cx, y1: 36, y2: base, class: 'fig-expected' }));
    txt(svg, cx, base + 22, 'n = 400: SE = 0.025', 'fig-small');
  }
}

function l2fs(svg, step) {
  const titles = [
    'Normal model for p̂ when n is large',
    'p = 0.2, n = 400: SE(p̂) = 0.02',
    '95% band: 16.08% to 23.92%',
    'For a sample mean: x̄ ± 1.96σ/√n'
  ];
  const foots = [
    'p̂ ≈ N(p, p(1 − p)/n)',
    'SE(p̂) = √(0.16/400) = 0.02',
    '0.2 ± 1.96 × 0.02 → 0.1608 to 0.2392',
    'Same 1.96 multiplier, σ/√n replaces SE(p̂)'
  ];
  txt(svg, 240, 20, titles[step], 'fig-strong');
  const xOf = v => 50 + ((v - 0.08) / 0.24) * 380;
  const base = 170, cx = xOf(0.2), sePx = (0.02 / 0.24) * 380;
  const lo = xOf(0.1608), hi = xOf(0.2392);
  if (step >= 1) box(svg, lo, 38, hi - lo, base - 38, step >= 2 ? 'fig-band fig-band-hi' : 'fig-band', 4);
  svg.appendChild(svgEl('line', { x1: 40, x2: 440, y1: base, y2: base, class: 'fig-axis' }));
  [0.12, 0.16, 0.2, 0.24, 0.28].forEach(v => {
    svg.appendChild(svgEl('line', { x1: xOf(v), x2: xOf(v), y1: base, y2: base + 5, class: 'fig-axis' }));
    txt(svg, xOf(v), base + 18, Math.round(v * 100) + '%', 'fig-small');
  });
  svg.appendChild(svgEl('path', { d: bellPath(cx, base, sePx, 112), class: 'fig-curve' }));
  svg.appendChild(svgEl('line', { x1: cx, x2: cx, y1: 30, y2: base, class: 'fig-expected' }));
  txt(svg, cx, 28, 'p = 0.2', 'fig-small');
  if (step === 1) txt(svg, 240, 200, 'SE(p̂) = 0.02 on the 0.08–0.32 scale', 'fig-strong');
  else txt(svg, 240, 207, foots[step], 'fig-strong');
}

/* ================== LESSON 3: Gambler's Fallacy vs Independence ================== */

function coinRun(svg, count, label) {
  for (let i = 0; i < count; i++) {
    const cx = 240 + (i - (count - 1) / 2) * 48;
    svg.appendChild(svgEl('circle', { cx: cx, cy: 86, r: 18, class: i < 5 ? 'fig-coin fig-coin-on' : 'fig-coin' }));
    txt(svg, cx, 91, i < 5 ? 'H' : '?', 'fig-strong');
  }
  txt(svg, 240, 28, label, 'fig-strong');
}

function l3ks3(svg, step) {
  if (step === 0) {
    coinRun(svg, 5, 'Five Heads in a row: (1/2)^5 = 1/32');
    txt(svg, 240, 152, 'Rare run — but the coin is unchanged', 'fig-strong');
    txt(svg, 240, 184, 'Chance of this exact run: 1/32, about 3.1%', 'fig-small');
  } else if (step === 1) {
    coinRun(svg, 6, 'Next flip: still 1 Head out of 2 faces');
    txt(svg, 240, 152, 'P(Heads) = 1/2', 'fig-strong');
    txt(svg, 240, 184, 'The coin has no memory of the first five flips', 'fig-small');
  } else if (step === 2) {
    txt(svg, 240, 26, 'Wheel that wins 20% of the time — after 6 losses', 'fig-strong');
    for (let i = 0; i < 10; i++) {
      const a = (-90 + i * 36) * Math.PI / 180;
      svg.appendChild(svgEl('circle', { cx: 130 + 52 * Math.cos(a), cy: 108 + 52 * Math.sin(a), r: 13, class: i < 2 ? 'fig-dot-gold' : 'fig-dot' }));
    }
    for (let i = 0; i < 6; i++) txt(svg, 300 + (i % 3) * 34, 84 + Math.floor(i / 3) * 34, 'L', 'fig-loss');
    txt(svg, 240, 188, 'Next spin: still 20%, no payback owed', 'fig-strong');
  } else {
    coinRun(svg, 2, 'Reset: every trial starts from the same chances');
    txt(svg, 240, 152, 'Memoryless: P(Heads) = 1/2 on every flip', 'fig-strong');
    txt(svg, 240, 184, 'Runs are coincidence, not debt', 'fig-small');
  }
}

function l3gf(svg, step) {
  if (step === 0) {
    txt(svg, 240, 26, 'n = 10: 6 Heads = 60% — noisy', 'fig-strong');
    box(svg, 70, 94, 340, 30, 'fig-track', 6);
    box(svg, 70, 94, 340 * 0.6, 30, 'fig-bar-h', 6);
    txt(svg, 240, 114, '60%', 'fig-strong');
    txt(svg, 240, 166, 'Small sample: 10 points from 50% is ordinary', 'fig-strong');
    txt(svg, 240, 196, '10 flips can easily give 6 or 7 Heads', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 26, 'n = 100: 54 Heads = 54%', 'fig-strong');
    const xOf = v => 70 + (v / 100) * 340;
    box(svg, xOf(40.2), 60, xOf(59.8) - xOf(40.2), 90, 'fig-band', 4);
    box(svg, xOf(40.2), 94, xOf(54) - xOf(40.2), 22, 'fig-bar-h', 4);
    txt(svg, xOf(54), 108, '54%', 'fig-strong');
    txt(svg, xOf(40.2), 166, '40.2%', 'fig-small');
    txt(svg, xOf(59.8), 166, '59.8%', 'fig-small');
    txt(svg, 240, 196, 'Inside the 95% band: 54% is normal variation', 'fig-strong');
  } else if (step === 2) {
    txt(svg, 240, 26, '60 rolls: each face between 7 and 13 times', 'fig-strong');
    const counts = [8, 11, 10, 9, 12, 10];
    counts.forEach((c, i) => {
      const x = 62 + i * 62, h = c * 9;
      box(svg, x, 158 - h, 40, h, c >= 7 && c <= 13 ? 'fig-bar' : 'fig-bar fig-bar-hi', 3);
      txt(svg, x + 20, 158 - h - 8, String(c), 'fig-small');
      txt(svg, x + 20, 176, 'face ' + (i + 1), 'fig-small');
    });
    txt(svg, 240, 206, 'Normal variation around the expected 10 each', 'fig-small');
  } else {
    txt(svg, 240, 26, 'Ask: who was sampled?', 'fig-strong');
    box(svg, 60, 62, 150, 84, 'fig-panel', 8);
    txt(svg, 135, 96, 'Chess club', 'fig-strong');
    txt(svg, 135, 120, '200 members', 'fig-small');
    box(svg, 270, 62, 150, 84, 'fig-panel', 8);
    txt(svg, 345, 96, 'Whole town', 'fig-strong');
    txt(svg, 345, 120, 'representative', 'fig-small');
    txt(svg, 240, 174, 'A big biased sample is still biased', 'fig-strong');
    txt(svg, 240, 200, 'Size and representativeness both matter', 'fig-small');
  }
}

function l3gh(svg, step) {
  if (step === 0) {
    coinRun(svg, 5, 'Five Heads in a row: 1/32 — next flip still 1/2');
    txt(svg, 240, 152, 'Independent trials: no memory, no debt', 'fig-strong');
    txt(svg, 240, 184, 'Chance of this exact run: 1/32', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 26, 'Independent events: P(A ∩ B) = P(A) × P(B)', 'fig-strong');
    box(svg, 60, 58, 160, 70, 'fig-panel', 8);
    txt(svg, 140, 88, 'A', 'fig-strong');
    txt(svg, 140, 112, 'P(A)', 'fig-small');
    box(svg, 260, 58, 160, 70, 'fig-panel', 8);
    txt(svg, 340, 88, 'B', 'fig-strong');
    txt(svg, 340, 112, 'P(B)', 'fig-small');
    txt(svg, 240, 166, 'P(A ∩ B) = P(A) × P(B)', 'fig-strong');
    txt(svg, 240, 196, 'Knowing B happened does not change P(A)', 'fig-small');
  } else if (step === 2) {
    txt(svg, 240, 20, 'Without replacement: 10 H and 10 T, 5 Heads drawn', 'fig-strong');
    drawBag(svg, 5, 10, 'P(Heads next) = 5/15 = 1/3', '15 cards remain: 5 H and 10 T — dependent trials');
  } else {
    txt(svg, 240, 22, 'Base rates: 10,000 people, 1% affected', 'fig-strong');
    const items = [{ label: 'Affected & detected', v: 95, cls: 'fig-bar' }, { label: 'Healthy, false positive', v: 495, cls: 'fig-bar fig-bar-hi' }];
    items.forEach((it, i) => {
      const x = 110 + i * 180, h = it.v * 0.24;
      box(svg, x - 36, 160 - h, 72, h, it.cls, 3);
      txt(svg, x, 160 - h - 8, String(it.v), 'fig-small');
      txt(svg, x, 178, it.label, 'fig-small');
    });
    txt(svg, 240, 206, '95 / 590 ≈ 16.1% of positives have the condition', 'fig-strong');
  }
}

function l3al(svg, step) {
  if (step === 0) {
    coinRun(svg, 6, 'Toss 6 after 5 Heads: P(Heads) = 1/2 (i.i.d.)');
    txt(svg, 240, 152, 'Independence: the past cannot change the next toss', 'fig-strong');
    txt(svg, 240, 184, 'Chance of the run: (1/2)^5 = 1/32', 'fig-small');
  } else if (step === 1) {
    txt(svg, 240, 24, 'Independence: P(A ∩ B) = P(A)P(B) and P(A | B) = P(A)', 'fig-strong');
    box(svg, 70, 54, 340, 104, 'fig-panel', 8);
    txt(svg, 160, 90, 'P(A ∩ B)', 'fig-strong');
    txt(svg, 160, 116, '= P(A) × P(B)', 'fig-small');
    txt(svg, 320, 90, 'P(A | B)', 'fig-strong');
    txt(svg, 320, 116, '= P(A)', 'fig-small');
    svg.appendChild(svgEl('line', { x1: 240, x2: 240, y1: 66, y2: 146, class: 'fig-axis' }));
    txt(svg, 240, 186, 'Binomial models assume both conditions hold', 'fig-strong');
  } else if (step === 2) {
    txt(svg, 240, 20, 'Without replacement: 10 H and 10 T after 5 Heads', 'fig-strong');
    drawBag(svg, 5, 10, 'P(next H) = 5/15 = 1/3, not 1/2', 'Dependent trials: X is not binomial here');
  } else {
    txt(svg, 240, 22, 'X ~ B(n, p): independent trials, constant p', 'fig-strong');
    binomBarsSvg(svg, 10, 0.5, () => false, 164, 104);
    txt(svg, 240, 204, 'A run of Heads does not change p: the wheel has no memory', 'fig-strong');
  }
}

function l3fs(svg, step) {
  if (step === 0 || step === 1) {
    const kHi = step === 0 ? 2 : 3;
    txt(svg, 240, 24, step === 0 ? 'Chebyshev: k = 2 gives bound 1/k² = 25%' : 'Chebyshev: k = 3 gives bound 1/k² ≈ 11.1%', 'fig-strong');
    const vals = [100, 25, 11.1, 6.3];
    vals.forEach((v, i) => {
      const k = i + 1, x = 84 + i * 96, h = v * 1.15;
      box(svg, x, 158 - h, 56, h, k === kHi ? 'fig-bar fig-bar-hi' : 'fig-bar fig-dim', 3);
      txt(svg, x + 28, 158 - h - 8, pctText(v, 1), 'fig-small');
      txt(svg, x + 28, 176, 'k = ' + k, 'fig-small');
    });
    txt(svg, 240, 206, 'P(|X̄ − μ| ≥ k·SE(X̄)) ≤ 1/k²: a loose upper bound', 'fig-small');
  } else if (step === 2) {
    txt(svg, 240, 24, 'LLN: Var(X̄) = σ²/n → 0, so X̄ converges to μ', 'fig-strong');
    const base = 164, cx = 240;
    svg.appendChild(svgEl('line', { x1: 40, x2: 440, y1: base, y2: base, class: 'fig-axis' }));
    [[74, 76], [44, 104], [22, 126]].forEach(pair => svg.appendChild(svgEl('path', { d: bellPath(cx, base, pair[0], pair[1]), class: 'fig-curve' })));
    svg.appendChild(svgEl('line', { x1: cx, x2: cx, y1: 34, y2: base, class: 'fig-expected' }));
    txt(svg, cx - 8, 48, 'μ', 'fig-strong', 'end');
    txt(svg, 240, 204, 'More data narrows the sampling distribution around μ', 'fig-small');
  } else {
    txt(svg, 240, 20, 'Without replacement: 10 H and 10 T after 5 Heads', 'fig-strong');
    drawBag(svg, 5, 10, 'P(next H) = 5/15 = 1/3 — dependent trials', 'Dependence breaks the i.i.d. binomial model');
  }
}

/* ================== LESSON 4: 95% Band / Fairness / Convergence (Canvas 2D) ================== */

function hexA(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

function readColors(canvas) {
  let cs = null;
  try { cs = getComputedStyle(canvas); } catch (e) { cs = null; }
  const pick = (name, fb) => {
    const v = cs ? String(cs.getPropertyValue(name) || '').trim() : '';
    return v || fb;
  };
  return {
    ink: pick('--ink', '#e8eaed'),
    muted: pick('--muted', '#b4bbc4'),
    success: pick('--success', '#3fa97a'),
    warning: pick('--warning', '#d9a441'),
    band: pick('--band', '#5d7f9e'),
    edge: pick('--band-edge', '#6f9bbd'),
    blue: pick('--blue', '#6fa8dc'),
    border: pick('--border', '#2a2f36')
  };
}

function makeWalkPaths(count, nMax) {
  const out = [];
  for (let p = 0; p < count; p++) {
    let s = (1234567 + p * 7919) >>> 0;
    const headsAt = [];
    let heads = 0;
    for (let n = 1; n <= nMax; n++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      if (s / 4294967296 < 0.5) heads++;
      headsAt.push(heads);
    }
    out.push(headsAt);
  }
  return out;
}

function drawFunnel(ctx, w, h, cols, spec) {
  const padL = 40, padR = 14, top = 34, base = h - 40;
  const xOf = v => padL + v * (w - padL - padR);
  ctx.font = '12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hexA(cols.band, 0.24);
  ctx.fillRect(xOf(spec.lo), top, xOf(spec.hi) - xOf(spec.lo), base - top);
  ctx.strokeStyle = cols.edge;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(xOf(spec.lo), top);
  ctx.lineTo(xOf(spec.lo), base);
  ctx.moveTo(xOf(spec.hi), top);
  ctx.lineTo(xOf(spec.hi), base);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = cols.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, base);
  ctx.lineTo(w - padR, base);
  ctx.stroke();
  ctx.fillStyle = cols.muted;
  [0, 0.5, 1].forEach(v => {
    ctx.beginPath();
    ctx.moveTo(xOf(v), base);
    ctx.lineTo(xOf(v), base + 5);
    ctx.stroke();
    ctx.fillText(Math.round(v * 100) + '%', xOf(v), base + 17);
  });
  const lineCols = [cols.blue, cols.success, cols.warning, '#c982a0'];
  const J = 28;
  const span = base - top - 20;
  spec.paths.forEach((headsAt, pi) => {
    ctx.strokeStyle = lineCols[pi % lineCols.length];
    ctx.fillStyle = lineCols[pi % lineCols.length];
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let lx = 0, ly = 0;
    for (let j = 0; j < J; j++) {
      const n = j === J - 1 ? spec.n : Math.max(1, Math.round(Math.exp(Math.log(spec.nMin) + (Math.log(spec.n) - Math.log(spec.nMin)) * (j / (J - 1)))));
      const share = headsAt[n - 1] / n;
      const x = xOf(share);
      const y = top + 8 + span * (j / (J - 1));
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      lx = x; ly = y;
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = cols.ink;
  ctx.font = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(spec.title, w / 2, 18);
  ctx.fillStyle = cols.muted;
  ctx.font = '12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(spec.footer, w / 2, h - 8);
}

function drawBinomCanvas(ctx, w, h, cols, spec) {
  const padL = 32, padR = 12, top = 38, base = h - 40;
  let maxP = 0;
  for (let k = 0; k <= spec.n; k++) maxP = Math.max(maxP, binomPmf(spec.n, k, 0.5));
  const bw = (w - padL - padR) / (spec.n + 1);
  ctx.strokeStyle = cols.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL - 10, base);
  ctx.lineTo(w - padR, base);
  ctx.stroke();
  for (let k = 0; k <= spec.n; k++) {
    const prob = binomPmf(spec.n, k, 0.5);
    const bh = (prob / maxP) * (base - top - 10);
    const x = padL + k * bw + 1.5;
    ctx.fillStyle = spec.hi(k) ? cols.warning : hexA(cols.blue, 0.6);
    ctx.fillRect(x, base - bh, Math.max(2, bw - 3), bh);
    ctx.fillStyle = cols.muted;
    ctx.font = '10px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(k), x + (bw - 3) / 2, base + 13);
  }
  ctx.fillStyle = cols.ink;
  ctx.font = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(spec.title, w / 2, 18);
  ctx.fillStyle = cols.muted;
  ctx.font = '12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(spec.footer, w / 2, h - 8);
}

function drawNormalMeanCanvas(ctx, w, h, cols, step) {
  const padL = 28, padR = 16, top = 36, base = h - 40;
  const mu = 20, se = 2, x0 = mu - 4 * se, x1 = mu + 4 * se;
  const xOf = v => padL + ((v - x0) / (x1 - x0)) * (w - padL - padR);
  const pdf = v => Math.exp(-0.5 * Math.pow((v - mu) / se, 2));
  const hgt = base - top - 14;
  ctx.strokeStyle = cols.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, base);
  ctx.lineTo(w - padR, base);
  ctx.stroke();
  if (step >= 2) {
    const lo = mu - 1.96 * se, hi = mu + 1.96 * se;
    ctx.fillStyle = hexA(cols.band, 0.28);
    ctx.fillRect(xOf(lo), top, xOf(hi) - xOf(lo), base - top);
    ctx.strokeStyle = cols.edge;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(xOf(lo), top);
    ctx.lineTo(xOf(lo), base);
    ctx.moveTo(xOf(hi), top);
    ctx.lineTo(xOf(hi), base);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (step === 3) {
    ctx.fillStyle = hexA(cols.warning, 0.45);
    ctx.beginPath();
    ctx.moveTo(xOf(23), base);
    for (let v = 23; v <= x1 + 1e-9; v += 0.05) ctx.lineTo(xOf(v), base - pdf(v) * hgt);
    ctx.lineTo(xOf(x1), base);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = cols.warning;
    ctx.beginPath();
    ctx.moveTo(xOf(23), base);
    ctx.lineTo(xOf(23), base - pdf(23) * hgt);
    ctx.stroke();
  }
  if (step >= 1) {
    ctx.strokeStyle = cols.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(xOf(mu - se), base);
    ctx.lineTo(xOf(mu - se), top + 4);
    ctx.moveTo(xOf(mu + se), base);
    ctx.lineTo(xOf(mu + se), top + 4);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = cols.blue;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let v = x0; v <= x1 + 1e-9; v += 0.05) {
    const x = xOf(v), y = base - pdf(v) * hgt;
    if (v === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = cols.muted;
  ctx.font = '10px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  [16, 18, 20, 22, 24].forEach(v => ctx.fillText(String(v), xOf(v), base + 14));
  const titles = ['CLT: X̄ ≈ N(μ, σ²/n)', 'μ = 20, σ = 10, n = 25: SE = 2', '95% band for X̄: 16.08 to 23.92', 'P(X̄ > 23): z = 1.5 → 0.0668'];
  ctx.fillStyle = cols.ink;
  ctx.font = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(titles[step], w / 2, 18);
}

function buildFunnelCanvas(level, stage) {
  const doc = stage.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.className = 'fig-canvas';
  canvas.width = 480;
  canvas.height = 220;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive 95% band animation');
  stage.appendChild(canvas);
  let step = 0;
  const cache = { paths: null };
  const draw = (ctx, w, h) => {
    const cols = readColors(canvas);
    ctx.clearRect(0, 0, w, h);
    if (level === 'alevel-maths') {
      const specs = [
        { n: 20, hi: () => false, title: 'H0: p = 0.5, H1: p ≠ 0.5, n = 20', footer: '5% level: 2.5% in each tail' },
        { n: 20, hi: k => k >= 15, title: 'P(X ≥ 15) = 0.0207 ≤ 0.025', footer: 'P(X ≥ 14) = 0.0577 > 0.025' },
        { n: 20, hi: k => k <= 5 || k >= 15, title: 'Critical regions: X ≤ 5 or X ≥ 15', footer: 'P(X ≤ 5) = 0.0207 (lower tail)' },
        { n: 20, hi: k => k >= 15, title: 'Observed X = 15: two-tail p ≈ 0.0414', footer: 'Reject H0 at 5% · Normal check: np, n(1 − p) large' }
      ];
      drawBinomCanvas(ctx, w, h, cols, specs[Math.max(0, Math.min(3, step))]);
      return;
    }
    if (level === 'further-stats') {
      drawNormalMeanCanvas(ctx, w, h, cols, Math.max(0, Math.min(3, step)));
      return;
    }
    if (level === 'gcse-h' && step >= 2) {
      const specs = [
        null,
        null,
        { n: 20, hi: k => k >= 15, title: 'B(20, 0.5): P(X ≥ 15) ≈ 0.0207', footer: 'One tail ≈ 0.0207 · two-tail ≈ 0.0414' },
        { n: 20, hi: k => k >= 15, title: 'Two-tail p ≈ 0.0414 < 0.05: reject H0', footer: '5% split between two tails: 2.5% each side' }
      ];
      drawBinomCanvas(ctx, w, h, cols, specs[step]);
      return;
    }
    if (!cache.paths) cache.paths = makeWalkPaths(4, level === 'ks3' ? 10000 : 1600);
    let spec;
    if (level === 'ks3') {
      const ns = [10, 100, 1000, 10000];
      const n = ns[step];
      const b = step === 0 ? bandExact95(n, 0.5) : bandNormal(0.5, n, 1.96);
      spec = {
        nMin: 10, n, lo: b.lo, hi: b.hi, paths: cache.paths,
        title: 'Fair coin: multi-path funnel inside the 95% band',
        footer: 'n = ' + n + ' · 95% band ' + pctText(b.lo * 100, 0) + ' to ' + pctText(b.hi * 100, 0)
      };
      if (step === 1) spec.footer = 'n = 100 · 95% band ' + bandNormalText(0.5, 100, 1.96, 1);
      if (step === 2) spec.footer = 'n = 1,000 · 95% band ' + bandNormalText(0.5, 1000, 1.96, 1);
      if (step === 3) spec.footer = 'n = 10,000 · 95% band ' + bandNormalText(0.5, 10000, 1.96, 1);
    } else {
      const ns = [25, 100, 400, 1600];
      const n = ns[Math.max(0, Math.min(3, step))];
      const b = bandNormal(0.5, n, 1.96);
      spec = {
        nMin: 25, n, lo: b.lo, hi: b.hi, paths: cache.paths,
        title: 'Fair coin paths settling inside the narrowing 95% band',
        footer: 'n = ' + n.toLocaleString('en-GB') + ' · 95% band ' + bandNormalText(0.5, n, 1.96, 1)
      };
    }
    drawFunnel(ctx, w, h, cols, spec);
  };
  const mounted = mountCanvas(canvas, draw);
  return {
    update(i) {
      step = i;
      mounted.render();
    },
    destroy() {
      mounted.destroy();
    }
  };
}

/* ================== dispatcher ================== */

const SCENES = {
  lesson1: { 'ks3': l1ks3, 'gcse-f': l1gf, 'gcse-h': l1gh, 'alevel-maths': l1al, 'further-stats': l1fs },
  lesson2: { 'ks3': l2ks3, 'gcse-f': l2gf, 'gcse-h': l2gh, 'alevel-maths': l2al, 'further-stats': l2fs },
  lesson3: { 'ks3': l3ks3, 'gcse-f': l3gf, 'gcse-h': l3gh, 'alevel-maths': l3al, 'further-stats': l3fs }
};

/* buildLessonStage(kind, level, { stage }) -> { update(step), destroy() } */
export function buildLessonStage(kind, level, env) {
  const stage = env && env.stage;
  if (!stage || typeof document === 'undefined') return null;
  if (kind === 'lesson4') return buildFunnelCanvas(level, stage);
  const svg = svgEl('svg', {
    viewBox: '0 0 480 220',
    class: 'fig-svg',
    role: 'img',
    'aria-label': 'Lesson animation diagram',
    preserveAspectRatio: 'xMidYMid meet'
  });
  stage.appendChild(svg);
  return {
    update(step) {
      clearNode(svg);
      const fn = SCENES[kind] && SCENES[kind][level];
      if (fn) fn(svg, step);
    },
    destroy() {}
  };
}
