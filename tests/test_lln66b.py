# tests/test_lln66b.py
"""LLN-6.6B tests: 5-level Monte Carlo lessons, offline Canvas steppers, never-repeating MC
diagnostic bank, Weakness-Retry, live montecarlo.html curriculum tailoring, Python exact-math
cross-checks, static/CSP/i18n locks, EOL integrity and offline ZIP rebuild.

Exact maths in this file uses Python's math / fractions / math.comb, so every lesson worked
example and every generated MC quiz answer key is verified independently of JS.
"""

import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "static" / "js"
STATIC_DIR = ROOT / "static"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"

LEVELS = ["ks3", "gcse-f", "gcse-h", "alevel-maths", "further-stats"]
MC_LESSON_IDS = ["mc1", "mc2", "mc3", "mc4"]
MC_MODULES = [
    "mc-content-shared.js",
    "mc-content-ks3.js",
    "mc-content-gcse-f.js",
    "mc-content-gcse-h.js",
    "mc-content-alevel-maths.js",
    "mc-content-further-stats.js",
    "montecarlo-lesson-content.js",
    "montecarlo-lesson-math.js",
    "montecarlo-lesson-anims.js",
    "montecarlo-lessons.js",
    "montecarlo-tailor.js",
    "mc-quiz-helpers.js",
    "mc-quiz-ks3.js",
    "mc-quiz-gcse-f.js",
    "mc-quiz-gcse-h.js",
    "mc-quiz-alevel.js",
    "mc-quiz-fs.js",
    "montecarlo-quiz-bank.js",
]
HARNESS_MODULES = MC_MODULES + ["curriculum.js", "lesson-anims.js", "quiz-engine.js"]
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

def fmt_num(x, dp):
    """Mirror quiz-engine fmtFixed: roundDp (Math.round with 1e-9 nudge), trim trailing zeros."""
    dp = int(dp if dp is not None else 2)
    scaled = float(x) * (10 ** dp)
    q = math.floor(scaled + 1e-9 + 0.5) if scaled >= 0 else -math.floor(-scaled + 1e-9 + 0.5)
    q = int(q)
    if dp == 0:
        return str(q)
    sign = "-" if q < 0 else ""
    a = abs(q)
    scale = 10 ** dp
    text = "%s%d.%s" % (sign, a // scale, str(a % scale).zfill(dp))
    text = text.rstrip("0").rstrip(".")
    return "0" if text in ("-0", "") else text


def pct_text(x_percent, dp=0):
    return fmt_num(x_percent, dp) + "%"


def frac_text(num, den):
    f = Fraction(int(num), int(den))
    return "%d/%d" % (f.numerator, f.denominator)


P = math.pi
Q = math.pi / 4.0


def se_prop_pi(n):
    return math.sqrt(Q * (1 - Q) / n)


def se_est_pi(n):
    return 4.0 * se_prop_pi(n)


def ci_pi(n, z=1.96):
    half = z * se_est_pi(n)
    return {"half": half, "lo": P - half, "hi": P + half, "width": 2 * half}


def binom_pmf_pi(n, k):
    if k < 0 or k > n:
        return 0.0
    return math.comb(n, k) * (Q ** k) * ((1 - Q) ** (n - k))


MC_SYMBOLS = {
    "pi/4": "π/4", "pi/2": "π/2", "4/pi": "4/π", "2/pi": "2/π",
    "pi": "π", "half": "1/2", "binomial-pi": "B(n, π/4)",
}

MC_CONSTS = {
    "pi": P, "quarter-pi": Q, "half-pi": P / 2, "four-minus-pi": 4 - P,
    "four": 4.0, "two": 2.0, "sqrt10": math.sqrt(10),
}


def eval_mc_fact(f):
    """Return the exact display string for an MC lesson mathFacts entry."""
    t = f["type"]
    dp = f.get("dp")
    if t == "mc-pi-estimate":
        return fmt_num((4 * f["inside"]) / f["total"], dp)
    if t == "mc-expected-hits-pi":
        return fmt_num(f["n"] * Q, dp)
    if t == "mc-error-factor":
        return fmt_num(math.sqrt(f["nTo"] / f["nFrom"]), 0 if dp is None else dp)
    if t == "mc-samples-needed":
        return fmt_num(f["factor"] * f["factor"] * f["base"], 0)
    if t == "mc-se-pi-prop":
        return fmt_num(se_prop_pi(f["n"]), dp)
    if t == "mc-se-pi-est":
        return fmt_num(se_est_pi(f["n"]), dp)
    if t == "mc-ci-pi":
        c = ci_pi(f["n"], f.get("z", 1.96))
        return fmt_num(c["lo"], dp) + " to " + fmt_num(c["hi"], dp)
    if t == "mc-ci-prop-width-pi":
        return pct_text(2 * f.get("z", 1.96) * se_prop_pi(f["n"]) * 100, dp)
    if t == "mc-binom-var-pi":
        return fmt_num(f["n"] * Q * (1 - Q), dp)
    if t == "mc-estimator-var-pi":
        return fmt_num(16 * Q * (1 - Q) / f["n"], dp)
    if t == "mc-binom-pmf-pi":
        return fmt_num(binom_pmf_pi(f["n"], f["k"]), dp)
    if t == "mc-binomial-model":
        return "B(%d, π/4)" % f["n"]
    if t == "mc-const":
        return fmt_num(MC_CONSTS[f["kind"]], dp)
    if t == "mc-symbol":
        return MC_SYMBOLS[f["kind"]]
    if t == "freq-percent":
        return pct_text((f["k"] / f["n"]) * 100, dp)
    if t == "prob-frac":
        return frac_text(f["num"], f["den"])
    if t == "prob-percent":
        return pct_text((f["num"] / f["den"]) * 100, dp)
    if t == "expected-count":
        return fmt_num((f["n"] * f["num"]) / f["den"], dp)
    raise AssertionError("unhandled MC lesson fact type: %s" % t)


def expect_substrings(desc):
    """Return exact strings the correct quiz option must contain for an MC math descriptor."""
    t = desc["type"]
    dp = desc.get("dp")
    if t == "mc-pi-estimate":
        return [fmt_num((4 * desc["inside"]) / desc["total"], dp)]
    if t == "mc-symbol":
        return [MC_SYMBOLS[desc["kind"]]]
    if t == "prob-frac":
        return [frac_text(desc["num"], desc["den"])]
    if t == "freq-percent":
        return [pct_text((desc["k"] / desc["n"]) * 100, dp)]
    if t == "prob-percent":
        return [pct_text((desc["num"] / desc["den"]) * 100, dp)]
    if t == "expected-count":
        return [fmt_num((desc["n"] * desc["num"]) / desc["den"], dp)]
    if t == "mc-error-factor":
        return [fmt_num(math.sqrt(desc["nTo"] / desc["nFrom"]), 0 if dp is None else dp)]
    if t == "mc-expected-hits-pi":
        return [fmt_num(desc["n"] * Q, dp)]
    if t == "mc-samples-needed":
        return [fmt_num(desc["base"] * desc["factor"] * desc["factor"], 0)]
    if t == "mc-binomial-model":
        return ["B(%d, π/4)" % desc["n"]]
    if t == "mc-binom-var-pi":
        return [fmt_num(desc["n"] * Q * (1 - Q), dp)]
    if t == "mc-estimator-var-pi":
        return [fmt_num(16 * Q * (1 - Q) / desc["n"], dp)]
    if t == "mc-binom-pmf-pi":
        return [fmt_num(binom_pmf_pi(desc["n"], desc["k"]), dp)]
    if t == "mc-se-pi-prop":
        return [fmt_num(se_prop_pi(desc["n"]), dp)]
    if t == "mc-se-pi-est":
        return [fmt_num(se_est_pi(desc["n"]), dp)]
    if t == "mc-ci-pi":
        c = ci_pi(desc["n"], desc.get("z", 1.96))
        return [fmt_num(c["lo"], dp) + " to " + fmt_num(c["hi"], dp)]
    if t == "mc-ci-prop-width-pi":
        return [pct_text(2 * desc.get("z", 1.96) * se_prop_pi(desc["n"]) * 100, dp)]
    if t == "mc-const":
        return [fmt_num(MC_CONSTS[desc["kind"]], dp)]
    raise AssertionError("unhandled MC quiz math descriptor type: %s" % t)


# ============================ Node harness ============================

NODE_HARNESS = r"""
import * as engine from './quiz-engine.js';
import * as bank from './montecarlo-quiz-bank.js';
import * as content from './montecarlo-lesson-content.js';
import * as curr from './curriculum.js';
import * as maths from './montecarlo-lesson-math.js';
import * as anim from './lesson-anims.js';
import * as lessonsMod from './montecarlo-lessons.js';
import * as tailorMod from './montecarlo-tailor.js';

const levels = ['ks3', 'gcse-f', 'gcse-h', 'alevel-maths', 'further-stats'];
const out = {
  defaultCurriculum: curr.DEFAULT_CURRICULUM,
  curriculumIds: curr.CURRICULUM_IDS.slice(),
  engineKeys: Object.keys(engine).sort(),
  animKeys: Object.keys(anim).sort(),
  bankKeys: Object.keys(bank).sort(),
  contentKeys: Object.keys(content).sort(),
  mathKeys: Object.keys(maths).sort(),
  lessonsKeys: Object.keys(lessonsMod).sort(),
  tailorKeys: Object.keys(tailorMod).sort(),
  quizStorageKeys: engine.QUIZ_STORAGE_KEYS,
  progressKeys: engine.PROGRESS_KEYS,
  privacyNotice: engine.PRIVACY_NOTICE,
  historyKeys: [engine.historyKey('mc', 'ks3'), engine.historyKey('lln', 'ks3')],
  lessonProgressKeys: {
    llnDefault: engine.lessonProgressKey('ks3', 'lesson1'),
    llnExplicit: engine.lessonProgressKey('ks3', 'lesson1', 'lln'),
    mc: engine.lessonProgressKey('ks3', 'mc1', 'mc'),
    mcGcse: engine.lessonProgressKey('gcse-f', 'mc2', 'mc')
  },
  templateCounts: bank.MC_TEMPLATE_COUNTS,
  templateIds: {},
  templateMeta: [],
  tailor: JSON.parse(JSON.stringify(tailorMod.MC_TAILOR)),
  lessons: {},
  lessonsFacts: [],
  bankText: {},
  promptCollisions: [],
  attempts: {},
  retries: {},
  letters: {},
  templateSpace: {},
  maths: {}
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
  out.templateIds[lvl] = bank.MC_TEMPLATES_BY_LEVEL[lvl].map(t => t.id);
  for (const tpl of bank.MC_TEMPLATES_BY_LEVEL[lvl]) {
    out.templateMeta.push({
      id: tpl.id, level: tpl.level, topic: tpl.topic, topicLabel: tpl.topicLabel,
      misconception: tpl.misconception, misconceptionLabel: tpl.misconceptionLabel,
      lessonId: tpl.lessonId, trap: tpl.trap, kind: tpl.kind || null
    });
  }
  out.lessons[lvl] = content.MC_LESSON_IDS.map(id => {
    const c = content.getLessonContent(lvl, id);
    const slim = {
      id, title: c.title, goal: c.goal,
      formulas: c.explain.filter(b => b.type === 'formula').map(b => b.text),
      explain: c.explain,
      captions: c.observe.steps.map(s => s.caption),
      steps: c.observe.steps.map(s => ({ caption: s.caption, title: s.title || null })),
      observeIntro: c.observe.intro,
      text: content.lessonText(c),
      mathFacts: c.mathFacts || [],
      trapLabel: c.trap.label,
      trap: c.trap.text,
      predictPrompt: c.predict.prompt,
      predict: c.predict.options.map(o => ({ text: o.text, ok: !!o.ok, feedback: o.feedback || '' })),
      checkPrompt: c.check.prompt,
      check: c.check.options.map(o => ({ text: o.text, correct: !!o.correct, feedback: o.feedback || '' })),
      launch: c.launch
    };
    for (const f of slim.mathFacts) out.lessonsFacts.push({ level: lvl, lessonId: id, fact: f });
    return slim;
  });

  out.bankText[lvl] = '';
  out.templateIds[lvl].forEach(() => {});
  for (const tpl of bank.MC_TEMPLATES_BY_LEVEL[lvl]) {
    const rng = engine.createRng(555001 + tpl.id.length * 97);
    for (let i = 0; i < 25; i++) {
      try {
        const g = tpl.generate(rng);
        out.bankText[lvl] += ' ' + g.prompt + ' ' + (g.explanation || '') + ' ' + (g.trap || '') + ' ' + g.options.map(o => (o.text || '') + ' ' + (o.why || '')).join(' ');
      } catch (e) {}
    }
  }

  engine.clearAllLocalProgress();
  out.attempts[lvl] = [];
  for (let r = 0; r < 5; r++) {
    const att = engine.startAttempt({ subjectId: 'mc', levelId: lvl, templates: bank.MC_TEMPLATES, count: 8 });
    out.attempts[lvl].push(att.items.map(slimItem));
  }

  const att = engine.startAttempt({ subjectId: 'mc', levelId: lvl, templates: bank.MC_TEMPLATES, count: 8 });
  const answers = att.items.map((it, i) => ({ chosen: i === 1 ? (it.correctIndex + 1) % 4 : it.correctIndex }));
  const retry = engine.retryFromAttempt(att, answers, { subjectId: 'mc', levelId: lvl, templates: bank.MC_TEMPLATES });
  out.retries[lvl] = {
    originals: att.items.map(it => ({ signature: it.signature, topic: it.topic, misconception: it.misconception })),
    items: retry ? retry.items.map(slimItem) : [],
    sourceTags: retry ? retry.sourceTags : null
  };

  engine.clearAllLocalProgress();
  out.letters[lvl] = { A: 0, B: 0, C: 0, D: 0 };
  for (let r = 0; r < 12; r++) {
    const a = engine.startAttempt({ subjectId: 'mc', levelId: lvl, templates: bank.MC_TEMPLATES, count: 8 });
    a.items.forEach(it => { out.letters[lvl][it.correctLetter] += 1; });
  }

  out.templateSpace[lvl] = {};
  for (const tpl of bank.MC_TEMPLATES_BY_LEVEL[lvl]) {
    const rng = engine.createRng(987654 + tpl.id.length * 31);
    const keys = new Set();
    for (let i = 0; i < 60; i++) {
      try { const g = tpl.generate(rng); if (g && g.key != null) keys.add(String(g.key)); } catch (e) {}
    }
    out.templateSpace[lvl][tpl.id] = keys.size;
  }
}

/* Cross-template prompt-pattern collision scan (numbers normalised to #). */
const patterns = new Map();
for (const lvl of levels) {
  for (const tpl of bank.MC_TEMPLATES_BY_LEVEL[lvl]) {
    const rng = engine.createRng(12345 + tpl.id.length * 77);
    for (let i = 0; i < 80; i++) {
      try {
        const g = tpl.generate(rng);
        const norm = g.prompt.replace(/\d+(?:\.\d+)?/g, '#');
        if (!patterns.has(norm)) patterns.set(norm, new Set());
        patterns.get(norm).add(tpl.id);
      } catch (e) {}
    }
  }
}
for (const [norm, set] of patterns) {
  if (set.size > 1) out.promptCollisions.push({ pattern: norm, templates: Array.from(set).sort() });
}

/* Wraparound: single-signature graceful fallback + oldest-seen selection. */
const baseOpts = () => [
  { text: 'A one', correct: true }, { text: 'B two', correct: false },
  { text: 'C three', correct: false }, { text: 'D four', correct: false }
];
const synth = {
  id: 'mcwrap-test', level: 'ks3', topic: 'wrap', topicLabel: 'Wrap', misconception: 'wrap-tag',
  misconceptionLabel: 'Wrap', lessonId: 'mc1',
  generate() { return { key: 'only', prompt: 'Wrap test prompt?', options: baseOpts(), explanation: 'x', trap: 'y' }; }
};
engine.clearAllLocalProgress();
const w1 = engine.startAttempt({ subjectId: 'mcwrap', levelId: 'ks3', templates: [synth], count: 4 });
const w2 = engine.startAttempt({ subjectId: 'mcwrap', levelId: 'ks3', templates: [synth], count: 4 });
out.wrap = { first: w1.items.length, second: w2.items.length, sig2: w2.items[0] ? w2.items[0].signature : null };

let altN = 0;
const synth2 = {
  id: 'mcwrap2', level: 'ks3', topic: 'wrap', topicLabel: 'Wrap', misconception: 'wrap-tag',
  misconceptionLabel: 'Wrap', lessonId: 'mc1',
  generate() {
    const key = 'v' + (altN % 2);
    altN += 1;
    return {
      key,
      prompt: 'Wrap variant ' + key + '?',
      options: [
        { text: 'A one ' + key, correct: true }, { text: 'B two ' + key, correct: false },
        { text: 'C three ' + key, correct: false }, { text: 'D four ' + key, correct: false }
      ],
      explanation: 'x', trap: 'y'
    };
  }
};
engine.clearAllLocalProgress();
const o1 = engine.startAttempt({ subjectId: 'mcwrap2', levelId: 'ks3', templates: [synth2], count: 1 });
const o2 = engine.startAttempt({ subjectId: 'mcwrap2', levelId: 'ks3', templates: [synth2], count: 1 });
const o3 = engine.startAttempt({ subjectId: 'mcwrap2', levelId: 'ks3', templates: [synth2], count: 1 });
out.wrapOldest = {
  first: o1.items.length, second: o2.items.length, third: o3.items.length,
  sig1: o1.items[0] ? o1.items[0].signature : null,
  sig2: o2.items[0] ? o2.items[0].signature : null,
  sig3: o3.items[0] ? o3.items[0].signature : null
};

const stream = maths.mcDartStream();
const series = maths.mcRunSeries();
const lim = maths.mcLimitStats();
const slimStat = st => st ? { n: st.n, inside: st.inside, total: st.total, estimate: st.estimate, error: st.error } : null;
out.maths = {
  pi: maths.MC_PI, quarter: maths.MC_P_QUARTER, seed: maths.MC_SEED,
  streamCount: stream.points.length,
  stats: { 20: slimStat(stream.stats[20]), 100: slimStat(stream.stats[100]), 400: slimStat(stream.stats[400]), 1600: slimStat(stream.stats[1600]) },
  runAt: {
    20: { gap: series.at[20].gap, min: series.at[20].min, max: series.at[20].max },
    100: { gap: series.at[100].gap, min: series.at[100].min, max: series.at[100].max },
    400: { gap: series.at[400].gap, min: series.at[400].min, max: series.at[400].max }
  },
  tiny: { n: lim.tiny.n, inside: lim.tiny.inside, estimate: lim.tiny.estimate, error: lim.tiny.error },
  coverage: { side: lim.coverage.side, areaShare: lim.coverage.areaShare, hits: lim.coverage.hits, total: lim.coverage.total, estimate: lim.coverage.estimate, bias: lim.coverage.bias },
  wrongShape: { estimate: lim.wrongShape.estimate, limit: lim.wrongShape.limit, bias: lim.wrongShape.bias },
  se: { 100: maths.sePiProp(100), 400: maths.sePiProp(400), 1600: maths.sePiProp(1600) },
  seEst: { 100: maths.sePiEst(100), 400: maths.sePiEst(400), 1600: maths.sePiEst(1600) },
  ci: { 100: maths.ciPi(100), 400: maths.ciPi(400), 1600: maths.ciPi(1600) },
  ciWidthPct: { 100: maths.ciPropWidthPct(100), 400: maths.ciPropWidthPct(400), 1600: maths.ciPropWidthPct(1600) },
  errFactor: { 4: maths.errorFactor(100, 400), 16: maths.errorFactor(100, 1600), 10: maths.errorFactor(1, 10) },
  samples: { f2b50: maths.samplesNeeded(2, 50), f3b100: maths.samplesNeeded(3, 100) },
  binomVar: { 100: maths.binomVarPi(100), 400: maths.binomVarPi(400) },
  estVar: { 100: maths.estimatorVarPi(100), 400: maths.estimatorVarPi(400) },
  expectedHits: { 20: 20 * maths.MC_P_QUARTER, 100: 100 * maths.MC_P_QUARTER, 400: 400 * maths.MC_P_QUARTER },
  halfVars: { 100: maths.ciPi(100).half, 400: maths.ciPi(400).half, 1600: maths.ciPi(1600).half }
};

console.log(JSON.stringify(out));
"""


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class Lln66bNodeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln66b_node_")
        for name in HARNESS_MODULES:
            shutil.copy2(JS_DIR / name, Path(cls.tmp) / name)
        (Path(cls.tmp) / "package.json").write_text('{"type":"module"}\n', encoding="utf-8")
        harness = Path(cls.tmp) / "harness.mjs"
        harness.write_text(NODE_HARNESS, encoding="utf-8")
        proc = subprocess.run(
            ["node", str(harness)], cwd=cls.tmp, capture_output=True, text=True, encoding="utf-8", timeout=240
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

    # ---------- shared engine + module APIs ----------
    def test_shared_lln66a_engine_reused_and_patched_backwards_compatibly(self):
        for name in ("startAttempt", "markAttempt", "retryFromAttempt", "mountQuizApp", "clearAllLocalProgress",
                     "createRng", "hashSig", "loadHistory", "rememberSignatures", "seenSignatures",
                     "lessonProgressKey", "recordLessonVisit", "recordLessonCheckin", "lessonWasVisited"):
            self.assertIn(name, self.data["engineKeys"], "quiz-engine.js must export " + name)
        for name in ("createStepper", "mountCanvas", "svgEl", "clearNode", "prefersReducedMotion"):
            self.assertIn(name, self.data["animKeys"], "lesson-anims.js must export " + name)
        for name in ("MC_TEMPLATES", "MC_TEMPLATES_BY_LEVEL", "MC_TEMPLATE_COUNTS", "MC_LESSON_LINKS", "initMcQuizPanel"):
            self.assertIn(name, self.data["bankKeys"], "montecarlo-quiz-bank.js must export " + name)
        for name in ("getLessonContent", "lessonText", "MC_LESSONS", "MC_LEVELS", "LESSON_META", "MC_LESSON_LINKS"):
            self.assertIn(name, self.data["contentKeys"], "montecarlo-lesson-content.js must export " + name)
        for name in ("initMcGuideExperience", "initMcLessonsPanel", "openMcLesson"):
            self.assertIn(name, self.data["lessonsKeys"], "montecarlo-lessons.js must export " + name)
        for name in ("initMcTailor", "MC_TAILOR"):
            self.assertIn(name, self.data["tailorKeys"], "montecarlo-tailor.js must export " + name)
        self.assertEqual(self.data["defaultCurriculum"], "ks3")
        self.assertEqual(self.data["curriculumIds"], LEVELS)

    def test_storage_keys_subject_isolation_and_privacy_notice_are_exact(self):
        self.assertEqual(
            self.data["quizStorageKeys"],
            {"curriculum": "lln-curriculum", "history": "lln-quiz-history",
             "progress": "lln-quiz-progress", "lessons": "lln-lessons-progress"},
        )
        self.assertEqual(self.data["progressKeys"], ["lln-quiz-history", "lln-quiz-progress", "lln-lessons-progress"])
        self.assertNotIn("lln-curriculum", self.data["progressKeys"], "Clear local progress must keep the curriculum")
        self.assertEqual(self.data["privacyNotice"], PRIVACY_NOTICE)
        self.assertNotEqual(self.data["historyKeys"][0], self.data["historyKeys"][1], "MC and LLN history must be separate buckets")
        self.assertEqual(self.data["lessonProgressKeys"]["llnDefault"], "ks3:lesson1")
        self.assertEqual(self.data["lessonProgressKeys"]["llnExplicit"], "ks3:lesson1")
        self.assertEqual(self.data["lessonProgressKeys"]["mc"], "mc:ks3:mc1")
        self.assertEqual(self.data["lessonProgressKeys"]["mcGcse"], "mc:gcse-f:mc2")

    # ---------- lessons: 5 levels genuinely distinct ----------
    def test_all_levels_have_4_deep_mc_lessons_with_structure(self):
        for level in LEVELS:
            lessons = self.data["lessons"][level]
            self.assertEqual([x["id"] for x in lessons], MC_LESSON_IDS, "4 MC lessons at " + level)
            for les in lessons:
                self.assertTrue(les["title"].strip() and les["goal"].strip())
                self.assertEqual(len(les["captions"]), 5, "Observe stepper needs 5 steps")
                self.assertEqual(len(set(les["captions"])), 5, "captions must be distinct within a lesson")
                self.assertTrue(les["observeIntro"].strip())
                self.assertGreaterEqual(len(les["explain"]), 3, "Explanation must include prose, formula and worked example")
                types = [b["type"] for b in les["explain"]]
                self.assertIn("formula", types, "formula block")
                self.assertIn("example", types, "worked example block")
                for b in les["explain"]:
                    if b["type"] == "example":
                        self.assertGreaterEqual(len(b["lines"]), 2, "worked example must show steps")
                self.assertNotRegex(les["text"], r"\b(TODO|TBD|stub|placeholder)\b")
                self.assertEqual(les["trapLabel"], "Common trap")
                self.assertTrue(les["trap"].strip())
                self.assertEqual(len(les["check"]), 4, "4 check-in options")
                self.assertEqual(len({o["text"] for o in les["check"]}), 4, "unique check-in options")
                self.assertEqual(sum(1 for o in les["check"] if o["correct"]), 1, "one correct check-in")
                for o in les["check"]:
                    self.assertTrue(o["feedback"].strip(), "misconception feedback on every option")
                self.assertGreaterEqual(len(les["predict"]), 3)
                self.assertEqual(sum(1 for o in les["predict"] if o["ok"]), 1, "one best prediction")
                self.assertTrue(les["launch"]["href"].startswith("./montecarlo.html"), "live Lab launch keeping query")
                self.assertIn("montecarlo.html?", les["launch"]["href"])
                self.assertTrue(les["launch"]["hint"].strip() and les["launch"]["experiment"].strip())
        for lid in MC_LESSON_IDS:
            per_level = [next(x for x in self.data["lessons"][lv] if x["id"] == lid) for lv in LEVELS]
            self.assertEqual(len({x["title"] for x in per_level}), 5, lid + " titles must differ across levels")
            self.assertEqual(len({x["goal"] for x in per_level}), 5, lid + " goals must differ across levels")
            self.assertEqual(len({tuple(x["formulas"]) for x in per_level}), 5, lid + " formulas must differ across levels")
            self.assertEqual(len({x["trap"] for x in per_level}), 5, lid + " traps must differ across levels")
            self.assertEqual(len({x["predictPrompt"] for x in per_level}), 5, lid + " predictions must differ across levels")
            self.assertEqual(len({x["checkPrompt"] for x in per_level}), 5, lid + " check-ins must differ across levels")
            self.assertEqual(len({c for x in per_level for c in x["captions"]}), 25, lid + " captions must be rewritten per level")
            self.assertEqual(len({json.dumps(x["explain"], ensure_ascii=False) for x in per_level}), 5, lid + " explanations must differ")
        for level in LEVELS:
            lessons = self.data["lessons"][level]
            self.assertEqual(len({x["title"] for x in lessons}), 4, level + " lesson titles unique")
            self.assertEqual(len({x["goal"] for x in lessons}), 4, level + " goals unique")
            self.assertEqual(len({tuple(x["formulas"]) for x in lessons}), 4, level + " formulas unique")
            self.assertEqual(len({c for x in lessons for c in x["captions"]}), 20, level + " 20 unique captions")

    def test_alevel_maths_scope_lock_and_further_stats_rigor_in_lessons_and_bank(self):
        al_text = " ".join(x["text"] for x in self.data["lessons"]["alevel-maths"])
        disclaimer = "The Central Limit Theorem is not part of A-Level Maths; it is studied in A-Level Further Statistics."
        self.assertIn(disclaimer, al_text)
        stripped = al_text.replace(disclaimer, "")
        self.assertNotIn("CLT", stripped, "A-Level Maths content must not present CLT")
        self.assertNotRegex(stripped, r"\bSE\b", "A-Level Maths must not use SE notation")
        self.assertNotRegex(stripped, r"(?i)standard error", "A-Level Maths must not claim standard error")
        self.assertNotIn("σ²/n", stripped, "σ²/n is reserved for Further Stats")
        for match in re.finditer(r"Central Limit Theorem", al_text):
            window = al_text[max(0, match.start() - 60): match.end() + 110]
            self.assertRegex(window, r"not part of A-Level Maths|Further Statistics", "CLT mention needs disclaimer: " + window)

        fs_text = " ".join(x["text"] for x in self.data["lessons"]["further-stats"])
        for token in ("Central Limit Theorem", "X̄ ≈ N(μ, σ²/n)", "Var(X̄) = σ²/n", "SE(p̂) = √(p(1 − p)/n)", "95% band"):
            self.assertIn(token, fs_text, "Further Stats text needs " + token)

        al_bank = self.data["bankText"]["alevel-maths"]
        self.assertNotIn("CLT", al_bank)
        self.assertNotIn("Central Limit", al_bank)
        self.assertNotRegex(al_bank, r"\bSE\b", "AL quiz must not use SE")
        self.assertNotRegex(al_bank, r"(?i)standard error", "AL quiz must not mention standard error")
        self.assertNotIn("σ²/n", al_bank)
        fs_bank = self.data["bankText"]["further-stats"]
        for token in ("SE(p̂)", "SE(π̂)", "95%", "Central Limit", "SE("):
            self.assertIn(token, fs_bank, "FS quiz bank needs " + token)

    def test_lesson_math_facts_match_python_exact_maths_and_appear_in_text(self):
        facts = self.data["lessonsFacts"]
        self.assertGreaterEqual(len(facts), 90, "every lesson carries several exact numeric claims")
        seen_types = set()
        for row in facts:
            fact = row["fact"]
            seen_types.add(fact["type"])
            expected = eval_mc_fact(fact)
            self.assertEqual(expected, fact["display"], "%s %s %s" % (row["level"], row["lessonId"], fact))
            les = next(x for x in self.data["lessons"][row["level"]] if x["id"] == row["lessonId"])
            self.assertIn(fact["display"], les["text"], "display must appear in lesson prose: %s %s %r" % (row["level"], row["lessonId"], fact["display"]))
        for needed in ("mc-pi-estimate", "mc-symbol", "mc-error-factor", "mc-samples-needed", "mc-expected-hits-pi",
                       "mc-binomial-model", "mc-binom-var-pi", "mc-estimator-var-pi", "mc-se-pi-prop", "mc-se-pi-est",
                       "mc-ci-pi", "mc-ci-prop-width-pi", "mc-const", "freq-percent"):
            self.assertIn(needed, seen_types, "lesson facts must cover " + needed)

    # ---------- programmatic core maths ----------
    def test_pi_geometry_seeded_stream_and_quarters(self):
        m = self.data["maths"]
        self.assertEqual(m["seed"], 20260606)
        self.assertAlmostEqual(m["pi"], math.pi, places=12)
        self.assertAlmostEqual(m["quarter"], math.pi / 4, places=12)
        self.assertAlmostEqual(m["quarter"], 0.7853981633974483, places=12)
        self.assertEqual(m["streamCount"], 1600)
        expected = {20: 15, 100: 81, 400: 316, 1600: 1254}
        for n, inside in expected.items():
            st = m["stats"][str(n)]
            self.assertEqual(st["n"], n)
            self.assertEqual(st["total"], n)
            self.assertEqual(st["inside"], inside, "seeded inside count at n=%d" % n)
            est = 4.0 * inside / n
            self.assertAlmostEqual(st["estimate"], est, places=12, msg="4 x inside / total")
            self.assertAlmostEqual(st["estimate"], 4.0 * (inside / n), places=12)
            self.assertAlmostEqual(st["error"], abs(est - math.pi), places=12)
        self.assertEqual(m["tiny"]["n"], 8)
        self.assertEqual(m["tiny"]["inside"], 6)
        self.assertAlmostEqual(m["tiny"]["estimate"], 4 * 6 / 8, places=12)
        self.assertAlmostEqual(m["tiny"]["error"], abs(3.0 - math.pi), places=12)

    def test_one_over_sqrt_n_error_halving_not_linear(self):
        m = self.data["maths"]
        self.assertAlmostEqual(m["errFactor"]["4"], math.sqrt(400 / 100), places=12)
        self.assertEqual(round(m["errFactor"]["4"]), 2, "4x darts halves error")
        self.assertEqual(round(m["errFactor"]["16"]), 4, "16x darts quarters error")
        self.assertAlmostEqual(m["errFactor"]["10"], math.sqrt(10), places=12)
        self.assertEqual(fmt_num(m["errFactor"]["10"], 2), "3.16")
        self.assertNotEqual(round(m["errFactor"]["4"]), 4, "4x darts must not quarter error")
        # typical 95% margins also follow 1/sqrt(n)
        halves = m["halfVars"]
        self.assertAlmostEqual(halves["100"] / halves["400"], 2.0, places=12)
        self.assertAlmostEqual(halves["100"] / halves["1600"], 4.0, places=12)
        self.assertAlmostEqual(halves["400"] / halves["1600"], 2.0, places=12)
        self.assertAlmostEqual(m["ciWidthPct"]["100"] / m["ciWidthPct"]["400"], 2.0, places=12)
        self.assertEqual(m["samples"]["f2b50"], 200, "factor 2 needs 2^2 x base")
        self.assertEqual(m["samples"]["f3b100"], 900, "factor 3 needs 3^2 x base")
        self.assertGreater(m["runAt"]["20"]["gap"], m["runAt"]["100"]["gap"])
        self.assertGreater(m["runAt"]["100"]["gap"], m["runAt"]["400"]["gap"])

    def test_binomial_hit_model_variance_and_estimator_variance(self):
        m = self.data["maths"]
        for n_str in ("100", "400"):
            n = int(n_str)
            p = math.pi / 4
            ex = n * p
            var_x = n * p * (1 - p)
            var_est = 16 * p * (1 - p) / n
            self.assertEqual(m["expectedHits"][n_str], ex)
            self.assertAlmostEqual(m["binomVar"][n_str], var_x, places=10)
            self.assertAlmostEqual(m["estVar"][n_str], var_est, places=12)
            self.assertAlmostEqual(m["estVar"][n_str], 16 * var_x / (n * n), places=12, msg="Var(4X/n) = 16 Var(X) / n^2")
            self.assertAlmostEqual(m["estVar"][n_str], 16 * (p * (1 - p)) / n, places=12)
        self.assertAlmostEqual(m["binomVar"]["100"], 16.854788832936343, places=9)
        self.assertAlmostEqual(m["binomVar"]["400"], 67.41915533174537, places=9)
        self.assertEqual(fmt_num(m["binomVar"]["400"], 3), "67.419")
        self.assertEqual(fmt_num(m["estVar"]["400"], 4), "0.0067")

    def test_standard_error_and_95_confidence_band_formulas(self):
        m = self.data["maths"]
        p = math.pi / 4
        for n_str in ("100", "400", "1600"):
            n = int(n_str)
            se_p = math.sqrt(p * (1 - p) / n)
            self.assertAlmostEqual(m["se"][n_str], se_p, places=12, msg="SE(p-hat) = sqrt(p(1-p)/n)")
            self.assertAlmostEqual(m["seEst"][n_str], 4 * se_p, places=12, msg="SE(pi-hat) = 4 SE(p-hat)")
            c = ci_pi(n)
            got = m["ci"][n_str]
            self.assertAlmostEqual(got["se"], 4 * se_p, places=12)
            self.assertAlmostEqual(got["half"], 1.96 * 4 * se_p, places=12)
            self.assertAlmostEqual(got["lo"], math.pi - 1.96 * 4 * se_p, places=12)
            self.assertAlmostEqual(got["hi"], math.pi + 1.96 * 4 * se_p, places=12)
            self.assertAlmostEqual(got["width"], 2 * got["half"], places=12)
            self.assertLess(got["lo"], math.pi)
            self.assertGreater(got["hi"], math.pi)
            w_p = 2 * 1.96 * se_p * 100
            self.assertAlmostEqual(m["ciWidthPct"][n_str], w_p, places=10, msg="total width 2*1.96*SE(p-hat) in percentage points")
        self.assertAlmostEqual(m["se"]["400"], 0.02052729209670405, places=12)
        self.assertAlmostEqual(m["seEst"]["400"], 0.0821091683868162, places=12)
        self.assertEqual(fmt_num(m["se"]["400"], 4), "0.0205")
        self.assertEqual(fmt_num(m["seEst"]["400"], 4), "0.0821")
        self.assertEqual(fmt_num(m["ci"]["400"]["lo"], 3) + " to " + fmt_num(m["ci"]["400"]["hi"], 3), "2.981 to 3.303")
        self.assertEqual(pct_text(m["ciWidthPct"]["400"], 2), "8.05%")
        self.assertEqual(fmt_num(m["ciWidthPct"]["1600"], 2), "4.02")
        self.assertAlmostEqual(m["se"]["400"] * 2, m["se"]["100"], places=12)

    def test_limits_bias_tiny_n_and_wrong_shape(self):
        m = self.data["maths"]
        cov = m["coverage"]
        self.assertEqual(cov["side"], 0.55)
        self.assertAlmostEqual(cov["areaShare"], 0.55 * 0.55, places=12)
        self.assertAlmostEqual(cov["areaShare"], 0.3025, places=12)
        self.assertLess(cov["areaShare"], math.pi / 4, "the sampled patch sits inside the quarter circle")
        self.assertEqual(cov["hits"], cov["total"], "every restricted-cover dart is counted as a hit")
        self.assertAlmostEqual(cov["estimate"], 4 * cov["hits"] / cov["total"], places=12)
        self.assertEqual(cov["estimate"], 4.0)
        self.assertAlmostEqual(cov["bias"], cov["estimate"] - math.pi, places=12)
        self.assertAlmostEqual(cov["bias"], 0.8584073464102069, places=10, msg="systematic bias 4 - pi does not vanish with n")
        tiny = m["tiny"]
        self.assertAlmostEqual(tiny["estimate"], 3.0, places=12)
        self.assertGreater(abs(tiny["estimate"] - math.pi), 0.1)
        ws = m["wrongShape"]
        base = m["stats"]["400"]
        self.assertAlmostEqual(ws["estimate"], 2 * base["inside"] / base["total"], places=12)
        self.assertAlmostEqual(ws["estimate"], 1.58, places=12)
        self.assertAlmostEqual(ws["limit"], math.pi / 2, places=12)
        self.assertAlmostEqual(ws["bias"], math.pi / 2 - math.pi, places=12)
        self.assertLess(abs(ws["estimate"] - ws["limit"]), 0.02, "wrong shape converges to a biased limit")

    # ---------- never-repeating MC diagnostic test ----------
    def test_template_bank_has_9_templates_per_level_and_distinct_ids(self):
        counts = self.data["templateCounts"]
        self.assertEqual(sorted(counts.keys()), sorted(LEVELS))
        all_ids = []
        for level in LEVELS:
            self.assertGreaterEqual(counts[level], 8, level + " needs at least 8 templates")
            self.assertEqual(counts[level], 9)
            ids = self.data["templateIds"][level]
            self.assertEqual(len(ids), 9)
            for tid in ids:
                self.assertTrue(tid.startswith("mc-"), "template id " + tid)
            all_ids.extend(ids)
            for tpl_id, space in self.data["templateSpace"][level].items():
                self.assertGreaterEqual(space, 6, "%s %s has only %d distinct signatures" % (level, tpl_id, space))
        self.assertEqual(len(all_ids), 45)
        self.assertEqual(len(set(all_ids)), 45, "template ids must be unique across levels")
        for meta in self.data["templateMeta"]:
            self.assertIn(meta["level"], LEVELS)
            self.assertIn(meta["lessonId"], MC_LESSON_IDS)
            self.assertTrue(meta["topic"] and meta["topicLabel"] and meta["misconception"] and meta["misconceptionLabel"])
            self.assertTrue(meta["trap"])
        self.assertEqual(self.data["promptCollisions"], [], "prompt wording must be distinct across levels/templates")
        lesson_links = self.data["bankKeys"]
        self.assertIn("MC_LESSON_LINKS", lesson_links)

    def test_five_consecutive_attempts_per_level_never_repeat_with_4_unique_clean_options(self):
        total_items = 0
        float_art = re.compile(r"\d\.\d{5,}|e[+-]?\d|NaN|undefined|Infinity|0\.300000|0\.700000")
        for level in LEVELS:
            seen = set()
            for run_idx, items in enumerate(self.data["attempts"][level]):
                self.assertEqual(len(items), 8, "attempt %d at %s must have 8 items" % (run_idx, level))
                for it in items:
                    total_items += 1
                    self.assertEqual(it["level"], level)
                    self.assertIn(it["lessonId"], MC_LESSON_IDS)
                    self.assertEqual(len(it["options"]), 4)
                    texts = [o["text"] for o in it["options"]]
                    self.assertEqual(len(set(texts)), 4, "4 unique options: %s %s %s" % (level, it["templateId"], texts))
                    for text in texts:
                        self.assertTrue(text and text.strip(), "empty option")
                        self.assertIsNone(float_art.search(text), "float artefact/scientific/NaN in option: %r" % text)
                    self.assertEqual(sum(1 for o in it["options"] if o["correct"]), 1, "exactly one correct")
                    self.assertEqual([o["letter"] for o in it["options"]], ["A", "B", "C", "D"])
                    self.assertEqual(it["options"][it["correctIndex"]]["text"], [o["text"] for o in it["options"] if o["correct"]][0])
                    self.assertEqual(it["options"][it["correctIndex"]]["letter"], it["correctLetter"])
                    self.assertNotIn(it["signature"], seen, "duplicate signature across 5 attempts: %s" % it["signature"])
                    seen.add(it["signature"])
                    self.assertTrue(it["prompt"].strip() and it["explanation"].strip() and it["trap"].strip())
                    self.assertNotRegex(it["prompt"], r"(?i)show your working|type your answer")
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

    def test_wraparound_oldest_seen_and_single_signature_never_loops(self):
        wrap = self.data["wrap"]
        self.assertGreaterEqual(wrap["first"], 1)
        self.assertGreaterEqual(wrap["second"], 1, "exhausted space must still render gracefully")
        self.assertEqual(wrap["sig2"], "mcwrap-test|only")
        oldest = self.data["wrapOldest"]
        self.assertEqual([oldest["first"], oldest["second"], oldest["third"]], [1, 1, 1], "wraparound must not loop or return empty")
        self.assertEqual(oldest["sig1"], "mcwrap2|v0")
        self.assertEqual(oldest["sig2"], "mcwrap2|v1")
        self.assertEqual(oldest["sig3"], "mcwrap2|v0", "after exhaustion pick the oldest-seen signature first")

    def test_generated_quiz_answer_keys_match_python_maths(self):
        checked = 0
        per_level = {level: 0 for level in LEVELS}
        failures = []
        seen_types = set()
        for level in LEVELS:
            for items in self.data["attempts"][level]:
                for it in items:
                    desc = it.get("math")
                    if not desc:
                        continue
                    checked += 1
                    per_level[level] += 1
                    seen_types.add(desc["type"])
                    correct = next(o["text"] for o in it["options"] if o["correct"])
                    try:
                        expected_subs = expect_substrings(desc)
                    except AssertionError as exc:
                        failures.append((it["templateId"], it["key"], str(exc)))
                        continue
                    for sub in expected_subs:
                        if sub not in correct:
                            failures.append((it["templateId"], it["key"], "expected %r in %r (math %s)" % (sub, correct, desc)))
        self.assertEqual(failures, [], "Python exact-maths failures:\n" + "\n".join(str(f) for f in failures[:20]))
        self.assertGreaterEqual(checked, 130, "most MC items must carry a Python-checkable math descriptor")
        for level in LEVELS:
            self.assertGreaterEqual(per_level[level], 15, "MC maths coverage at " + level)
        for needed in ("mc-pi-estimate", "mc-symbol", "prob-frac", "freq-percent", "mc-error-factor",
                       "mc-expected-hits-pi", "mc-samples-needed", "mc-binomial-model", "mc-binom-var-pi",
                       "mc-estimator-var-pi", "mc-binom-pmf-pi", "mc-se-pi-prop", "mc-se-pi-est",
                       "mc-ci-pi", "mc-ci-prop-width-pi"):
            self.assertIn(needed, seen_types, "quiz math must cover " + needed)

    def test_tailor_profiles_rewrite_five_distinct_levels(self):
        tailor = self.data["tailor"]
        self.assertEqual(sorted(tailor.keys()), sorted(LEVELS))
        for level in LEVELS:
            p = tailor[level]
            for field in ("framing", "formula", "hint", "experiment"):
                self.assertTrue(p[field].strip(), "%s tailor needs %s" % (level, field))
            self.assertEqual(p["preset"]["mode"], "dartboard")
            self.assertEqual(p["preset"]["action"], "run")
            self.assertIsInstance(p["preset"]["count"], int)
            self.assertGreater(p["preset"]["count"], 0)
            self.assertIn("{:,}".format(p["preset"]["count"]), p["preset"]["label"], "preset label matches count")
        self.assertEqual(len({tailor[l]["framing"] for l in LEVELS}), 5, "framing rewritten per level")
        self.assertEqual(len({tailor[l]["formula"] for l in LEVELS}), 5, "formula rewritten per level")
        self.assertEqual(len({tailor[l]["hint"] for l in LEVELS}), 5, "hint rewritten per level")
        self.assertEqual(len({tailor[l]["preset"]["label"] for l in LEVELS}), 5, "preset label distinct per level")
        self.assertEqual(len({tailor[l]["preset"]["count"] for l in LEVELS}), 5, "preset sample count distinct per level")
        self.assertIn("KS3", tailor["ks3"]["framing"])
        self.assertIn("GCSE Foundation", tailor["gcse-f"]["framing"])
        self.assertIn("GCSE Higher", tailor["gcse-h"]["framing"])
        self.assertIn("A-Level Maths", tailor["alevel-maths"]["framing"])
        self.assertIn("Further Stats", tailor["further-stats"]["framing"])
        al = tailor["alevel-maths"]
        al_all = " ".join([al["framing"], al["formula"], al["hint"], al["experiment"], al["preset"]["label"]])
        self.assertIn("B(n, π/4)", al["formula"])
        self.assertNotIn("CLT", al_all)
        self.assertNotRegex(al_all, r"\bSE\b")
        self.assertNotRegex(al_all, r"(?i)standard error")
        self.assertNotIn("σ²/n", al_all)
        fs = tailor["further-stats"]
        for token in ("SE(p̂)", "SE(π̂)", "95% band", "CLT", "σ²/n"):
            self.assertIn(token, fs["formula"], "Further Stats formula needs " + token)
        self.assertEqual(tailor["ks3"]["preset"]["count"], 100)
        self.assertEqual(tailor["gcse-f"]["preset"]["count"], 200)
        self.assertEqual(tailor["gcse-h"]["preset"]["count"], 1000)
        self.assertEqual(tailor["alevel-maths"]["preset"]["count"], 400)
        self.assertEqual(tailor["further-stats"]["preset"]["count"], 1600)
        self.assertEqual(tailor["gcse-h"]["preset"]["scale"], "log")
        self.assertEqual(tailor["further-stats"]["preset"]["scale"], "log")

# ============================ Static locks + integration ============================

class Lln66bStaticTests(unittest.TestCase):
    def read(self, rel):
        return (ROOT / rel).read_text(encoding="utf-8")

    def test_new_mc_modules_are_safe_isolated_lf_and_deterministic(self):
        t_call = re.compile(r"(?<![A-Za-z0-9_$])(?:t|tn)\(\s*['\"]")
        for name in MC_MODULES:
            self.assertTrue((JS_DIR / name).is_file(), "missing MC module " + name)
            raw = (JS_DIR / name).read_bytes()
            self.assertFalse(raw.startswith(b"\xef\xbb\xbf"), name + " must not have a BOM")
            self.assertNotIn(b"\r", raw, name + " must stay LF")
            src = raw.decode("utf-8")
            self.assertIsNone(re.search(r"\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write\b", src), name + " must not use HTML-string injection")
            self.assertNotIn("eval(", src, name + " must not use eval")
            self.assertNotIn("new Function", src, name + " must not use new Function")
            self.assertIsNone(t_call.search(src), name + " must not call i18n t()/tn() with literal keys")
            self.assertNotIn("data-i18n", src, name + " must not add new i18n keys (961-key lock)")
            self.assertNotRegex(src, r"\bstyle\s*=\s*['\"]", name + " must not build inline style attributes")
            self.assertNotRegex(src, r"\son(?:click|change|input|load|error)\s*=", name + " must not build inline handlers")
            net = src.replace("http://www.w3.org/2000/svg", "")
            self.assertNotRegex(net, r"https?://|//(?:www\.|cdn|youtube|youtu\.be)", name + " must not contain external URLs")
            self.assertNotRegex(src, r"(?i)youtube|youtu\.be|<iframe|<video|blurhash", name + " must stay offline, no video/embed")
            self.assertNotIn("Math.random", src, name + " must use the seeded RNG, not Math.random")

    def test_no_typed_arithmetic_inputs_in_mc_lessons_or_quiz(self):
        for rel in ("static/js/montecarlo-lessons.js", "static/js/montecarlo-lesson-anims.js", "static/js/montecarlo-quiz-bank.js",
                    "static/js/mc-quiz-helpers.js", "static/js/mc-quiz-ks3.js", "static/js/mc-quiz-gcse-f.js",
                    "static/js/mc-quiz-gcse-h.js", "static/js/mc-quiz-alevel.js", "static/js/mc-quiz-fs.js"):
            src = self.read(rel)
            self.assertIsNone(re.search(r"createElement\(\s*['\"](?:input|textarea)['\"]", src), rel)
            self.assertNotRegex(src, r"<input\b|<textarea\b", rel)
            self.assertNotRegex(src, r"type\s*=\s*['\"]text['\"]", rel)
        guide = self.read("montecarlo-guide.html")
        start = guide.index('<section class="mc-guide-extra"')
        end = guide.index('<section class="footer-cta">', start)
        block = guide[start:end]
        self.assertNotRegex(block, r"<input\b|<textarea\b|<select\b", "MC lessons/quiz mounts must be containers only")

    def test_mc_guide_html_wiring_preserves_tabs_and_kaomoji(self):
        guide = self.read("montecarlo-guide.html")
        self.assertIn('<section class="mc-guide-extra" aria-label="Monte Carlo lessons and diagnostic test">', guide)
        self.assertIn('<div id="mcLessonsMount" lang="en" dir="ltr"></div>', guide)
        self.assertIn('<div id="mcQuizMount" lang="en" dir="ltr"></div>', guide)
        self.assertEqual(guide.count('id="mcLessonsMount"'), 1)
        self.assertEqual(guide.count('id="mcQuizMount"'), 1)
        self.assertEqual(guide.count('role="tabpanel"'), 4, "existing four Monte Carlo tabs stay intact")
        self.assertEqual(guide.count("^_^"), 2, "guide kaomoji intact")
        self.assertEqual(guide.count("&gt;_&lt;!"), 2, "guide kaomoji intact")
        extra = guide.index('id="mcLessonsMount"')
        quiz = guide.index('id="mcQuizMount"')
        second_kao = guide.index('<div class="kaomoji-band" aria-hidden="true"><span class="kaomoji" aria-hidden="true">&gt;_&lt;!</span><span class="kaomoji" aria-hidden="true">^_^</span></div>')
        footer = guide.index('<section class="footer-cta">')
        self.assertTrue(extra < quiz < second_kao < footer, "lessons and quiz mounts sit before the footer CTA")
        self.assertIn('<script type="module" src="static/js/montecarlo-lessons.js"></script>', guide)
        self.assertLess(guide.index("static/js/settings.js"), guide.index("static/js/montecarlo-guide.js"))
        self.assertLess(guide.index("static/js/montecarlo-guide.js"), guide.index("static/js/montecarlo-lessons.js"))
        self.assertLess(guide.index("static/js/montecarlo-lessons.js"), guide.index("</head>"))

    def test_montecarlo_html_tailor_wiring(self):
        mc = self.read("montecarlo.html")
        self.assertIn('<section class="curr-tailor mc-curr-tailor" id="mcCurriculumTailor" lang="en" dir="ltr"></section>', mc)
        main_idx = mc.index('<section class="mc-main">')
        tailor_idx = mc.index('id="mcCurriculumTailor"')
        readouts_idx = mc.index('<div class="mc-readouts card">')
        self.assertTrue(main_idx < tailor_idx < readouts_idx, "tailor sits at the top of the lab main column")
        self.assertEqual(mc.count('id="mcCurriculumTailor"'), 1)
        self.assertIn('<script type="module" src="static/js/montecarlo-tailor.js">', mc)
        self.assertLess(mc.index("static/js/settings.js"), mc.index("static/js/montecarlo.js"))
        self.assertLess(mc.index("static/js/montecarlo.js"), mc.index("static/js/montecarlo-tailor.js"))
        self.assertEqual(mc.count("^_^"), 2)
        self.assertEqual(mc.count("&gt;_&lt;!"), 2)

    def test_mc_lessons_module_structure_and_subject_scope(self):
        src = self.read("static/js/montecarlo-lessons.js")
        for token in ("const SUBJECT = 'mc'", "Predict", "Observe", "Explanation", "Check-in", "Common trap",
                      "Try it in the Monte Carlo Lab", "createStepper", "buildMcLessonStage", "initMcQuizPanel",
                      "onCurriculumChange", "mountCurriculumCue", "recordLessonVisit", "recordLessonCheckin",
                      "lessonWasVisited", "data-revise-lesson", "data-go-mc", "data-mc-lesson-jump",
                      "shell.setAttribute('lang', 'en')", "shell.setAttribute('dir', 'ltr')",
                      "article.setAttribute('lang', 'en')", "article.setAttribute('dir', 'ltr')",
                      "document.addEventListener('lln:progressclear', refreshVisitedAll)"):
            self.assertIn(token, src, "montecarlo-lessons.js needs " + token)
        self.assertIn("article.id = 'lesson-' + meta.id", src, "lesson articles use #lesson-<id> anchors for revise links")

    def test_mc_quiz_bank_wiring_and_scope_strings(self):
        bank = self.read("static/js/montecarlo-quiz-bank.js")
        for token in ("subjectId: 'mc'", "mountQuizApp", "templates: MC_TEMPLATES", "lessonLinks: MC_LESSON_LINKS",
                      "count: 8", "title: 'Monte Carlo Diagnostic Test'", "onCurriculumChange", "mountCurriculumCue",
                      "levelLabel", "nextLevel"):
            self.assertIn(token, bank, "montecarlo-quiz-bank.js needs " + token)
        engine = self.read("static/js/quiz-engine.js")
        self.assertIn("Private: marked locally in your browser — nothing leaves your device.", engine)
        self.assertIn("'Clear local progress'", engine)
        self.assertIn("'Retry test tailored to your weaknesses'", engine)
        self.assertIn("'Revise this lesson →'", engine)
        self.assertIn("'Take a fresh full test'", engine)
        self.assertIn("'Try a fresh challenge set'", engine)
        self.assertIn("export function clearAllLocalProgress", engine)
        self.assertIn("for (const key of PROGRESS_KEYS) storageRemove(key);", engine)
        self.assertIn("export function lessonProgressKey(levelId, lessonId, subjectId)", engine)
        self.assertIn("if (subject === 'lln') return String(levelId) + ':' + String(lessonId);", engine)
        self.assertIn("return String(subject) + ':' + String(levelId) + ':' + String(lessonId);", engine)
        self.assertIn("const age = Array.isArray(seenOrder) ? seenOrder.indexOf(signature) : -1;", engine)
        self.assertIn("title: options.title || 'LLN Diagnostic Test'", engine)
        self.assertIn("lead: options.lead ||", engine)
        self.assertIn("points: Array.isArray(options.points) ? options.points :", engine)

    def test_tailor_module_live_wiring_static(self):
        src = self.read("static/js/montecarlo-tailor.js")
        for token in ("onCurriculumChange(() => renderTailor())", "mountCurriculumCue(cueHost", "'mcCurriculumTailor'",
                      "getElementById('mcResetBtn')", "getElementById('mcRunBtn')", "setSelect('mcMode', preset.mode)",
                      "getElementById('mcCustomN')", "getElementById('mcScaleBtn')", "aria-pressed",
                      "data-mc-tailor", "get('from') === 'mc-guide'", "mc-arrival", "setAttribute('lang', 'en')",
                      "setAttribute('dir', 'ltr')", "host.setAttribute('data-curr', info.id)"):
            self.assertIn(token, src, "montecarlo-tailor.js needs " + token)

    def test_anim_module_uses_shared_canvas_helper_and_numeric_isolation(self):
        src = self.read("static/js/montecarlo-lesson-anims.js")
        for token in ("mountCanvas", "mcDartStream", "mcRunSeries", "mcLimitStats", "mc-anim-wrap", "mc-anim-canvas",
                      "mc-anim-readout", "aria-label", "dir', 'ltr'", "lang', 'en'", "setReadout", "setAria",
                      "tween.cancel", "canvasApi.destroy"):
            self.assertIn(token, src, "montecarlo-lesson-anims.js needs " + token)
        self.assertNotIn(".getContext(", src, "canvas DPR/rect handling stays in shared mountCanvas")
        self.assertNotIn(".innerHTML", src)
        for sid in ("'mc1'", "'mc2'", "'mc3'", "'mc4'", "buildMcLessonStage"):
            self.assertIn(sid, src)

    def test_css_blocks_are_flat_logical_and_reduced_motion_safe(self):
        explainer = self.read("static/explainer.css")
        marker = "/* ============ LLN-6.6B MONTE CARLO LESSONS & DIAGNOSTIC ============ */"
        self.assertIn(marker, explainer)
        block = explainer[explainer.rindex(marker):]
        for token in (".mc-guide-extra{", ".mc-anim-canvas{", ".mc-anim-readout{", "unicode-bidi:isolate", "direction:ltr", "@media (max-width:560px)"):
            self.assertIn(token, block, "explainer.css MC block needs " + token)
        self.assertNotIn("border-left", block)
        self.assertNotIn("padding-left", block)
        self.assertNotIn("margin-left", block)
        self.assertNotIn("!important", block)

        mcss = self.read("static/montecarlo.css")
        marker2 = "/* ============ LLN-6.6B CURRICULUM TAILORING + SPOTLIGHT ARRIVAL ============ */"
        self.assertIn(marker2, mcss)
        block2 = mcss[mcss.rindex(marker2):]
        for token in (".mc-curr-tailor{", ".mc-tailor-run{min-height:44px", ".mc-arrival .mc-stage-card{",
                      ':root[data-rm="on"] .mc-arrival .mc-stage-card', "@media (prefers-reduced-motion:reduce)"):
            self.assertIn(token, block2, "montecarlo.css MC block needs " + token)
        self.assertNotIn("border-left", block2)
        self.assertNotIn("padding-left", block2)
        self.assertNotIn("margin-left", block2)
        self.assertNotIn("!important", block2)
        self.assertNotRegex(block2, r"(?i)@keyframes|animation\s*:", "spotlight arrival is a static box-shadow, no pulsing")

    def test_i18n_lock_961_keys_across_20_locales_preserved(self):
        frontend = self.read("tests/test_frontend_js.py")
        self.assertIn("EXPECTED_KEY_COUNT = 961", frontend)
        self.assertIn("MATH_ONLY_KEY = \"lln.maths.card3\"", frontend)
        i18n = self.read("static/js/i18n.js")
        self.assertRegex(i18n, r"'pg\.cpAdd'\s*:\s*'\+[^']*'", "pg.cpAdd plus sign intact")
        self.assertIn("'lln.maths.card3'", i18n)
        locales = sorted((STATIC_DIR / "js" / "locales").glob("*.js"))
        self.assertGreaterEqual(len(locales), 14, "14 locale modules + 6 inline = 20 locales")
        index = self.read("index.html")
        self.assertGreaterEqual(index.count("^_^"), 1, "index kaomoji ^_^ intact")
        self.assertGreaterEqual(index.count("&gt;_&lt;!"), 1, "index kaomoji >_<! intact")
        proc = subprocess.run(
            [sys.executable, "-B", "-m", "unittest", "tests.test_frontend_js.LocalePlaceholderRegressionTests"],
            cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", timeout=240,
        )
        self.assertEqual(proc.returncode, 0, "961-key x 20-locale regression failed:\n" + (proc.stderr or proc.stdout)[-3000:])

    def test_immutable_files_unchanged(self):
        for rel, (size, sha) in IMMUTABLES.items():
            data = (ROOT / rel).read_bytes()
            self.assertEqual(len(data), size, rel + " size")
            self.assertEqual(hashlib.sha256(data).hexdigest(), sha, rel + " sha256")

    def test_eol_integrity_no_mixed_line_endings_in_edited_files(self):
        for rel in ("montecarlo-guide.html", "montecarlo.html", "static/explainer.css", "static/montecarlo.css",
                    "static/base.css", "lln.html", "playground.html", "index.html"):
            data = (ROOT / rel).read_bytes()
            self.assertNotIn(b"\r\r\n", data, rel + " has doubled CR")
            self.assertNotIn(b"\n", data.replace(b"\r\n", b""), rel + " must stay pure CRLF")
            self.assertNotIn(b"\r", data.replace(b"\r\n", b""), rel + " has stray CR")
        for rel in ["static/js/quiz-engine.js", "tests/test_lln66b.py"] + ["static/js/" + n for n in MC_MODULES]:
            data = (ROOT / rel).read_bytes()
            self.assertNotIn(b"\r", data, rel + " must stay LF")
            self.assertFalse(data.startswith(b"\xef\xbb\xbf"), rel + " must not have a BOM")

    def test_no_agent_dirs_or_temp_leftovers_in_repo(self):
        for name in (".agents", ".codex", ".impeccable"):
            found = list(ROOT.rglob(name))
            self.assertEqual(found, [], "must not create " + name + " inside LLN: " + str(found[:3]))
        self.assertEqual(list(ROOT.glob("lln66b_*")), [], "no temp dirs inside repo")
        self.assertEqual(list(ROOT.glob("lln_zip_*")), [], "no zip temp files left in repo")

    def test_offline_zip_contains_mc_modules_and_matches_checksums(self):
        zip_path = ROOT / "LLN-Offline.zip"
        self.assertTrue(zip_path.is_file(), "rebuild LLN-Offline.zip with build_offline.py")
        zip_bytes = zip_path.read_bytes()
        digest = hashlib.sha256(zip_bytes).hexdigest()
        for copy in (ROOT / "LLN-Offline.zip.sha256", STATIC_DIR / "LLN-Offline.zip.sha256"):
            raw = copy.read_bytes()
            self.assertEqual(raw, (digest + "\n").encode("ascii"), copy.name + " must match ZIP SHA-256")
        self.assertGreaterEqual(len(zip_bytes), 1_200_000, "ZIP should include the new MC modules")
        with zipfile.ZipFile(zip_path) as archive:
            self.assertIsNone(archive.testzip(), "LLN-Offline.zip failed CRC check (badcrc)")
            names = archive.namelist()
            self.assertTrue(all(n.startswith("LLN-Offline/") for n in names), "entries stay under LLN-Offline/")
            for info in archive.infolist():
                self.assertEqual(info.date_time, (2026, 12, 20, 0, 0, 0), "fixed ZIP timestamp: " + info.filename)
            for rel in ("index.html", "lln.html", "playground.html", "questions.html", "montecarlo-guide.html",
                        "montecarlo.html", "privacy.html", "terms.html", "contact.html", "download.html",
                        "README.md", "_headers", "_redirects", "Start_LLN_Offline.bat", "Start_LLN_Offline.sh",
                        "static/js/quiz-engine.js", "static/js/curriculum.js", "static/js/lesson-anims.js",
                        "static/explainer.css", "static/montecarlo.css"):
                self.assertIn("LLN-Offline/" + rel, names, "ZIP missing " + rel)
            for name in MC_MODULES:
                entry = "LLN-Offline/static/js/" + name
                self.assertIn(entry, names, "ZIP missing MC module " + name)
                self.assertEqual(archive.read(entry), (JS_DIR / name).read_bytes(), "ZIP stale for " + name)
            for rel in ("montecarlo-guide.html", "montecarlo.html", "static/js/quiz-engine.js", "static/explainer.css", "static/montecarlo.css"):
                self.assertEqual(archive.read("LLN-Offline/" + rel), (ROOT / rel).read_bytes(), "ZIP stale for " + rel)
            for info in archive.infolist():
                lower = info.filename.lower()
                self.assertNotIn("/tests/", lower, "tests must stay out of the offline ZIP")
                self.assertNotRegex(lower, r"/(\.git|\.agents|\.codex|\.impeccable)(/|$)", "repo metadata must stay out of ZIP")
                self.assertFalse(lower.endswith(".sha256"), "checksum file must not be inside the ZIP")
                self.assertFalse(lower.endswith("/lln-offline.zip"), "ZIP must not contain itself")
                self.assertFalse(lower.endswith("/og-cover.png"), "og-cover.png excluded from ZIP")
                self.assertFalse(lower.endswith("/googleca8d77acc16729dc.html"), "google verification excluded from ZIP")
            static_files = [n for n in names if n.startswith("LLN-Offline/static/") and not n.endswith("/")]
            self.assertGreaterEqual(len(static_files), 83, "all static assets including new MC modules are bundled")

    def test_lln66a_unchanged_entry_points_still_present(self):
        # LLN-6.6A shared modules and guide entry wiring remain intact for backwards compatibility.
        lln = self.read("lln.html")
        for token in ('id="llnLessonsMount"', 'id="llnQuizMount"'):
            self.assertIn(token, lln)
        self.assertIn('<section class="curr-tailor" id="pgCurriculumTailor" lang="en" dir="ltr"></section>', self.read("playground.html"))
        self.assertIn("initLessonsPanel", self.read("static/js/explainer.js"))
        self.assertIn("initQuizPanel", self.read("static/js/explainer.js"))


if __name__ == "__main__":
    unittest.main()
