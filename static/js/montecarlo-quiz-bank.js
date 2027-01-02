/* LLN montecarlo-quiz-bank.js - Monte Carlo diagnostic template bank (5 levels x 9 templates), lesson links and panel boot.
   Reuses the shared quiz engine with subjectId 'mc', so LLN and MC progress stay independent while
   clearAllLocalProgress() clears both. No top-level DOM access. Zero external URLs. Zero innerHTML. LF. */

import { mountQuizApp } from './quiz-engine.js';
import { getCurriculum, getCurriculumInfo, nextCurriculumInfo, onCurriculumChange, mountCurriculumCue } from './curriculum.js';
import { ks3Bank } from './mc-quiz-ks3.js';
import { gcseFBank } from './mc-quiz-gcse-f.js';
import { gcseHBank } from './mc-quiz-gcse-h.js';
import { alevelBank } from './mc-quiz-alevel.js';
import { fsBank } from './mc-quiz-fs.js';
import { MC_LESSON_LINKS } from './montecarlo-lesson-content.js';

export { MC_LESSON_LINKS };

export const MC_TEMPLATES = [].concat(ks3Bank(), gcseFBank(), gcseHBank(), alevelBank(), fsBank());

export const MC_TEMPLATES_BY_LEVEL = MC_TEMPLATES.reduce((acc, tpl) => {
  if (!acc[tpl.level]) acc[tpl.level] = [];
  acc[tpl.level].push(tpl);
  return acc;
}, {});

export const MC_TEMPLATE_COUNTS = Object.keys(MC_TEMPLATES_BY_LEVEL).reduce((acc, key) => {
  acc[key] = MC_TEMPLATES_BY_LEVEL[key].length;
  return acc;
}, {});

/* Mounts the Monte Carlo diagnostic test into #mcQuizMount on montecarlo-guide.html and follows the live curriculum. */
export function initMcQuizPanel() {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('mcQuizMount');
  if (!root) return null;
  const app = mountQuizApp({
    root,
    subjectId: 'mc',
    levelId: getCurriculum(),
    templates: MC_TEMPLATES,
    lessonLinks: MC_LESSON_LINKS,
    count: 8,
    title: 'Monte Carlo Diagnostic Test',
    lead: 'Eight multiple-choice questions at your current level on Monte Carlo methods. Every attempt draws fresh numbers or unseen scenarios, so the same question does not repeat. After marking you get topic bars, misconception notes, lesson links, a retry aimed at your gaps and a fresh full test.',
    points: [
      'Multiple choice only: no typed working-out.',
      'Marked instantly in this browser; nothing leaves your device.',
      'Clear local progress removes Monte Carlo and LLN history, attempts and lesson ticks.'
    ],
    nextLevel: id => nextCurriculumInfo(id),
    levelLabel: id => getCurriculumInfo(id).label,
    renderCue: host => mountCurriculumCue(host, { variant: 'compact' })
  });
  onCurriculumChange(detail => { if (app) app.setLevel(detail.id); });
  return app;
}
