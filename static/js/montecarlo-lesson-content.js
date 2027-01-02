/* LLN montecarlo-lesson-content.js - assembles the 5-level MC lesson content modules.
   Exports lesson metadata, level profiles and pure lookup helpers. Node-safe (no top-level DOM access). */

import { ks3Content } from './mc-content-ks3.js';
import { gcseFContent } from './mc-content-gcse-f.js';
import { gcseHContent } from './mc-content-gcse-h.js';
import { alevelMathsContent } from './mc-content-alevel-maths.js';
import { furtherStatsContent } from './mc-content-further-stats.js';

export const MC_LESSON_IDS = ['mc1', 'mc2', 'mc3', 'mc4'];

export const LESSON_META = [
  { id: 'mc1', num: 1, title: 'Geometry into Probability' },
  { id: 'mc2', num: 2, title: 'The 4× Darts Rule' },
  { id: 'mc3', num: 3, title: 'Parallel Runs & Trust' },
  { id: 'mc4', num: 4, title: 'Limits, Bias & Simulation' }
];

export const MC_LESSON_LINKS = {
  mc1: 'Turning Geometry into Probability',
  mc2: 'The 4× Darts Rule',
  mc3: 'Multiple Parallel Runs & Judging Trust',
  mc4: 'Limits, Bias & When to Use Simulation'
};

export const MC_LEVELS = {
  ks3: {
    label: 'KS3', stage: 'Key Stage 3',
    summary: 'Probability scale, area share, relative frequency and steady estimates.'
  },
  'gcse-f': {
    label: 'GCSE Foundation', stage: 'GCSE Foundation tier',
    summary: 'Experimental probability, expected frequency n × p and sampling spreads.'
  },
  'gcse-h': {
    label: 'GCSE Higher', stage: 'GCSE Higher tier',
    summary: 'Relative frequency, conditional probability, area ratios and sampling bands.'
  },
  'alevel-maths': {
    label: 'A-Level Maths', stage: 'A-Level Mathematics',
    summary: 'Binomial model X ~ B(n, π/4), E(X), Var(X) and the estimator 4X/n.'
  },
  'further-stats': {
    label: 'A-Level Further Stats', stage: 'A-Level Further Statistics',
    summary: 'Unbiased estimator, Var(X̄) = σ²/n, SE(p̂), 95% intervals, CLT and bias limits.'
  }
};

export const MC_LESSONS = {
  ks3: ks3Content(),
  'gcse-f': gcseFContent(),
  'gcse-h': gcseHContent(),
  'alevel-maths': alevelMathsContent(),
  'further-stats': furtherStatsContent()
};

export function getLessonContent(level, lessonId) {
  const set = MC_LESSONS[level] || MC_LESSONS.ks3;
  return set ? set[lessonId] || null : null;
}

export function lessonText(c) {
  if (!c) return '';
  const parts = [c.title, c.goal];
  if (c.predict) {
    parts.push(c.predict.prompt);
    for (const o of c.predict.options) parts.push(o.text, o.feedback || '');
  }
  if (c.observe) {
    parts.push(c.observe.intro);
    for (const s of c.observe.steps) parts.push(s.caption);
  }
  for (const b of c.explain || []) {
    if (b.text) parts.push(b.text);
    if (b.label) parts.push(b.label);
    for (const line of b.lines || []) parts.push(line);
  }
  if (c.trap) parts.push(c.trap.label, c.trap.text);
  if (c.check) {
    parts.push(c.check.prompt);
    for (const o of c.check.options) parts.push(o.text, o.feedback || '');
  }
  if (c.launch) parts.push(c.launch.label, c.launch.hint, c.launch.experiment);
  return parts.filter(Boolean).join(' ');
}
