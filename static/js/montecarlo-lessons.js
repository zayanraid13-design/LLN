/* LLN montecarlo-lessons.js - interactive Monte Carlo lessons panel on montecarlo-guide.html.
   4 lessons x 5 curriculum levels, rendered inside a lang="en" dir="ltr" shell.
   Reuses curriculum.js, lesson-anims.js, quiz-engine.js and montecarlo-quiz-bank.js. Safe DOM builders only. LF. */

import { getCurriculum, getCurriculumInfo, onCurriculumChange, mountCurriculumCue } from './curriculum.js';
import { LESSON_META, getLessonContent } from './montecarlo-lesson-content.js';
import { createStepper } from './lesson-anims.js';
import { buildMcLessonStage } from './montecarlo-lesson-anims.js';
import { recordLessonVisit, recordLessonCheckin, lessonWasVisited } from './quiz-engine.js';
import { initMcQuizPanel } from './montecarlo-quiz-bank.js';

const SUBJECT = 'mc';
let level = null;
let steppers = [];
let bound = false;

function mk(doc, tag, cls, text) {
  const el = doc.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function metaFor(lessonId) {
  return LESSON_META.find(m => m.id === lessonId) || null;
}

function refreshVisited(article, lessonId) {
  if (!article) return;
  const el = article.querySelector('[data-visited]');
  if (!el) return;
  const seen = lessonWasVisited(level, lessonId, SUBJECT);
  el.textContent = seen ? 'Visited — tick stored locally in this browser' : 'Not visited yet';
  el.classList.toggle('is-visited', seen);
}

function refreshVisitedAll() {
  if (typeof document === 'undefined') return;
  for (const meta of LESSON_META) {
    refreshVisited(document.getElementById('lesson-' + meta.id), meta.id);
  }
}

function buildLesson(doc, levelId, meta, content) {
  const article = mk(doc, 'article', 'lz-lesson mc-lz-lesson');
  article.id = 'lesson-' + meta.id;
  article.setAttribute('data-lesson', meta.id);
  article.setAttribute('lang', 'en');
  article.setAttribute('dir', 'ltr');

  const markVisited = () => {
    recordLessonVisit(levelId, meta.id, SUBJECT);
    refreshVisited(article, meta.id);
  };

  const head = mk(doc, 'header', 'lz-head');
  head.appendChild(mk(doc, 'p', 'lz-num', 'Monte Carlo lesson ' + meta.num));
  const h = mk(doc, 'h3', 'lz-title', content.title);
  h.tabIndex = -1;
  head.appendChild(h);
  head.appendChild(mk(doc, 'p', 'lz-goal', content.goal));
  const visited = mk(doc, 'p', 'lz-visited', 'Not visited yet');
  visited.setAttribute('data-visited', '');
  head.appendChild(visited);
  article.appendChild(head);

  /* ---------- Predict ---------- */
  const predict = mk(doc, 'section', 'lz-block lz-predict');
  predict.appendChild(mk(doc, 'h4', 'lz-sub', 'Predict'));
  const pPrompt = mk(doc, 'p', 'lz-prompt', content.predict.prompt);
  pPrompt.id = 'mcPredict-' + levelId + '-' + meta.id;
  predict.appendChild(pPrompt);
  const pOpts = mk(doc, 'div', 'lz-options');
  pOpts.setAttribute('role', 'group');
  pOpts.setAttribute('aria-labelledby', pPrompt.id);
  const pFb = mk(doc, 'p', 'lz-feedback');
  pFb.setAttribute('role', 'status');
  pFb.setAttribute('aria-live', 'polite');
  content.predict.options.forEach((opt, idx) => {
    const b = mk(doc, 'button', 'lz-opt');
    b.type = 'button';
    b.setAttribute('data-predict-idx', String(idx));
    b.appendChild(mk(doc, 'span', 'lz-opt-text', opt.text));
    b.addEventListener('click', () => {
      markVisited();
      for (const other of pOpts.querySelectorAll('.lz-opt')) other.classList.remove('is-picked');
      b.classList.add('is-picked');
      pFb.className = 'lz-feedback ' + (opt.ok ? 'good' : 'warn');
      pFb.textContent = (opt.ok ? 'Good prediction. ' : 'Think again. ') + (opt.feedback || '');
    });
    pOpts.appendChild(b);
  });
  predict.appendChild(pOpts);
  predict.appendChild(pFb);
  article.appendChild(predict);

  /* ---------- Observe (stepped visual) ---------- */
  const observe = mk(doc, 'section', 'lz-block lz-observe');
  observe.appendChild(mk(doc, 'h4', 'lz-sub', 'Observe'));
  observe.appendChild(mk(doc, 'p', 'lz-observe-intro', content.observe.intro));
  const stageHost = mk(doc, 'div', 'lz-stage');
  stageHost.setAttribute('data-stage', meta.id);
  observe.appendChild(stageHost);
  article.appendChild(observe);

  /* ---------- Explanation ---------- */
  const explain = mk(doc, 'section', 'lz-block lz-explain');
  explain.appendChild(mk(doc, 'h4', 'lz-sub', 'Explanation'));
  content.explain.forEach(block => {
    if (block.type === 'formula') {
      const f = mk(doc, 'p', 'lz-formula', block.text);
      f.setAttribute('dir', 'ltr');
      explain.appendChild(f);
    } else if (block.type === 'example') {
      const ex = mk(doc, 'div', 'lz-example');
      ex.appendChild(mk(doc, 'p', 'lz-ex-label', block.label || 'Worked example'));
      const ol = mk(doc, 'ol', 'lz-ex-lines');
      block.lines.forEach(line => ol.appendChild(mk(doc, 'li', null, line)));
      ex.appendChild(ol);
      explain.appendChild(ex);
    } else {
      explain.appendChild(mk(doc, 'p', 'lz-p', block.text));
    }
  });
  article.appendChild(explain);

  /* ---------- Common trap ---------- */
  const trap = mk(doc, 'aside', 'lz-trap');
  trap.setAttribute('role', 'note');
  trap.appendChild(mk(doc, 'p', 'lz-trap-label', content.trap.label || 'Common trap'));
  trap.appendChild(mk(doc, 'p', 'lz-trap-text', content.trap.text));
  article.appendChild(trap);

  /* ---------- Check-in ---------- */
  const check = mk(doc, 'section', 'lz-block lz-check');
  check.appendChild(mk(doc, 'h4', 'lz-sub', 'Check-in'));
  const cPrompt = mk(doc, 'p', 'lz-prompt', content.check.prompt);
  cPrompt.id = 'mcCheck-' + levelId + '-' + meta.id;
  check.appendChild(cPrompt);
  const cOpts = mk(doc, 'div', 'lz-options lz-check-options');
  cOpts.setAttribute('role', 'group');
  cOpts.setAttribute('aria-labelledby', cPrompt.id);
  const cFb = mk(doc, 'p', 'lz-feedback');
  cFb.setAttribute('role', 'status');
  cFb.setAttribute('aria-live', 'polite');
  content.check.options.forEach((opt, idx) => {
    const b = mk(doc, 'button', 'lz-opt');
    b.type = 'button';
    b.setAttribute('data-check-idx', String(idx));
    b.appendChild(mk(doc, 'span', 'lz-opt-text', opt.text));
    b.addEventListener('click', () => {
      markVisited();
      recordLessonCheckin(levelId, meta.id, !!opt.correct, SUBJECT);
      if (opt.correct) {
        for (const other of cOpts.querySelectorAll('.lz-opt')) {
          other.disabled = true;
          other.classList.remove('is-bad', 'is-picked');
        }
        b.classList.add('is-ok');
        cFb.className = 'lz-feedback good';
        cFb.textContent = 'Correct. ' + (opt.feedback || '') + ' Check-in complete.';
      } else {
        b.classList.add('is-bad');
        b.disabled = true;
        cFb.className = 'lz-feedback warn';
        cFb.textContent = 'Not quite. ' + (opt.feedback || '') + ' Try another option.';
      }
    });
    cOpts.appendChild(b);
  });
  check.appendChild(cOpts);
  check.appendChild(cFb);
  article.appendChild(check);

  /* ---------- Launch the live Monte Carlo Lab ---------- */
  const launch = mk(doc, 'section', 'lz-launch');
  launch.appendChild(mk(doc, 'h4', 'lz-sub', 'Try it in the Monte Carlo Lab'));
  launch.appendChild(mk(doc, 'p', 'lz-launch-hint', content.launch.hint));
  const link = mk(doc, 'a', 'lz-launch-btn', content.launch.label + ' →');
  link.setAttribute('href', content.launch.href);
  link.setAttribute('data-go-mc', '');
  link.setAttribute('data-launch-mc', meta.id);
  launch.appendChild(link);
  launch.appendChild(mk(doc, 'p', 'lz-launch-exp', 'Suggested experiment: ' + content.launch.experiment));
  article.appendChild(launch);

  return { article, stageHost, meta, content };
}

function renderLessons() {
  const mount = document.getElementById('mcLessonsMount');
  if (!mount) return;
  const doc = mount.ownerDocument;
  for (const s of steppers) {
    try { s.destroy(); } catch (e) {}
  }
  steppers = [];
  while (mount.firstChild) mount.removeChild(mount.firstChild);

  const shell = mk(doc, 'div', 'lz-shell mc-lz-shell');
  shell.setAttribute('lang', 'en');
  shell.setAttribute('dir', 'ltr');

  const top = mk(doc, 'div', 'lz-top');
  const cueHost = mk(doc, 'div', 'lz-cue');
  cueHost.id = 'mcLessonCurriculumCue';
  top.appendChild(cueHost);
  top.appendChild(mk(doc, 'h2', 'lz-h', 'Interactive Monte Carlo lessons'));
  const info = getCurriculumInfo(level);
  const lead = mk(doc, 'p', 'lz-lead', 'Four lessons rewritten for the level chosen in Settings → Curriculum (' + info.label + '). Each lesson runs Predict → Observe → Explanation → Common trap → Check-in → Live Lab launch. Lesson ticks are stored in this browser only.');
  top.appendChild(lead);
  const nav = mk(doc, 'nav', 'lz-nav');
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Jump to a Monte Carlo lesson');
  for (const meta of LESSON_META) {
    const btn = mk(doc, 'button', 'lz-nav-btn', meta.num + '. ' + meta.title);
    btn.type = 'button';
    btn.setAttribute('data-mc-lesson-jump', meta.id);
    nav.appendChild(btn);
  }
  top.appendChild(nav);
  shell.appendChild(top);

  for (const meta of LESSON_META) {
    const content = getLessonContent(level, meta.id);
    if (!content) continue;
    const built = buildLesson(doc, level, meta, content);
    shell.appendChild(built.article);
    const stepper = createStepper(built.stageHost, {
      id: 'mc-' + level + '-' + meta.id,
      label: 'Monte Carlo lesson ' + meta.num + ' animation: ' + content.title,
      steps: content.observe.steps,
      autoplayMs: 1900,
      build: stageEl => buildMcLessonStage(meta.id, level, { stage: stageEl })
    });
    if (stepper) steppers.push(stepper);
    refreshVisited(built.article, meta.id);
  }

  mount.appendChild(shell);
  mountCurriculumCue(cueHost, { variant: 'compact' });
}

export function openMcLesson(lessonId, opts) {
  if (typeof document === 'undefined') return false;
  const options = opts || {};
  const meta = metaFor(lessonId);
  if (!meta) return false;
  const article = document.getElementById('lesson-' + lessonId);
  if (!article) return false;
  recordLessonVisit(level || getCurriculum(), lessonId, SUBJECT);
  refreshVisited(article, lessonId);
  if (options.scroll !== false && typeof article.scrollIntoView === 'function') {
    try { article.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) { article.scrollIntoView(); }
  }
  const title = article.querySelector('.lz-title');
  if (title && typeof title.focus === 'function') {
    try { title.focus({ preventScroll: true }); } catch (e) {}
  }
  return true;
}

function onDocClick(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const revise = t.closest('[data-revise-lesson]');
  if (revise) {
    e.preventDefault();
    openMcLesson(revise.getAttribute('data-revise-lesson'), { scroll: true });
    return;
  }
  const jump = t.closest('[data-mc-lesson-jump]');
  if (jump) openMcLesson(jump.getAttribute('data-mc-lesson-jump'), { scroll: true });
}

export function initMcLessonsPanel() {
  if (typeof document === 'undefined') return null;
  const mount = document.getElementById('mcLessonsMount');
  if (!mount) return null;
  level = getCurriculum();
  renderLessons();
  if (!bound) {
    bound = true;
    onCurriculumChange(detail => {
      const nextId = detail && detail.id ? detail.id : getCurriculum();
      if (nextId !== level) {
        level = nextId;
        renderLessons();
      }
    });
    document.addEventListener('lln:progressclear', refreshVisitedAll);
    document.addEventListener('click', onDocClick);
  }
  return { renderLessons, openMcLesson };
}

export function initMcGuideExperience() {
  if (typeof document === 'undefined') return null;
  const lessons = initMcLessonsPanel();
  const quiz = initMcQuizPanel();
  return { lessons, quiz };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMcGuideExperience, { once: true });
  else initMcGuideExperience();
}
