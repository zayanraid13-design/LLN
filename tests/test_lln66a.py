# tests/test_lln66a.py
"""LLN-6.6A tests: 5-level curriculum, interactive lessons, non-repeating LLN diagnostic
engine/bank, Python exact-math cross-checks, static locks and integration wiring.

Exact maths in this file uses Python's fractions / math.comb / math.erfc, so every lesson
worked example and every generated procedural quiz item is verified independently of JS.
"""

import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "static" / "js"
STATIC_DIR = ROOT / "static"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"

LEVELS = ["ks3", "gcse-f", "gcse-h", "alevel-maths", "further-stats"]
LESSON_IDS = ["lesson1", "lesson2", "lesson3", "lesson4"]
NEW_MODULES = [
    "curriculum.js",
    "lesson-anims.js",
    "quiz-engine.js",
    "quiz-bank-lln.js",
    "lln-lesson-content.js",
    "lln-lesson-anims.js",
    "lln-lessons.js",
]
PRIVACY_NOTICE = "Private: marked locally in your browser — nothing leaves your device."
IMMUTABLES = {
    "static/js/vendor/chart.umd.min.js": (205100, "1cf6a486f532e8023f15f24f3b627417da02ba0cbb581c1ef1c92cad9162efb3"),
    "og-cover.png": (129834, "0ce07153f74e50f4e4112308f69df1c79c85d4317511a24dce5ad3fdfd268e9d"),
    "googleca8d77acc16729dc.html": (53, "7f29a6c0c8b58216fa35eeb3797da727f1d5f8bf40c27587a6c30793838aa987"),
    "robots.txt": (86, "b47b43342df528102f2b73324016762894045c7b6b736a82e0dd625bc2bf6501"),
    "sitemap.xml": (935, "1d0ddeaf234b57577462b9fcbd0156052a0741c4c2de7122e6b329955770a1cb"),
    "_headers": (303, "f3f704df5d4c5415be29a0333d87e0a73e0f6a35bb756b8c3e10aca87af79757"),
}


# ============================ Python exact maths helpers ============================

def round_frac(x, dp):
    """Round a Fraction or float half-up (matching JS roundDp with its 1e-9 nudge) to dp places."""
    scale = 10 ** dp
    if isinstance(x, Fraction):
        y = x * scale
        n, d = y.numerator, y.denominator
        sign = -1 if n < 0 else 1
        q, r = divmod(abs(n), d)
        if 2 * r >= d:
            q += 1
        return Fraction(sign * q, scale)
    scaled = float(x) * scale
    q = math.floor(scaled + 0.5 + 1e-9) if scaled >= 0 else -math.floor(-scaled + 0.5 + 1e-9)
    return Fraction(int(q), scale)


def fixed_str(x, dp):
    r = round_frac(x, dp)
    scale = 10 ** dp
    q = r.numerator * scale // r.denominator
    sign = "-" if q < 0 else ""
    q = abs(q)
    if dp == 0:
        return sign + str(q)
    return sign + str(q // scale) + "." + str(q % scale).zfill(dp)


def fmt_fixed(x, dp):
    s = fixed_str(x, dp)
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def pct_text(x_percent, dp=0):
    return fmt_fixed(x_percent, dp) + "%"


def frac_text(num, den):
    f = Fraction(num, den)
    return "%d/%d" % (f.numerator, f.denominator)


def binom_pmf(n, k, p):
    if k < 0 or k > n:
        return Fraction(0)
    return Fraction(math.comb(n, k)) * (p ** k) * ((1 - p) ** (n - k))


def binom_cdf(n, k, p):
    return sum((binom_pmf(n, i, p) for i in range(0, k + 1)), Fraction(0))


def binom_tail_ge(n, k, p):
    return sum((binom_pmf(n, i, p) for i in range(k, n + 1)), Fraction(0))


def normal_upper(z):
    return 0.5 * math.erfc(z / math.sqrt(2.0))


def se_prob(p, n):
    return math.sqrt(float(p) * (1 - float(p)) / n)


def se_frac(pn, pd, n):
    return se_prob(Fraction(pn, pd), n)


def expect_substrings(desc):
    """Return the exact strings the correct option must contain for a math descriptor."""
    t = desc["type"]
    if t == "prob-frac":
        return [frac_text(desc["num"], desc["den"])]
    if t == "freq-percent":
        return [pct_text(Fraction(desc["k"], desc["n"]) * 100, desc["dp"])]
    if t == "expected-count":
        return [fmt_fixed(Fraction(desc["n"] * desc["num"], desc["den"]), desc["dp"])]
    if t == "compare-frac":
        a = Fraction(desc["aN"], desc["aD"])
        b = Fraction(desc["bN"], desc["bD"])
        return ["Spinner A" if a > b else "Spinner B"]
    if t == "max-count":
        counts = desc["counts"]
        return [desc["names"][counts.index(max(counts))]]
    if t == "independence":
        return ["Yes" if desc["expect"] == "yes" else "No"]
    if t == "base-rate":
        pop, prev, sens, fpr = desc["pop"], desc["prevPct"], desc["sensPct"], desc["fprPct"]
        affected = Fraction(pop) * Fraction(prev, 100)
        detected = affected * Fraction(sens, 100)
        healthy = pop - affected
        false_pos = healthy * Fraction(fpr, 100)
        return [pct_text(detected / (detected + false_pos) * 100, desc["dp"])]
    if t == "band-edge":
        p = Fraction(desc["pNum"], desc["pDen"])
        se = se_prob(p, desc["n"])
        z = desc["z"]
        edge = (float(p) + z * se) if desc.get("side", "hi") == "hi" else (float(p) - z * se)
        value = edge * 100 + desc["add"] if desc.get("side", "hi") == "hi" else edge * 100 - desc["add"]
        return [pct_text(value, desc["dp"])]
    if t == "band-ratio":
        return [fmt_fixed(math.sqrt(desc["nB"] / desc["nA"]), 0) + " times as wide"]
    if t == "band-normal":
        p = Fraction(desc["pNum"], desc["pDen"])
        se = se_prob(p, desc["n"])
        lo = max(0.0, float(p) - desc["z"] * se)
        hi = min(1.0, float(p) + desc["z"] * se)
        return [pct_text(lo * 100, desc["dp"]) + " to " + pct_text(hi * 100, desc["dp"])]
    if t == "band-mean-text":
        se = desc["sigma"] / math.sqrt(desc["n"])
        lo = desc["mu"] - desc["z"] * se
        hi = desc["mu"] + desc["z"] * se
        return [fmt_fixed(lo, desc["dp"]) + " to " + fmt_fixed(hi, desc["dp"])]
    if t == "binom-pmf":
        p = Fraction(desc["pNum"], desc["pDen"])
        return [fixed_str(binom_pmf(desc["n"], desc["k"], p), desc["dp"])]
    if t == "binom-cdf":
        p = Fraction(desc["pNum"], desc["pDen"])
        val = binom_tail_ge(desc["n"], desc["k"], p) if desc.get("tail") == "ge" else binom_cdf(desc["n"], desc["k"], p)
        return [fixed_str(val, desc["dp"])]
    if t == "binom-critical":
        n = desc["n"]
        p = Fraction(desc["pNum"], desc["pDen"])
        per_tail = Fraction(desc["alpha"]) / (2 if desc["tails"] == 2 else 1)
        tol = Fraction(1, 10 ** 12)
        upper = None
        lower = None
        if desc["dir"] in ("upper", "two"):
            for k in range(n, -1, -1):
                if binom_tail_ge(n, k, p) <= per_tail + tol:
                    upper = k
        if desc["dir"] in ("lower", "two"):
            for k in range(0, n + 1):
                if binom_cdf(n, k, p) <= per_tail + tol:
                    lower = k
        if desc["dir"] == "upper":
            return ["X ≥ %d" % upper]
        if desc["dir"] == "lower":
            return ["X ≤ %d" % lower]
        return ["X ≤ %d or X ≥ %d" % (lower, upper)]
    if t == "binom-pvalue":
        n, k = desc["n"], desc["k"]
        p = Fraction(desc["pNum"], desc["pDen"])
        if desc["tails"] == 2:
            pv = min(Fraction(1), 2 * min(binom_cdf(n, k, p), binom_tail_ge(n, k, p)))
        elif desc["dir"] == "lower":
            pv = binom_cdf(n, k, p)
        else:
            pv = binom_tail_ge(n, k, p)
        return [fixed_str(pv, desc["dp"])]
    if t == "binom-mean":
        return [fmt_fixed(Fraction(desc["n"] * desc["pNum"], desc["pDen"]), desc["dp"])]
    if t == "binom-var":
        p = Fraction(desc["pNum"], desc["pDen"])
        return [fmt_fixed(desc["n"] * p * (1 - p), desc["dp"])]
    if t == "var-mean":
        return [fmt_fixed(Fraction(desc["variance"], desc["n"]), desc["dp"])]
    if t == "se-mean":
        return [fmt_fixed(desc["sigma"] / math.sqrt(desc["n"]), desc["dp"])]
    if t == "se-prob-dec":
        return [fixed_str(se_frac(desc["pNum"], desc["pDen"], desc["n"]), desc["dp"])]
    if t == "normal-upper":
        se = desc["sigma"] / math.sqrt(desc["n"])
        z = (desc["x"] - desc["mu"]) / se
        return [fixed_str(normal_upper(z), desc["dp"])]
    if t == "chebyshev":
        return [pct_text(Fraction(100, desc["k"] * desc["k"]), desc["dp"])]
    raise AssertionError("unhandled math descriptor type: %s" % t)


def eval_lesson_fact(f):
    """Return the expected display string for a lesson mathFacts entry (None for erfc-free forms only)."""
    t = f["type"]
    if t == "prob-frac":
        return frac_text(f["num"], f["den"])
    if t == "prob-percent":
        return pct_text(Fraction(f["num"], f["den"]) * 100, f.get("dp", 0))
    if t == "freq-percent":
        return pct_text(Fraction(f["k"], f["n"]) * 100, f.get("dp", 0))
    if t == "expected-count":
        return fmt_fixed(Fraction(f["n"] * f["num"], f["den"]), f["dp"])
    if t == "dilution-pct":
        return pct_text(Fraction(f["h1"] + f["h2"], f["n1"] + f["n2"]) * 100, f["dp"])
    if t == "extra-pp":
        return fmt_fixed(Fraction(100, f["n"]), f["dp"])
    if t == "band-normal":
        p = Fraction(f["pNum"], f["pDen"])
        se = se_prob(p, f["n"])
        lo = max(0.0, float(p) - f["z"] * se)
        hi = min(1.0, float(p) + f["z"] * se)
        return pct_text(lo * 100, f["dp"]) + " to " + pct_text(hi * 100, f["dp"])
    if t == "band-exact":
        p = Fraction(f["pNum"], f["pDen"])
        alpha = Fraction(1, 40)
        k_lo = next((k for k in range(f["n"] + 1) if binom_cdf(f["n"], k, p) > alpha), 0)
        k_hi = next((k for k in range(f["n"], -1, -1) if binom_tail_ge(f["n"], k, p) > alpha), f["n"])
        return pct_text(Fraction(k_lo, f["n"]) * 100, 0) + " to " + pct_text(Fraction(k_hi, f["n"]) * 100, 0)
    if t == "se-mean":
        return fmt_fixed(f["sigma"] / math.sqrt(f["n"]), f["dp"])
    if t == "se-prob-dec":
        return fixed_str(se_frac(f["pNum"], f["pDen"], f["n"]), f["dp"])
    if t == "var-mean":
        return fmt_fixed(Fraction(f["variance"], f["n"]), f["dp"])
    if t == "var-prop":
        p = Fraction(f["pNum"], f["pDen"])
        return fixed_str(p * (1 - p) / f["n"], f["dp"])
    if t in ("binom-mean",):
        return fmt_fixed(Fraction(f["n"] * f["pNum"], f["pDen"]), f["dp"])
    if t in ("binom-var",):
        p = Fraction(f["pNum"], f["pDen"])
        return fmt_fixed(f["n"] * p * (1 - p), f["dp"])
    if t == "binom-pmf":
        return fixed_str(binom_pmf(f["n"], f["k"], Fraction(f["pNum"], f["pDen"])), f["dp"])
    if t == "binom-cdf":
        p = Fraction(f["pNum"], f["pDen"])
        val = binom_tail_ge(f["n"], f["k"], p) if f.get("tail") == "ge" else binom_cdf(f["n"], f["k"], p)
        return fixed_str(val, f["dp"])
    if t == "binom-tail-ge":
        return fixed_str(binom_tail_ge(f["n"], f["k"], Fraction(f["pNum"], f["pDen"])), f["dp"])
    if t == "binom-pvalue":
        n, k = f["n"], f["k"]
        p = Fraction(f["pNum"], f["pDen"])
        if f["tails"] == 2:
            pv = min(Fraction(1), 2 * min(binom_cdf(n, k, p), binom_tail_ge(n, k, p)))
        else:
            pv = binom_cdf(n, k, p) if f.get("dir") == "lower" else binom_tail_ge(n, k, p)
        return fixed_str(pv, f["dp"])
    if t == "binom-critical":
        n = f["n"]
        p = Fraction(f["pNum"], f["pDen"])
        alpha = Fraction(f["alphaNum"], f["alphaDen"])
        per_tail = alpha / (2 if f["tails"] == 2 else 1)
        tol = Fraction(1, 10 ** 12)
        upper = None
        for k in range(n, -1, -1):
            if binom_tail_ge(n, k, p) <= per_tail + tol:
                upper = k
        lower = None
        for k in range(0, n + 1):
            if binom_cdf(n, k, p) <= per_tail + tol:
                lower = k
        if f["dir"] == "upper":
            return "X ≥ %d" % upper
        if f["dir"] == "lower":
            return "X ≤ %d" % lower
        return "X ≤ %d or X ≥ %d" % (lower, upper)
    if t == "chebyshev":
        return pct_text(Fraction(100, f["k"] * f["k"]), f["dp"])
    if t == "normal-upper":
        se = f["sigma"] / math.sqrt(f["n"])
        return fixed_str(normal_upper((f["x"] - f["mu"]) / se), f["dp"])
    if t == "normal-upper-z":
        return fixed_str(normal_upper(f["z"]), f["dp"])
    if t == "band-mean-text":
        se = f["sigma"] / math.sqrt(f["n"])
        return fmt_fixed(f["mu"] - f["z"] * se, f["dp"]) + " to " + fmt_fixed(f["mu"] + f["z"] * se, f["dp"])
    raise AssertionError("unhandled lesson fact type: %s" % t)


# ============================ Node harness ============================

NODE_HARNESS = r"""
import * as engine from './quiz-engine.js';
import * as bank from './quiz-bank-lln.js';
import * as content from './lln-lesson-content.js';
import * as curr from './curriculum.js';

const levels = curr.CURRICULUM_IDS.slice();
const out = {
  defaultCurriculum: curr.DEFAULT_CURRICULUM,
  curriculumIds: levels,
  curriculumKeys: Object.keys(curr).sort(),
  engineKeys: Object.keys(engine).sort(),
  animKeys: Object.keys(await import('./lesson-anims.js')).sort(),
  bankKeys: Object.keys(bank).sort(),
  templateCounts: bank.LLN_TEMPLATE_COUNTS,
  quizStorageKeys: engine.QUIZ_STORAGE_KEYS,
  progressKeys: engine.PROGRESS_KEYS,
  privacyNotice: engine.PRIVACY_NOTICE,
  clearType: typeof engine.clearAllLocalProgress,
  lessons: {},
  attempts: {},
  retries: {},
  letters: {},
  templateSpace: {}
};

function slimItem(it) {
  return {
    templateId: it.templateId, level: it.level, key: it.key, signature: it.signature,
    topic: it.topic, misconception: it.misconception, lessonId: it.lessonId,
    prompt: it.prompt, explanation: it.explanation, trap: it.trap,
    options: it.options.map(o => ({ text: o.text, correct: !!o.correct, letter: o.letter, why: o.why || null, misconception: o.misconception || null })),
    correctIndex: it.correctIndex, correctLetter: it.correctLetter, math: it.math || null
  };
}

for (const lvl of levels) {
  out.lessons[lvl] = content.LESSON_IDS.map(id => {
    const c = content.getLessonContent(lvl, id);
    return {
      id, title: c.title, goal: c.goal,
      formulas: c.explain.filter(b => b.type === 'formula').map(b => b.text),
      captions: c.observe.steps.map(s => s.caption),
      text: content.lessonText(c),
      mathFacts: c.mathFacts,
      checkPrompt: c.check.prompt,
      check: c.check.options.map(o => ({ text: o.text, correct: !!o.correct })),
      predict: c.predict.options.map(o => ({ text: o.text, ok: !!o.ok })),
      launch: c.launch
    };
  });

  engine.clearAllLocalProgress();
  out.attempts[lvl] = [];
  for (let r = 0; r < 5; r++) {
    const att = engine.startAttempt({ subjectId: 'lln', levelId: lvl, templates: bank.LLN_TEMPLATES, count: 8 });
    out.attempts[lvl].push(att.items.map(slimItem));
  }

  const att = engine.startAttempt({ subjectId: 'lln', levelId: lvl, templates: bank.LLN_TEMPLATES, count: 8 });
  const answers = att.items.map((it, i) => ({ chosen: i === 1 ? (it.correctIndex + 1) % 4 : it.correctIndex }));
  const retry = engine.retryFromAttempt(att, answers, { subjectId: 'lln', levelId: lvl, templates: bank.LLN_TEMPLATES });
  out.retries[lvl] = {
    originals: att.items.map(it => ({ signature: it.signature, topic: it.topic, misconception: it.misconception })),
    items: retry ? retry.items.map(slimItem) : [],
    sourceTags: retry ? retry.sourceTags : null
  };

  engine.clearAllLocalProgress();
  out.letters[lvl] = { A: 0, B: 0, C: 0, D: 0 };
  for (let r = 0; r < 12; r++) {
    const a = engine.startAttempt({ subjectId: 'lln', levelId: lvl, templates: bank.LLN_TEMPLATES, count: 8 });
    a.items.forEach(it => { out.letters[lvl][it.correctLetter] += 1; });
  }

  out.templateSpace[lvl] = {};
  for (const tpl of bank.LLN_TEMPLATES_BY_LEVEL[lvl]) {
    const rng = engine.createRng(987654 + tpl.id.length * 31);
    const keys = new Set();
    for (let i = 0; i < 60; i++) {
      try { const g = tpl.generate(rng); if (g && g.key != null) keys.add(String(g.key)); } catch (e) {}
    }
    out.templateSpace[lvl][tpl.id] = keys.size;
  }
}

const synth = {
  id: 'lln-wrap-test', level: 'ks3', topic: 'wrap', topicLabel: 'Wrap', misconception: 'wrap-tag', misconceptionLabel: 'Wrap', lessonId: 'lesson1',
  generate() {
    return { key: 'only', prompt: 'Wrap test prompt?', options: [
      { text: 'A one', correct: true }, { text: 'B two', correct: false }, { text: 'C three', correct: false }, { text: 'D four', correct: false }
    ], explanation: 'x', trap: 'y' };
  }
};
engine.clearAllLocalProgress();
const w1 = engine.startAttempt({ subjectId: 'wrap', levelId: 'ks3', templates: [synth], count: 4 });
const w2 = engine.startAttempt({ subjectId: 'wrap', levelId: 'ks3', templates: [synth], count: 4 });
const w3 = engine.startAttempt({ subjectId: 'wrap', levelId: 'ks3', templates: [synth], count: 4, remember: false });
out.wrap = { first: w1.items.length, second: w2.items.length, third: w3.items.length, sig2: w2.items[0] ? w2.items[0].signature : null, sig3: w3.items[0] ? w3.items[0].signature : null };

console.log(JSON.stringify(out));
"""


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class Lln66aNodeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln66a_node_")
        for name in NEW_MODULES:
            shutil.copy2(JS_DIR / name, Path(cls.tmp) / name)
        (Path(cls.tmp) / "package.json").write_text('{"type":"module"}\n', encoding="utf-8")
        harness = Path(cls.tmp) / "harness.mjs"
        harness.write_text(NODE_HARNESS, encoding="utf-8")
        proc = subprocess.run(
            ["node", str(harness)], cwd=cls.tmp, capture_output=True, text=True, encoding="utf-8", timeout=180
        )
        if proc.returncode != 0:
            raise AssertionError("node harness failed:\n" + proc.stderr[-4000:])
        lines = [ln for ln in proc.stdout.splitlines() if ln.strip().startswith("{")]
        if not lines:
            raise AssertionError("node harness produced no JSON:\n" + proc.stdout[-2000:] + "\n" + proc.stderr[-2000:])
        cls.data = json.loads(lines[-1])

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    # ---------- curriculum + lesson content ----------
    def test_ks3_is_default_and_five_levels_exported(self):
        self.assertEqual(self.data["defaultCurriculum"], "ks3")
        self.assertEqual(self.data["curriculumIds"], LEVELS)
        for name in ("CURRICULUM_KEY", "CURRICULA", "CURRICULUM_IDS", "getCurriculum", "setCurriculum",
                     "onCurriculumChange", "initCurriculumUi", "syncCurriculumUi", "mountCurriculumCue",
                     "updateCues", "initPageTailoring", "bindCurriculumUi", "nextCurriculumInfo"):
            self.assertIn(name, self.data["curriculumKeys"], "curriculum.js must export " + name)

    def test_shared_engine_apis_exported_for_lln66b(self):
        for name in ("startAttempt", "markAttempt", "retryFromAttempt", "mountQuizApp", "clearAllLocalProgress",
                     "createRng", "hashSig", "binomPmf", "binomCdf", "binomTailGE", "binomCritical", "binomPValue",
                     "bandNormal", "bandExact95", "seProb", "loadHistory", "rememberSignatures", "seenSignatures"):
            self.assertIn(name, self.data["engineKeys"], "quiz-engine.js must export " + name)
        for name in ("createStepper", "mountCanvas", "svgEl", "clearNode", "prefersReducedMotion"):
            self.assertIn(name, self.data["animKeys"], "lesson-anims.js must export " + name)
        self.assertIn("LLN_TEMPLATES", self.data["bankKeys"])
        self.assertIn("LLN_TEMPLATES_BY_LEVEL", self.data["bankKeys"])
        self.assertIn("LLN_LESSON_LINKS", self.data["bankKeys"])
        self.assertEqual(self.data["clearType"], "function")

    def test_storage_keys_and_privacy_notice_are_exact(self):
        self.assertEqual(
            self.data["quizStorageKeys"],
            {"curriculum": "lln-curriculum", "history": "lln-quiz-history",
             "progress": "lln-quiz-progress", "lessons": "lln-lessons-progress"},
        )
        self.assertEqual(self.data["progressKeys"], ["lln-quiz-history", "lln-quiz-progress", "lln-lessons-progress"])
        self.assertNotIn("lln-curriculum", self.data["progressKeys"], "Clear local progress must keep the curriculum")
        self.assertEqual(self.data["privacyNotice"], PRIVACY_NOTICE)

    def test_all_levels_have_genuinely_distinct_lesson_prose(self):
        for level in LEVELS:
            lessons = self.data["lessons"][level]
            self.assertEqual([x["id"] for x in lessons], LESSON_IDS, "4 lessons at " + level)
            for les in lessons:
                self.assertTrue(les["title"].strip() and les["goal"].strip())
                self.assertEqual(len(les["captions"]), 4)
                self.assertNotRegex(les["text"], r"\b(TODO|TBD|stub|placeholder)\b")
                self.assertEqual(len(les["check"]), 4, "4 check-in options")
                self.assertEqual(len({o["text"] for o in les["check"]}), 4, "unique check-in options")
                self.assertEqual(sum(1 for o in les["check"] if o["correct"]), 1, "one correct check-in")
                self.assertEqual(sum(1 for o in les["predict"] if o["ok"]), 1, "one best prediction")
                self.assertTrue(les["launch"]["href"].startswith("./playground.html?"), "playground launch keeps query")
                self.assertIn("data", les["launch"]["href"] + "data")
        for lid in LESSON_IDS:
            per_level = [next(x for x in self.data["lessons"][lv] if x["id"] == lid) for lv in LEVELS]
            self.assertEqual(len({x["title"] for x in per_level}), 5, lid + " titles must differ across levels")
            self.assertEqual(len({x["goal"] for x in per_level}), 5, lid + " goals must differ across levels")
            self.assertEqual(len({x["formulas"][0] for x in per_level}), 5, lid + " formulas must differ across levels")
            self.assertEqual(len({c for x in per_level for c in x["captions"]}), 20, lid + " captions must be rewritten")
            self.assertEqual(len({x["checkPrompt"] for x in per_level}), 5, lid + " check-ins must differ")

    def test_alevel_maths_never_claims_clt_is_in_alevel_maths(self):
        al_text = " ".join(x["text"] for x in self.data["lessons"]["alevel-maths"])
        self.assertIn("Central Limit Theorem is not part of A-Level Maths", al_text)
        self.assertIn("A-Level Further Statistics", al_text)
        self.assertNotIn("CLT", al_text, "A-Level Maths content must not present CLT notation/claims")
        for match in re.finditer(r"Central Limit Theorem", al_text):
            window = al_text[max(0, match.start() - 40): match.end() + 80]
            self.assertRegex(window, r"not part of A-Level Maths|Further Statistics", "CLT mention needs disclaimer: " + window)
        fs_text = " ".join(x["text"] for x in self.data["lessons"]["further-stats"])
        self.assertIn("Central Limit Theorem", fs_text)
        self.assertIn("X̄ ≈ N(μ, σ²/n)", fs_text)
        self.assertIn("Var(X̄) = σ²/n", fs_text)
        self.assertIn("SE(p̂) = √(p(1 − p)/n)", fs_text)
        self.assertIn("Chebyshev", fs_text)

    def test_worked_examples_and_lesson_claims_match_python_exact_maths(self):
        checked = 0
        for level in LEVELS:
            for les in self.data["lessons"][level]:
                for fact in les["mathFacts"]:
                    expected = eval_lesson_fact(fact)
                    checked += 1
                    self.assertEqual(expected, fact["display"], "%s %s %s" % (level, les["id"], fact))
                    self.assertIn(fact["display"], les["text"], "display must appear in lesson text: %s %s %r" % (level, les["id"], fact["display"]))
        self.assertGreaterEqual(checked, 100, "every lesson carries several exact numeric claims")

    # ---------- never-repeating diagnostic test ----------
    def test_template_bank_has_at_least_8_templates_per_level(self):
        counts = self.data["templateCounts"]
        for level in LEVELS:
            self.assertGreaterEqual(counts[level], 8, level + " needs at least 8 templates")
            self.assertEqual(counts[level], 9)
        for level in LEVELS:
            for tpl_id, space in self.data["templateSpace"][level].items():
                self.assertGreaterEqual(space, 6, "%s %s has only %d distinct signatures" % (level, tpl_id, space))

    def test_five_consecutive_attempts_per_level_never_repeat_and_keep_4_unique_options(self):
        total_items = 0
        float_art = re.compile(r"\d\.\d{5,}|e[+-]?\d|NaN|undefined|Infinity")
        for level in LEVELS:
            seen = set()
            for run_idx, items in enumerate(self.data["attempts"][level]):
                self.assertEqual(len(items), 8, "attempt %d at %s must have 8 items" % (run_idx, level))
                for it in items:
                    total_items += 1
                    self.assertEqual(it["level"], level)
                    self.assertIn(it["lessonId"], LESSON_IDS)
                    self.assertEqual(len(it["options"]), 4)
                    texts = [o["text"] for o in it["options"]]
                    self.assertEqual(len(set(texts)), 4, "4 unique options: %s %s %s" % (level, it["templateId"], texts))
                    for text in texts:
                        self.assertTrue(text and text.strip(), "empty option")
                        self.assertIsNone(float_art.search(text), "float artefact/scientific/NaN in option: %r" % text)
                    self.assertEqual(sum(1 for o in it["options"] if o["correct"]), 1, "exactly one correct")
                    self.assertEqual(it["options"][it["correctIndex"]]["text"], [o["text"] for o in it["options"] if o["correct"]][0])
                    self.assertEqual(it["options"][it["correctIndex"]]["letter"], it["correctLetter"])
                    self.assertNotIn(it["signature"], seen, "duplicate signature across 5 attempts: %s" % it["signature"])
                    seen.add(it["signature"])
                    self.assertTrue(it["prompt"].strip() and it["explanation"].strip() and it["trap"].strip())
        self.assertEqual(total_items, 200)

    def test_correct_letter_distribution_is_balanced(self):
        totals = {"A": 0, "B": 0, "C": 0, "D": 0}
        for level in LEVELS:
            letters = self.data["letters"][level]
            self.assertEqual(sum(letters.values()), 96)
            for key in "ABCD":
                self.assertGreaterEqual(letters[key], 12, "%s letter %s too rare: %s" % (level, key, letters))
                self.assertLessEqual(letters[key], 36, "%s letter %s too common: %s" % (level, key, letters))
                totals[key] += letters[key]
        self.assertEqual(sum(totals.values()), 480)
        for key in "ABCD":
            self.assertGreaterEqual(totals[key], 90, "overall letter balance: %s" % totals)
            self.assertLessEqual(totals[key], 150, "overall letter balance: %s" % totals)

    def test_weakness_retry_targets_strictly_missed_tags_with_fresh_signatures(self):
        for level in LEVELS:
            retry = self.data["retries"][level]
            missed = [o for idx, o in enumerate(retry["originals"]) if idx == 1]
            self.assertEqual(len(missed), 1)
            self.assertEqual(retry["sourceTags"]["misconceptions"], [missed[0]["misconception"]])
            self.assertEqual(retry["sourceTags"]["topics"], [missed[0]["topic"]])
            self.assertGreaterEqual(len(retry["items"]), 1, "retry must present a fresh item for " + level)
            original_sigs = {o["signature"] for o in retry["originals"]}
            for it in retry["items"]:
                self.assertTrue(
                    it["misconception"] == missed[0]["misconception"] or it["topic"] == missed[0]["topic"],
                    "retry item must target the missed tag: %s vs %s" % (it["misconception"], missed[0]["misconception"]),
                )
                self.assertNotIn(it["signature"], original_sigs, "retry must not reuse an original signature")
                self.assertEqual(len({o["text"] for o in it["options"]}), 4)
                self.assertEqual(sum(1 for o in it["options"] if o["correct"]), 1)

    def test_wraparound_uses_oldest_seen_gracefully_without_looping(self):
        wrap = self.data["wrap"]
        self.assertGreaterEqual(wrap["first"], 1)
        self.assertGreaterEqual(wrap["second"], 1, "exhausted space must still render gracefully")
        self.assertEqual(wrap["sig2"], "lln-wrap-test|only")
        self.assertEqual(wrap["sig3"], "lln-wrap-test|only")
        self.assertLessEqual(wrap["first"] + wrap["second"] + wrap["third"], 12)

    def test_generated_items_match_python_exact_maths(self):
        checked = 0
        failures = []
        for level in LEVELS:
            for items in self.data["attempts"][level]:
                for it in items:
                    desc = it.get("math")
                    if not desc:
                        continue
                    checked += 1
                    correct = next(o["text"] for o in it["options"] if o["correct"])
                    try:
                        expected_subs = expect_substrings(desc)
                    except AssertionError as exc:
                        failures.append((it["templateId"], it["key"], str(exc)))
                        continue
                    for sub in expected_subs:
                        if sub not in correct:
                            failures.append((it["templateId"], it["key"], "expected %r in %r (math %s)" % (sub, correct, desc)))
                    if it["templateId"] == "lln-ks3-spinner-probability":
                        self.assertIn(it["correctLetter"], "ABCD")
        self.assertEqual(failures, [], "Python exact-maths failures:\n" + "\n".join(str(f) for f in failures[:20]))
        self.assertGreaterEqual(checked, 100, "most procedural items must carry a Python-checkable math descriptor")


# ============================ Static locks + integration ============================

class Lln66aStaticTests(unittest.TestCase):
    def read(self, rel):
        return (ROOT / rel).read_text(encoding="utf-8")

    def test_new_modules_are_safe_and_isolated(self):
        t_call = re.compile(r"(?<![A-Za-z0-9_$])(?:t|tn)\(\s*['\"]")
        for name in NEW_MODULES:
            src = self.read("static/js/" + name)
            self.assertIsNone(re.search(r"\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write\b", src), name + " must not use HTML-string injection")
            self.assertNotIn("eval(", src, name + " must not use eval")
            self.assertNotIn("new Function", src, name + " must not use new Function")
            self.assertIsNone(t_call.search(src), name + " must not call i18n t()/tn() with literal keys")
            self.assertNotRegex(src, r"\bstyle\s*=\s*['\"]", name + " must not build inline style attributes")
            self.assertNotRegex(src, r"\son(?:click|change|input|load|error)\s*=", name + " must not build inline handlers")
            net = src.replace("http://www.w3.org/2000/svg", "")
            self.assertNotRegex(net, r"https?://|//(?:www\.|cdn|youtube|youtu\.be)", name + " must not contain external URLs")
        lln_html = self.read("lln.html").lower().replace('xmlns="http://www.w3.org/2000/svg"', "")
        canonical = '<link rel="canonical" href="https://zayan-lln.zayanraid13.workers.dev/lln">'
        self.assertEqual(lln_html.count(canonical), 1, "lln.html needs exactly one self-referencing canonical link")
        self.assertNotIn('="http', lln_html.replace(canonical, "", 1))

    def test_no_free_text_or_typed_working_inputs(self):
        for rel in ("static/js/quiz-engine.js", "static/js/lln-lessons.js", "static/js/lln-lesson-anims.js"):
            src = self.read(rel)
            self.assertNotRegex(src, r"createElement\(\s*['\"](?:input|textarea)['\"]", rel)
            self.assertNotRegex(src, r"<textarea|<input\b", rel)
        engine = self.read("static/js/quiz-engine.js")
        self.assertNotRegex(engine, r"type\s*=\s*['\"]text['\"]", "quiz must stay 100% multiple choice")
        lln = self.read("lln.html")
        for panel_id in ("panelLessons", "panelTest"):
            start = lln.index('id="%s"' % panel_id)
            end = lln.index("</section>", start)
            self.assertNotRegex(lln[start:end], r"<input\b|<textarea\b", panel_id + " must not contain typed inputs")

    def test_lln_html_adds_lessons_and_test_tabs(self):
        lln = self.read("lln.html")
        for token in ('id="tabLessons"', 'aria-controls="panelLessons"', 'id="panelLessons"',
                      'id="llnLessonsMount"', 'id="tabTest"', 'aria-controls="panelTest"',
                      'id="panelTest"', 'id="llnQuizMount"'):
            self.assertIn(token, lln)
        self.assertLess(lln.index('id="tabTeachers"'), lln.index('id="tabLessons"'))
        self.assertLess(lln.index('id="tabLessons"'), lln.index('id="tabTest"'))
        self.assertLess(lln.index('id="panelTest"'), lln.index('aria-hidden="true"><span class="kaomoji" aria-hidden="true">&gt;_&lt;!</span><span class="kaomoji" aria-hidden="true">^_^</span>'))
        self.assertIn('id="panelLessons" class="panel-lz" role="tabpanel" aria-labelledby="tabLessons" lang="en" dir="ltr" hidden', lln)
        self.assertIn('id="panelTest" class="panel-lz" role="tabpanel" aria-labelledby="tabTest" lang="en" dir="ltr" hidden', lln)
        self.assertEqual(lln.count('id="tabLessons"'), 1)
        self.assertEqual(lln.count('id="tabTest"'), 1)

    def test_settings_curriculum_section_wiring(self):
        settings = self.read("static/js/settings.js")
        self.assertIn("import { bindCurriculumUi } from './curriculum.js';", settings)
        self.assertIn("bindCurriculumUi();", settings)
        self.assertIn("t.closest('[data-open-curriculum]')", settings)
        modal = settings[settings.index("const SETTINGS_MODAL"): settings.index("function injectSharedMarkup")]
        self.assertIn('id="settingsCurriculumSection" lang="en" dir="ltr"', modal)
        self.assertIn('<div id="curriculumPicker"></div>', modal)
        lang_idx = modal.index('data-i18n="settings.language"')
        curr_idx = modal.index('id="settingsCurriculumSection"')
        theme_idx = modal.index('data-i18n="settings.theme"')
        self.assertLess(lang_idx, curr_idx, "curriculum sits after Language")
        self.assertLess(curr_idx, theme_idx, "curriculum sits before Theme")
        self.assertIn("Central Limit Theorem is taught in A-Level Further Stats, not A-Level Maths", modal)

    def test_explainer_wires_new_tabs(self):
        src = self.read("static/js/explainer.js")
        self.assertIn("import { initLessonsPanel } from './lln-lessons.js';", src)
        self.assertIn("import { initQuizPanel } from './quiz-bank-lln.js';", src)
        self.assertIn("['tabLessons', 'panelLessons']", src)
        self.assertIn("['tabTest', 'panelTest']", src)
        self.assertLess(src.index("initTabs();"), src.index("initLessonsPanel();"))
        self.assertIn("initQuizPanel();", src)

    def test_playground_and_home_tailoring_hooks(self):
        pg = self.read("playground.html")
        self.assertIn('<section class="curr-tailor" id="pgCurriculumTailor" lang="en" dir="ltr"></section>', pg)
        start = pg.index('<main class="app"')
        end = pg.index('<aside class="sidebar">')
        pt = pg.index('id="pgCurriculumTailor"')
        self.assertTrue(start < pt < end, "playground tailor sits in the main column before the sidebar")
        home = self.read("index.html")
        self.assertIn('<p id="homeCurriculumCue" class="curr-home-host" lang="en" dir="ltr"></p>', home)
        h_start = home.index('id="hubLlnPlayground"')
        cue_idx = home.index('id="homeCurriculumCue"')
        self.assertLess(home.rindex("</ul>", 0, cue_idx), cue_idx)
        self.assertTrue(cue_idx < h_start)
        curriculum = self.read("static/js/curriculum.js")
        for level in LEVELS:
            self.assertIn("'" + level + "'", curriculum)
        self.assertIn("playground:", curriculum)
        self.assertIn("framing", curriculum)
        self.assertIn("formula", curriculum)

    def test_curriculum_css_uses_green_lamp_and_hollow_rings(self):
        css = self.read("static/base.css")
        marker = css.rindex("/* ============ LLN-6.6A: Curriculum picker")
        block = css[marker:]
        self.assertIn(".curr-option[aria-selected=\"true\"] .curr-dot{background:var(--success);border-color:var(--success)}", block)
        self.assertIn(".curr-dot{display:inline-block;flex:0 0 12px;width:12px;height:12px;box-sizing:border-box;border-radius:50%;border:2px solid var(--border2);background:transparent}", block)
        self.assertIn("button.curr-option{display:flex;align-items:center;gap:10px;width:100%;min-height:44px", block)
        self.assertIn("button.curr-cue{display:inline-flex;align-items:center;gap:8px;min-height:44px", block)
        self.assertIn("button.curr-trigger{display:flex", block)
        self.assertNotIn("border-left", block)
        self.assertNotIn("padding-left", block)
        self.assertNotIn("margin-left", block)

    def test_lesson_and_quiz_css_tap_targets_and_flat_callouts(self):
        css = self.read("static/explainer.css")
        marker = css.rindex("/* ================= LLN-6.6A: lessons, stepper and diagnostic test")
        block = css[marker:]
        for token in ("button.lz-opt{", "button.st-btn{", "button.qz-option{", "button.qz-btn{", "a.qz-revise{", "a.lz-launch-btn{"):
            idx = block.index(token)
            window = block[idx: idx + 260]
            self.assertIn("min-height:44px", window, token + " needs a 44px tap target")
        self.assertNotIn("border-left", block)
        self.assertNotIn("padding-left", block)
        self.assertNotIn("margin-left", block)
        self.assertNotRegex(block.replace("min-height:44px !important", ""), r"!important", "only 44px tap-target min-heights may override the global 36px button reset")
        self.assertIn("@media (max-width:560px)", block)

    def test_quiz_privacy_and_clear_progress_ui_strings(self):
        engine = self.read("static/js/quiz-engine.js")
        self.assertIn("Private: marked locally in your browser — nothing leaves your device.", engine)
        self.assertIn("'Clear local progress'", engine)
        self.assertIn("'Retry test tailored to your weaknesses'", engine)
        self.assertIn("'Revise this lesson →'", engine)
        self.assertIn("'Take a fresh full test'", engine)
        self.assertIn("'Try a fresh challenge set'", engine)
        self.assertIn("'Step up to '", engine)
        lessons = self.read("static/js/lln-lessons.js")
        for word in ("Predict", "Observe", "Explanation", "Check-in", "Try it in the playground"):
            self.assertIn(word, lessons)

    def test_immutable_files_unchanged(self):
        import hashlib
        for rel, (size, sha) in IMMUTABLES.items():
            path = ROOT / rel
            data = path.read_bytes()
            self.assertEqual(len(data), size, rel + " size")
            self.assertEqual(hashlib.sha256(data).hexdigest(), sha, rel + " sha256")

    def test_eol_integrity_no_crlf_mixups_in_edited_files(self):
        for rel in ("lln.html", "playground.html", "index.html", "static/base.css", "static/explainer.css"):
            data = (ROOT / rel).read_bytes()
            self.assertNotIn(b"\r\r\n", data, rel + " has doubled CR")
            self.assertNotIn(b"\n", data.replace(b"\r\n", b""), rel + " must stay pure CRLF")
        for rel in ("static/js/settings.js", "static/js/explainer.js", "static/js/curriculum.js", "static/js/quiz-engine.js",
                    "static/js/quiz-bank-lln.js", "static/js/lln-lessons.js", "static/js/lln-lesson-content.js",
                    "static/js/lln-lesson-anims.js", "static/js/lesson-anims.js", "tests/test_lln66a.py"):
            data = (ROOT / rel).read_bytes()
            self.assertNotIn(b"\r", data, rel + " must stay LF")

    def test_i18n_lock_961_keys_across_20_locales_preserved(self):
        frontend = self.read("tests/test_frontend_js.py")
        self.assertIn("EXPECTED_KEY_COUNT = 961", frontend)
        for rel in ("static/js/i18n.js",):
            self.assertTrue((ROOT / rel).is_file())
        locales = sorted((STATIC_DIR / "js" / "locales").glob("*.js"))
        self.assertGreaterEqual(len(locales), 14, "14 locale modules + 6 inline = 20 locales")
        proc = subprocess.run(
            [sys.executable, "-B", "-m", "unittest", "tests.test_frontend_js.LocalePlaceholderRegressionTests"],
            cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", timeout=180,
        )
        self.assertEqual(proc.returncode, 0, "961-key x 20-locale regression failed:\n" + (proc.stderr or proc.stdout)[-3000:])


if __name__ == "__main__":
    unittest.main()
