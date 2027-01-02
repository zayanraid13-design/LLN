/* LLN mc-quiz-helpers.js - option builders for the Monte Carlo template bank. Node-safe, LF. */

import { fmtFixed, pctText, fracText } from './quiz-engine.js';

export function opt(text, correct) { return { text: String(text), correct: !!correct }; }
export function wrong(text, why) { return { text: String(text), correct: false, why: why || null }; }

export function numCand(value, dp, why) {
  if (!Number.isFinite(value)) return null;
  return { text: fmtFixed(value, dp), why: why || null };
}

export function pctCand(value, dp, why) {
  if (!Number.isFinite(value)) return null;
  return { text: pctText(value, dp), why: why || null };
}

export function fracCand(num, den, why) {
  if (!(den > 0) || !(num >= 0)) return null;
  return { text: fracText(num, den), why: why || null };
}

export function textCand(text, why) {
  if (typeof text !== 'string' || !text.trim()) return null;
  return { text, why: why || null };
}

export function pickWrongs(correctText, candidates) {
  const seen = new Set([String(correctText)]);
  const out = [];
  for (const c of candidates) {
    if (!c || c.text == null) continue;
    const text = String(c.text).trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(wrong(text, c.why || null));
    if (out.length === 3) break;
  }
  return out;
}

export function plainOptions(correctText, candidates) {
  return [opt(correctText, true)].concat(pickWrongs(correctText, candidates));
}

export function summaryText(correctText, candidates) {
  return plainOptions(correctText, candidates);
}

export { fmtFixed, pctText, fracText };
