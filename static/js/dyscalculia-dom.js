/* LLN dyscalculia-dom.js - DOM-level math decoration and formula callouts.
   Uses relative imports only and keeps no window globals. */
import { isDyscalculia } from './util.js';
import { t } from './i18n.js';

/* Prose and formula containers that can hold mathematical notation. The first
   block is the original set; the rest are verified prose containers across the
   seven pages (cards, notes, callouts, guide tabs, readouts, feedback). */
const MATH_CONTAINER_LIST = [
  '.math-block', '.formula', '.dys-callout', '.working-out-steps', '#questionPrompt', '.mc-readouts',
  '.guide-card p', '.guide-card li', '.helper-note', '.explainer-copy',
  '.card p', '.card li', '.card dd', '.card figcaption',
  '.card-wide p', '.card-wide li', '.card-wide figcaption',
  '.callout', '.note', '.footnote', '.hint', '.conv-note',
  '.lead', '.panel-intro', '.hero p',
  '.mc-desc', '.mc-integrand-desc', '#mcIntegrandDesc', '#mcStageTitle', '.mc-tooltip',
  '.privacy-section p', '.privacy-section li',
  '.site-footer', '.q-feedback', '#answerFeedback', '#gapPill', '.wheel-status', '.ins-sub', '.ins-val'
];
const MATH_CONTAINERS = MATH_CONTAINER_LIST.join(', ');
/* Code, controls, media, pre-formatted math markup and generated numeric spans
   are never tokenised, so code samples, URLs, attributes, localStorage keys and
   existing wrappers stay untouched. */
const SKIP_ANCESTORS = 'script, style, svg, canvas, title, desc, button, input, textarea, select, option, code, pre, kbd, samp, a, var, sub, sup, .math-num, .math-op, .num-pill, .num-iso, .mono, .lln-lang, .math-frac, .math-sqrt, .dys-shape, .dys-nat, [data-no-math]';
const CALLOUT_PANELS = '#panelLearn, #panelMaths, #panelExamples, #panelIntegral, #panelBuffon, #panelBudget, #panelDart';
const SHOW_TEXT = 4;

/* Tokenizer: numbers, identifiers (with combining marks/unix subscripts/`_x`),
   Greek math symbols (single letters that are not inside Greek words), root and
   calculus symbols, percent, and operator characters. */
const TOKEN_RE = /(\d{1,3}(?:[,\u00A0\u202F]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)|([A-Za-z]+(?:[\u0300-\u036f]|[\u2080-\u209F]+|_[A-Za-z0-9]+)*)|([πσμΣρλθφ][\u0300-\u036f]*)|([√∫∝⇒∞])|(%)|([=≠≈≤≥×÷·±+−<>\-\/:–])|(\s+)|([\s\S])/y;

const STRONG_OPERATORS = new Set(['=', '≠', '≈', '≤', '≥', '×', '÷', '±', '−', '√', '∫', '∝', '⇒']);
const MATH_IDENTIFIERS = new Set(['SE', 'SD', 'SDs', 'RMS', 'CI', 'EE', 'ET', 'EP', 'ES', 'min', 'max', 'log', 'ln', 'sin', 'cos', 'tan', 'exp', 'Var']);
/* Standalone single-letter variables accepted even without a neighbouring
   operator. Lowercase/uppercase a, e, i, o, u, y are left to context checks. */
const STRONG_VARS = new Set(['n', 'p', 'k', 'x', 't', 'd', 'l', 'h', 's', 'r', 'z', 'q', 'P', 'N', 'S', 'X', 'K', 'L', 'C', 'R', 'T', 'B', 'D', 'F', 'G', 'H', 'J', 'M', 'Q', 'U', 'V', 'W', 'Y', 'Z']);
const GREEK_SET = new Set(['π', 'σ', 'μ', 'Σ', 'ρ', 'λ', 'θ', 'φ']);
const MATH_HINT_RE = /[0-9πσμΣρλθφ√∫∝⇒∞%±×÷≠≈≤≥−·+=<>/:–]|[\u2080-\u209F\u0300-\u036f]/;

function unwrapElement(el) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
  if (typeof parent.normalize === 'function') parent.normalize();
}

function isGreekLetter(ch) {
  return !!ch && /[\u0370-\u03FF\u1F00-\u1FFF]/.test(ch);
}

function isWordChar(ch) {
  return !!ch && /[A-Za-z]/.test(ch);
}

/* Returns true when a letter token is a variable rather than ordinary prose. */
function baseLetterCount(raw) {
  const base = raw.replace(/[\u0300-\u036f\u2080-\u209F]|_[A-Za-z0-9]+/g, '');
  return base;
}

function tokenize(text) {
  const tokens = [];
  const re = new RegExp(TOKEN_RE.source, 'y');
  let pos = 0;
  while (pos < text.length) {
    re.lastIndex = pos;
    const m = re.exec(text);
    if (!m) break;
    const raw = m[0];
    const start = pos;
    const end = pos + raw.length;
    pos = end;
    let type = 'punct';
    let rawKind = '';
    if (m[1] !== undefined) { type = 'num'; rawKind = 'num'; }
    else if (m[2] !== undefined) { type = 'word'; }
    else if (m[3] !== undefined) {
      const prevCh = text[start - 1];
      const nextCh = text[end];
      if (isGreekLetter(prevCh) || isGreekLetter(nextCh)) type = 'word';
      else { type = 'greek'; rawKind = 'num'; }
    }
    else if (m[4] !== undefined) { type = 'sym'; rawKind = m[4] === '∞' ? 'num' : 'op'; }
    else if (m[5] !== undefined) { type = 'sym'; rawKind = 'op'; }
    else if (m[6] !== undefined) { type = 'opchar'; rawKind = m[6]; }
    else if (m[7] !== undefined) { type = 'space'; }
    else { type = 'punct'; rawKind = raw; }
    tokens.push({ type, raw, rawKind, start, end, kind: null, merged: false });
  }
  return tokens;
}

function decorateTextNode(node) {
  const text = node.nodeValue;
  if (!text || !MATH_HINT_RE.test(text)) return;
  const doc = node.ownerDocument;
  const tokens = tokenize(text);
  if (!tokens.length) return;

  const sigPrev = (i) => {
    for (let j = i - 1; j >= 0; j--) {
      if (tokens[j].type === 'space' || tokens[j].type === 'merged') continue;
      return tokens[j];
    }
    return null;
  };
  const sigNext = (i) => {
    for (let j = i + 1; j < tokens.length; j++) {
      if (tokens[j].type === 'space' || tokens[j].type === 'merged') continue;
      return tokens[j];
    }
    return null;
  };
  const adjacent = (a, b) => !!a && !!b && a.end === b.start;

  /* Pass 0: attach a leading sign directly to its number (-50.8, −3.8). */
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type !== 'opchar' || (tok.raw !== '-' && tok.raw !== '−')) continue;
    const next = tokens[i + 1];
    if (!next || next.type !== 'num' || next.start !== tok.end) continue;
    const prev = sigPrev(i);
    const prevIsOperand = prev && !prev.merged && (
      prev.type === 'num' || prev.type === 'greek' ||
      (prev.type === 'punct' && (prev.raw === ')' || prev.raw === ']' || prev.raw === '%')) ||
      (prev.type === 'word' && (prev.kind === 'num' || prev.raw === 'e'))
    );
    if (prevIsOperand) continue;
    tok.kind = null;
    tok.merged = true;
    tok.type = 'num';
    tok.kind = 'num';
    tok.end = next.end;
    tok.raw = text.slice(tok.start, tok.end);
    next.merged = true;
    next.kind = null;
    /* Skip the merged number token by rewriting it to empty space-less chunk. */
    next.type = 'merged';
    next.raw = '';
  }

  /* Pass 1: strong tokens. */
  for (const tok of tokens) {
    if (tok.type === 'merged') continue;
    if (tok.type === 'num' || tok.type === 'greek') { tok.kind = 'num'; continue; }
    if (tok.type === 'sym') { tok.kind = tok.rawKind; continue; }
    if (tok.type === 'opchar') {
      if (tok.raw === '%') { tok.kind = 'op'; tok.type = 'sym'; }
      else if (STRONG_OPERATORS.has(tok.raw)) { tok.kind = 'op'; }
      continue;
    }
    if (tok.type === 'word') {
      const base = baseLetterCount(tok.raw);
      if (MATH_IDENTIFIERS.has(tok.raw)) tok.kind = 'num';
      else if (base.length !== 1) continue;
      else if (base !== tok.raw) tok.kind = 'num'; /* p̂, x̄, p_i, A_i, SE₂ handled above */
    }
  }

  const isOperand = (tok) => {
    if (!tok || tok.type === 'merged' || tok.type === 'space') return false;
    if (tok.kind === 'num') return true;
    if (tok.raw === '√') return true;
    if (tok.type === 'punct' && (tok.raw === ')' || tok.raw === ']')) return true;
    return false;
  };
  const isOpen = (tok) => !!tok && tok.type === 'punct' && (tok.raw === '(' || tok.raw === '[' || tok.raw === '|');
  const isOp = (tok) => !!tok && tok.type !== 'merged' && tok.kind === 'op';

  let changed = true;
  for (let pass = 0; pass < 6 && changed; pass++) {
    changed = false;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.kind || tok.type === 'merged' || tok.type === 'space' || tok.type === 'punct') continue;
      const prev = sigPrev(i);
      const next = sigNext(i);
      const prevCh = text[tok.start - 1] || '';
      const nextCh = text[tok.end] || '';

      if (tok.type === 'opchar') {
        const ch = tok.raw;
        if (ch === '+') {
          if (/\d/.test(nextCh) || isOperand(prev) || isOperand(next) || isOp(prev) && isOperand(next) || isOpen(prev) && isOperand(next) || isOperand(prev) && isOpen(next)) {
            tok.kind = 'op'; changed = true;
          }
        } else if (ch === '·') {
          if ((isOperand(prev) || isOpen(prev)) && (isOperand(next) || isOpen(next))) {
            tok.kind = 'op'; changed = true;
          }
        } else if (ch === '/') {
          if ((isOperand(prev) || isOpen(prev)) && (isOperand(next) || isOpen(next))) {
            tok.kind = 'op'; changed = true;
          }
        } else if (ch === ':') {
          if (prev && next && prev.type === 'num' && next.type === 'num') {
            const spacedBefore = tok.start > prev.end;
            const spacedAfter = next.start > tok.end;
            if (spacedBefore && spacedAfter) { tok.kind = 'op'; changed = true; }
          }
        } else if (ch === '<' || ch === '>') {
          if ((isOperand(prev) || isOpen(prev)) && (isOperand(next) || isOpen(next))) {
            tok.kind = 'op'; changed = true;
          }
        } else if (ch === '–') {
          if (isOperand(prev) && isOperand(next)) { tok.kind = 'op'; changed = true; }
        } else if (ch === '-') {
          if (!isWordChar(prevCh) && !isWordChar(nextCh) && isOperand(prev) && isOperand(next)) {
            tok.kind = 'op'; changed = true;
          } else if (!isWordChar(prevCh) && /\d/.test(nextCh)) {
            tok.kind = 'op'; changed = true;
          }
        }
        continue;
      }

      if (tok.type === 'word') {
        const base = baseLetterCount(tok.raw);
        if (base.length !== 1) continue;
        if (tok.kind) continue;
        const strong = STRONG_VARS.has(base);
        const letter = base;
        if (strong) {
          /* A single strong variable letter directly inside a word fragment is
             already tokenised as a word; accept unless it touches letters. */
          if (isWordChar(prevCh) || isWordChar(nextCh)) continue;
          tok.kind = 'num'; changed = true;
          continue;
        }
        /* Context-only variables (a, e, f, g, i, x ...): only next to operators
           or brackets, never before a plain number or ordinary word. */
        if (isWordChar(prevCh) || isWordChar(nextCh)) continue;
        if (letter === 'I' || (letter === 'a' && !isOp(next) && !isOpen(next))) continue;
        const prevOk = isOp(prev) || isOpen(prev);
        const nextOk = isOp(next) || isOpen(next);
        if (prevOk || nextOk) { tok.kind = 'num'; changed = true; }
      }
    }
    /* Brackets do not get wrapped, but treat a closing bracket/paren that
       follows a decorated token as part of the expression for further passes. */
  }

  /* Build runs of connected math tokens. A run keeps multi-token expressions
     such as 1/√n, P ± 1.96 or [−1, 1] × [−1, 1] in left-to-right order inside
     right-to-left prose (the .math-run wrapper is isolated LTR in CSS). Brackets
     and punctuation stay as plain text, so sentence punctuation and closing
     brackets keep their original attachment and spacing. */
  const marks = [];
  for (const tok of tokens) {
    if (tok.kind && tok.raw) marks.push(tok);
  }
  if (!marks.length) return;
  const GAP_RE = /^[\s()[\]{},|]*$/;
  const runs = [];
  let cur = null;
  for (const tok of marks) {
    if (!cur) { cur = { marks: [tok] }; continue; }
    const gap = text.slice(cur.marks[cur.marks.length - 1].end, tok.start);
    if (GAP_RE.test(gap)) cur.marks.push(tok);
    else { runs.push(cur); cur = { marks: [tok] }; }
  }
  if (cur) runs.push(cur);
  for (const run of runs) {
    const first = run.marks[0];
    const lastTok = run.marks[run.marks.length - 1];
    let start = first.start;
    let end = lastTok.end;
    while (start > 0 && '([{|'.includes(text[start - 1])) start--;
    while (end < text.length && ')]}|'.includes(text[end])) end++;
    run.start = start;
    run.end = end;
    run.wrap = run.marks.length > 1 || start < first.start || end > lastTok.end;
  }
  const frag = doc.createDocumentFragment();
  let last = 0;
  for (const run of runs) {
    if (run.start < last) continue;
    if (run.start > last) frag.appendChild(doc.createTextNode(text.slice(last, run.start)));
    const target = run.wrap ? doc.createElement('span') : frag;
    if (run.wrap) target.className = 'math-run';
    let cursor = run.start;
    for (const tok of run.marks) {
      if (tok.start > cursor) target.appendChild(doc.createTextNode(text.slice(cursor, tok.start)));
      const span = doc.createElement('span');
      span.className = tok.kind === 'num' ? 'math-num' : 'math-op';
      span.textContent = text.slice(tok.start, tok.end);
      target.appendChild(span);
      cursor = tok.end;
    }
    if (cursor < run.end) target.appendChild(doc.createTextNode(text.slice(cursor, run.end)));
    if (run.wrap) frag.appendChild(target);
    last = run.end;
  }
  if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
  node.parentNode.replaceChild(frag, node);
}

export function decorateMathDom(root = document) {
  if (!root) return;
  if (root.nodeType === 1 && root.matches && root.matches('.math-num, .math-op, .math-run')) {
    const parent = root.parentNode;
    unwrapElement(root);
    if (!parent) return;
    root = parent;
  }
  if (root.querySelectorAll) {
    for (const span of Array.from(root.querySelectorAll('.math-num, .math-op, .math-run'))) unwrapElement(span);
  }
  if (!isDyscalculia()) return;
  if (!root.querySelectorAll) return;
  const containers = [];
  if (root.nodeType === 1 && root.matches && root.matches(MATH_CONTAINERS)) containers.push(root);
  containers.push(...root.querySelectorAll(MATH_CONTAINERS));
  const seen = new Set();
  for (const container of containers) {
    const doc = container.ownerDocument;
    if (!doc || typeof doc.createTreeWalker !== 'function') continue;
    const walker = doc.createTreeWalker(container, SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      if (seen.has(n)) continue;
      seen.add(n);
      const parent = n.parentElement;
      if (parent && parent.closest(SKIP_ANCESTORS)) continue;
      nodes.push(n);
    }
    for (const node of nodes) {
      if (node.parentNode) decorateTextNode(node);
    }
  }
}

function matchesCalloutConcepts(text) {
  const found = [];
  if (/\b(?:SE|EE|ET|EP|ES)\b/.test(text) || /standard error|standardfehler|error est[áa]ndar|error t[íi]pico|erreur type|errore standard|erro padr[ãa]o|стандартная ошибка/i.test(text) || /√\s*n\b|σ\s*\/\s*√\s*n/i.test(text)) found.push('se');
  if (/1[.,]96|95\s*%|confidence band|sampling band/i.test(text)) found.push('band95');
  const walkContext = /walk|random|distance|diffusion|spread/i.test(text);
  if (/\bRMS\b/i.test(text) || (walkContext && (/√\s*k\b/i.test(text) || /√\s*N\b/i.test(text)))) found.push('rms');
  return found;
}

export function renderFormulaCallouts(root = document) {
  if (!root) return;
  if (root.querySelectorAll) {
    for (const old of Array.from(root.querySelectorAll('[data-dys-callout]'))) old.remove();
  }
  if (!isDyscalculia()) return;
  if (!root.querySelectorAll) return;
  const panels = [];
  if (root.nodeType === 1 && root.matches && root.matches(CALLOUT_PANELS)) panels.push(root);
  panels.push(...root.querySelectorAll(CALLOUT_PANELS));
  const blocks = [];
  const seen = new Set();
  for (const panel of panels) {
    for (const block of panel.querySelectorAll('.math-block, .formula')) {
      if (seen.has(block)) continue;
      const ancestor = block.parentElement && block.parentElement.closest('.math-block, .formula');
      if (ancestor && panel.contains(ancestor)) continue;
      seen.add(block);
      blocks.push({ panel, block });
    }
  }
  const priority = ['se', 'band95', 'rms'];
  blocks.forEach(({ panel, block }, index) => {
    const concepts = matchesCalloutConcepts(block.textContent || '');
    const chosen = priority.filter((key) => concepts.includes(key)).slice(0, 2);
    let anchor = block;
    const panelKey = panel.id || 'root';
    chosen.forEach((key) => {
      const aside = block.ownerDocument.createElement('aside');
      aside.className = 'dys-callout';
      aside.setAttribute('role', 'note');
      aside.setAttribute('data-dys-callout', key);
      aside.setAttribute('data-dys-callout-key', panelKey + ':' + index + ':' + key);
      const label = block.ownerDocument.createElement('span');
      label.className = 'dys-callout-label';
      label.textContent = t('dys.explain.label');
      const body = block.ownerDocument.createElement('span');
      body.textContent = t('dys.explain.' + key);
      aside.appendChild(label);
      aside.appendChild(body);
      if (anchor.parentNode) anchor.insertAdjacentElement('afterend', aside);
      anchor = aside;
    });
  });
  decorateMathDom(root);
}
