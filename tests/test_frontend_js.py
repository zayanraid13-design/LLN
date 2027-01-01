# tests/test_frontend_js.py
"""Node-based tests for static/js/rng.js and static/js/stats.js, plus Python/JS band parity."""

import json
import re
from collections import Counter
from html.parser import HTMLParser
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import engine

JS_DIR = Path(ROOT) / "static" / "js"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"
MASK = 0xFFFFFFFF
PS = (0.01, 0.2, 0.5, 0.8, 0.99)

# util.js (imported by stats.js) reads matchMedia at module load, so stub it before importing.
PRELUDE = "globalThis.matchMedia = () => ({ matches: false });\n"


def _rmtree_temp(path):
    """Remove a temp tree, clearing read-only bits copied from Windows source dirs."""
    for attempt in range(3):
        if not os.path.exists(path):
            return
        for root, dirs, files in os.walk(path):
            for name in dirs + files:
                target = os.path.join(root, name)
                try:
                    os.chmod(target, os.stat(target).st_mode | 0o200)
                except OSError:
                    pass
        try:
            os.chmod(path, os.stat(path).st_mode | 0o200)
            shutil.rmtree(path)
            return
        except FileNotFoundError:
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(0.2)


def imul(a, b):
    return (a * b) & MASK


def ref_xmur3_first(text):
    """Python reference for the first value returned by xmur3(text)() in rng.js."""
    h = (1779033703 ^ len(text)) & MASK
    for ch in text:
        h = imul(h ^ ord(ch), 3432918353)
        h = ((h << 13) | (h >> 19)) & MASK
    h = imul(h ^ (h >> 16), 2246822507)
    h = imul(h ^ (h >> 13), 3266489909)
    return (h ^ (h >> 16)) & MASK


def ref_sequence(seed, count):
    """Python reference for makeRng(seed).next() called count times."""
    a = ref_xmur3_first(str(seed))
    out = []
    for _ in range(count):
        a = (a + 0x6D2B79F5) & MASK
        t = imul(a ^ (a >> 15), 1 | a)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & MASK) ^ t
        out.append(((t ^ (t >> 14)) & MASK) / 4294967296)
    return out


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class JsTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Copy the modules (unchanged) beside a package.json so Node treats them as ES modules.
        cls.tmp = tempfile.mkdtemp(prefix="lln_js_")
        for name in ("rng.js", "stats.js", "util.js", "i18n.js", "questions-bank.js", "montecarlo-math.js"):
            shutil.copyfile(JS_DIR / name, Path(cls.tmp) / name)
        shutil.copytree(JS_DIR / "locales", Path(cls.tmp) / "locales", dirs_exist_ok=True)
        (Path(cls.tmp) / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        cls.rng_url = (Path(cls.tmp) / "rng.js").as_uri()
        cls.stats_url = (Path(cls.tmp) / "stats.js").as_uri()
        cls.questions_url = (Path(cls.tmp) / "questions-bank.js").as_uri()
        cls.montecarlo_url = (Path(cls.tmp) / "montecarlo-math.js").as_uri()
        cls.i18n_url = (Path(cls.tmp) / "i18n.js").as_uri()

    @classmethod
    def tearDownClass(cls):
        _rmtree_temp(cls.tmp)

    @classmethod
    def run_js(cls, body):
        script = (
            PRELUDE
            + f"const rng = await import({json.dumps(cls.rng_url)});\n"
            + f"const stats = await import({json.dumps(cls.stats_url)});\n"
            + body
        )
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", script],
            shell=False,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
        )
        if proc.returncode != 0:
            raise AssertionError(f"node exited with {proc.returncode}:\n{proc.stderr}")
        return json.loads(proc.stdout)


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestRngJs(JsTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.out = cls.run_js(
            """
const seqOf = (seed, k) => { const r = rng.makeRng(seed); return Array.from({ length: k }, () => r.next()); };
const r = rng.makeRng('state-demo');
for (let i = 0; i < 7; i++) r.next();
const saved = r.a;
const first = Array.from({ length: 5 }, () => r.next());
r.a = saved;
const replay = Array.from({ length: 5 }, () => r.next());
const r2 = rng.makeRng('state-demo');
r2.a = saved;
const fresh = Array.from({ length: 5 }, () => r2.next());
const q = rng.makeRng('x');
q.a = 4294967296 + 5;
console.log(JSON.stringify({
  alpha: seqOf('alpha', 8), alpha2: seqOf('alpha', 8), beta: seqOf('beta', 8),
  num42: seqOf(42, 8), str42: seqOf('42', 8),
  xmur: [rng.xmur3('alpha')(), rng.xmur3('alpha')(), rng.xmur3('beta')(), rng.xmur3('')()],
  initA: rng.makeRng('alpha').a,
  saved, first, replay, fresh, coerced: q.a,
  sameNamespace: rng.Rng.makeRng === rng.makeRng && rng.Rng.xmur3 === rng.xmur3
}));
"""
        )

    def test_same_seed_gives_same_sequence(self):
        self.assertEqual(self.out["alpha"], self.out["alpha2"])

    def test_different_seeds_give_different_sequences(self):
        self.assertNotEqual(self.out["alpha"], self.out["beta"])

    def test_numeric_seed_is_stringified(self):
        self.assertEqual(self.out["num42"], self.out["str42"])

    def test_values_are_in_unit_interval_and_distinct(self):
        for key in ("alpha", "beta", "num42"):
            with self.subTest(seed=key):
                self.assertTrue(all(0.0 <= v < 1.0 for v in self.out[key]))
                self.assertEqual(len(set(self.out[key])), 8)

    def test_sequences_match_python_reference(self):
        self.assertEqual(self.out["alpha"], ref_sequence("alpha", 8))
        self.assertEqual(self.out["beta"], ref_sequence("beta", 8))
        self.assertEqual(self.out["num42"], ref_sequence(42, 8))

    def test_xmur3_is_deterministic_and_matches_reference(self):
        a1, a2, b, empty = self.out["xmur"]
        self.assertEqual(a1, a2)
        self.assertNotEqual(a1, b)
        self.assertEqual(a1, ref_xmur3_first("alpha"))
        self.assertEqual(b, ref_xmur3_first("beta"))
        self.assertEqual(empty, ref_xmur3_first(""))
        self.assertEqual(self.out["initA"], a1)

    def test_state_save_and_restore(self):
        self.assertIsInstance(self.out["saved"], int)
        self.assertEqual(self.out["replay"], self.out["first"])
        self.assertEqual(self.out["fresh"], self.out["first"])

    def test_state_setter_coerces_to_int32(self):
        self.assertEqual(self.out["coerced"], 5)

    def test_namespace_exports_match_named_exports(self):
        self.assertTrue(self.out["sameNamespace"])


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestStatsJs(JsTestCase):
    def setUp(self):
        self.out = self.run_js(
            """
console.log(JSON.stringify({
  nice: {
    zero: stats.niceStep(0), negative: stats.niceStep(-3), nan: stats.niceStep(NaN), inf: stats.niceStep(Infinity),
    one: stats.niceStep(1), half: stats.niceStep(0.5), onePointFive: stats.niceStep(1.5),
    twoPointTwo: stats.niceStep(2.2), three: stats.niceStep(3), seven: stats.niceStep(7),
    eleven: stats.niceStep(11), small: stats.niceStep(0.03), exact: stats.niceStep(250)
  },
  short: [0, 7, 999, 1000, 1500, 12000, 999999, 1e6, 2500000, 1e7].map(n => stats.shortN(n)),
  band: {
    nZero: stats.bandBounds(0.5, 0), nNegative: stats.bandBounds(0.5, -5), nNaN: stats.bandBounds(0.5, NaN),
    pZero: stats.bandBounds(0, 10), pOne: stats.bandBounds(1, 10), pNaN: stats.bandBounds(NaN, 10),
    pBelow: stats.bandBounds(-0.5, 10), pAbove: stats.bandBounds(1.5, 10),
    exactLow: stats.bandBounds(0.01, 10), exactHigh: stats.bandBounds(0.99, 10), exactHalf: stats.bandBounds(0.5, 1),
    boundary: stats.bandBounds(0.5, 50), belowBoundary: stats.bandBounds(0.5, 49),
    normal: stats.bandBounds(0.5, 10000), stringP: stats.bandBounds('0.5', 10000)
  },
  margin: {
    nZero: stats.bandMargin(0.5, 0), pZero: stats.bandMargin(0, 10),
    exact: stats.bandMargin(0.01, 10), normal: stats.bandMargin(0.5, 10000)
  },
  sameNamespace: stats.Stats.bandBounds === stats.bandBounds && stats.Stats.niceStep === stats.niceStep
}));
"""
        )

    def assert_pair(self, actual, expected, delta=1e-12):
        self.assertEqual(len(actual), 2)
        self.assertAlmostEqual(actual[0], expected[0], delta=delta)
        self.assertAlmostEqual(actual[1], expected[1], delta=delta)

    def test_nice_step_falls_back_to_one_for_invalid_input(self):
        nice = self.out["nice"]
        for key in ("zero", "negative", "nan", "inf"):
            with self.subTest(case=key):
                self.assertEqual(nice[key], 1)

    def test_nice_step_rounds_up_to_1_2_2p5_5_10_multiples(self):
        nice = self.out["nice"]
        expected = {
            "one": 1,
            "half": 0.5,
            "onePointFive": 2,
            "twoPointTwo": 2.5,
            "three": 5,
            "seven": 10,
            "eleven": 20,
            "small": 0.05,
            "exact": 250,
        }
        for key, value in expected.items():
            with self.subTest(case=key):
                self.assertAlmostEqual(nice[key], value, delta=1e-12)

    def test_short_n(self):
        self.assertEqual(
            self.out["short"],
            ["0", "7", "999", "1k", "1.5k", "12k", "999.999k", "1M", "2.5M", "10M"],
        )

    def test_band_bounds_invalid_n_gives_full_range(self):
        for key in ("nZero", "nNegative", "nNaN"):
            with self.subTest(case=key):
                self.assertEqual(self.out["band"][key], [0, 1])

    def test_band_bounds_degenerate_probabilities(self):
        band = self.out["band"]
        for key in ("pZero", "pNaN", "pBelow"):
            with self.subTest(case=key):
                self.assertEqual(band[key], [0, 0])
        for key in ("pOne", "pAbove"):
            with self.subTest(case=key):
                self.assertEqual(band[key], [1, 1])

    def test_band_bounds_exact_binomial_examples(self):
        band = self.out["band"]
        self.assert_pair(band["exactLow"], (0.0, 0.1))
        self.assert_pair(band["exactHigh"], (0.9, 1.0))  # mirrored from the small tail
        self.assert_pair(band["exactHalf"], (0.0, 1.0))

    def test_band_bounds_switches_to_normal_at_25(self):
        margin = 1.96 * math.sqrt(0.25 / 50)
        self.assert_pair(self.out["band"]["boundary"], (0.5 - margin, 0.5 + margin))  # n * min(p, 1-p) == 25
        lo, hi = self.out["band"]["belowBoundary"]  # n = 49 -> 24.5 < 25 -> exact binomial
        self.assertGreater(abs(lo - (0.5 - 1.96 * math.sqrt(0.25 / 49))), 1e-6)
        self.assertGreater(abs(hi - (0.5 + 1.96 * math.sqrt(0.25 / 49))), 1e-6)

    def test_band_bounds_normal_regime(self):
        margin = 1.96 * math.sqrt(0.25 / 10000)
        self.assert_pair(self.out["band"]["normal"], (0.5 - margin, 0.5 + margin))
        self.assert_pair(self.out["band"]["stringP"], (0.5 - margin, 0.5 + margin))

    def test_band_margin(self):
        margin = self.out["margin"]
        self.assertAlmostEqual(margin["nZero"], 0.5, delta=1e-12)
        self.assertAlmostEqual(margin["pZero"], 0.0, delta=1e-12)
        self.assertAlmostEqual(margin["exact"], 0.09, delta=1e-12)  # max(0.01 - 0, 0.1 - 0.01)
        self.assertAlmostEqual(margin["normal"], 1.96 * math.sqrt(0.25 / 10000), delta=1e-12)

    def test_namespace_exports_match_named_exports(self):
        self.assertTrue(self.out["sameNamespace"])


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestBandParity(JsTestCase):
    def assert_parity(self, cases):
        body = (
            f"const cases = {json.dumps(cases)};\n"
            "console.log(JSON.stringify(cases.map(([p, n]) => stats.bandBounds(p, n))));\n"
        )
        js_bands = self.run_js(body)
        self.assertEqual(len(js_bands), len(cases))
        for (p, n), (js_lo, js_hi) in zip(cases, js_bands):
            py_lo, py_hi = engine.calculate_confidence_band(p, n)
            with self.subTest(p=p, n=n):
                self.assertLess(abs(py_lo - js_lo), 1e-12)
                self.assertLess(abs(py_hi - js_hi), 1e-12)

    def test_edge_cases(self):
        cases = [[p, 0] for p in (0, 0.01, 0.5, 0.99, 1)]
        cases += [[p, n] for p in (0, 1) for n in (1, 10, 100, 10000)]
        self.assert_parity(cases)

    def test_exact_binomial_regime(self):
        self.assert_parity([[p, n] for p in PS for n in (1, 10, 20, 49, 100)])

    def test_boundary_n_times_min_p_equals_25(self):
        self.assertEqual(50 * min(0.5, 1 - 0.5), 25)
        self.assert_parity([[0.5, 50]])

    def test_normal_regime(self):
        self.assert_parity([[p, n] for p in PS for n in (200, 1000, 10000)])


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestMonteCarloJs(JsTestCase):
    def test_seeded_modes_replay_and_bounded_visual_points(self):
        out = self.run_js(
            f"const mc = await import({json.dumps(self.montecarlo_url)});\n"
            + "const run = (mode, opts={}) => { const s=mc.createSimulation(mode,{seed:'repeat',...opts}); s.add(12000); return s.snapshot(); };\n"
            + "const modes={dartboard:run('dartboard'),integral:run('integral',{integrand:'sin'}),buffon:run('buffon'),walk:run('walk',{walkSteps:12})};\n"
            + "const again={dartboard:run('dartboard'),integral:run('integral',{integrand:'sin'}),buffon:run('buffon'),walk:run('walk',{walkSteps:12})};\n"
            + "console.log(JSON.stringify({modes:Object.fromEntries(Object.entries(modes).map(([k,v])=>[k,{n:v.n,hits:v.hits,estimate:v.estimate,points:v.points.length}])),replay:Object.fromEntries(Object.keys(modes).map(k=>[k,modes[k].estimate===again[k].estimate&&modes[k].hits===again[k].hits]))}));\n"
        )
        self.assertEqual(set(out["modes"]), {"dartboard", "integral", "buffon", "walk"})
        self.assertTrue(all(out["replay"].values()))
        for name, snapshot in out["modes"].items():
            with self.subTest(mode=name):
                self.assertEqual(snapshot["n"], 12000)
                self.assertLessEqual(snapshot["points"], 4000)
                self.assertTrue(math.isfinite(snapshot["estimate"]))

    def test_sample_mean_estimator_and_inverse_root_error_band(self):
        out = self.run_js(
            f"const mc = await import({json.dumps(self.montecarlo_url)});\n"
            + "const one=mc.createSimulation('dartboard',{seed:'fixed'}); one.add(100); const a=one.snapshot();\n"
            + "const two=mc.createSimulation('dartboard',{seed:'fixed'}); two.add(400); const b=two.snapshot();\n"
            + "const integ=mc.createSimulation('integral',{seed:'fixed',integrand:'x2'}); integ.add(1000);\n"
            + "console.log(JSON.stringify({a:a.band[1]-Math.PI,b:b.band[1]-Math.PI,mean:integ.snapshot().mean,integral:integ.snapshot().estimate}));\n"
        )
        self.assertAlmostEqual(out["a"] / out["b"], 2, places=12)
        self.assertAlmostEqual(out["mean"], out["integral"], places=15)


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestQuestionsBankJs(JsTestCase):
    def test_fraction_validation_uses_exact_bigint_comparison(self):
        out = self.run_js(
            """
const bank = await import(""" + json.dumps(self.questions_url) + """);
const q = {answerType: 'fraction', fraction: [1, 6]};
console.log(JSON.stringify({
  roundedMismatch: bank.validateAnswer(q, '9007199254740992/54043195528445953'),
  exactLargeEquivalent: bank.validateAnswer(q, '18014398509481984/108086391056891904')
}));
"""
        )
        self.assertEqual(out["roundedMismatch"], {"valid": True, "correct": False, "empty": False})
        self.assertEqual(out["exactLargeEquivalent"], {"valid": True, "correct": True, "empty": False})

    def test_topic_filtered_generation(self):
        out = self.run_js(
            """
const bank = await import(""" + json.dumps(self.questions_url) + """);
const out = {};
for (const level of Object.keys(bank.LEVELS)) {
  const topics = bank.getTopicsForLevel(level);
  if (!topics.length) throw Error(`No topics for ${level}`);
  for (const topic of topics) {
    const tracker = bank.createQuestionTracker();
    const questions = Array.from({length: 40}, () => bank.generateQuestion(level, tracker, [topic.id]));
    if (questions.some(q => !topic.templates.includes(q.templateId))) throw Error(`Wrong topic ${level}/${topic.id}`);
  }
  out[level] = topics.length;
}
console.log(JSON.stringify(out));
"""
        )
        self.assertEqual(set(out), {"ks3", "gcse-foundation", "gcse-higher", "a-level"})

    def test_question_format_and_explanation_regressions(self):
        out = self.run_js(
            """
const bank = await import(""" + json.dumps(self.questions_url) + """);
const find = (id) => { const t = bank.createQuestionTracker(); for (let i = 0; i < 100; i++) { const q = bank.generateQuestion(id.startsWith('alevel') ? 'a-level' : 'gcse-higher', t); if (q.templateId === id) return q; } throw Error(id); };
const proportion = find('alevel-proportion-band');
const streak = find('higher-streak-independence');
const law = (() => { const t = bank.createQuestionTracker(); let q; do { q = bank.generateQuestion('ks3', t); } while (q.templateId !== 'ks3-law-explanation'); return q; })();
const reliability = find('higher-reliability');
const regime = (() => { const t = bank.createQuestionTracker(); let q; do { q = bank.generateQuestion('a-level', t); } while (q.templateId !== 'alevel-binomial-regime'); return q; })();
console.log(JSON.stringify({ proportion, streak, bandWrongPercent: bank.validateAnswer(proportion, '50%'), streakGood: bank.validateAnswer(streak, streak.displayAnswer), streakParts: bank.validateAnswer(streak, streak.displayAnswer.replace(', ', ', ')), lawParaphrase: bank.validateAnswer(law, 'Short-run luck varies, but with more trials results get closer to the theoretical probability.'), reliabilityParaphrase: bank.validateAnswer(reliability, `The ${reliability.key.split(':')[1].split(',')[1]} trial estimate is more reliable because the larger sample has less variation.`), lawBad: bank.validateAnswer(law, '999999'), regimeYes: bank.validateAnswer(regime, regime.expectedValue[0].toUpperCase() + regime.expectedValue.slice(1) + ', because the threshold is met.'), decimalPercent: bank.validateAnswer({answerType:'decimal', expectedValue:0.5, decimals:2}, '50%'), fractionDecimal: bank.validateAnswer({answerType:'fraction', fraction:[1,2]}, '0.5'), wholeFraction: bank.validateAnswer({answerType:'whole-number', expectedValue:2}, '2.5')}));
"""
        )
        bounds = [float(value) for value in out["proportion"]["displayAnswer"].split(",")]
        self.assertTrue(all(0 <= value <= 1 for value in bounds))
        self.assertNotIn("%", out["proportion"]["displayAnswer"])
        self.assertFalse(out["bandWrongPercent"]["correct"])
        self.assertTrue(out["streakGood"]["correct"])
        self.assertTrue(out["lawParaphrase"]["correct"])
        self.assertTrue(out["reliabilityParaphrase"]["correct"])
        self.assertFalse(out["lawBad"]["correct"])
        self.assertTrue(out["regimeYes"]["correct"])
        for key in ("decimalPercent", "fractionDecimal", "wholeFraction"):
            self.assertEqual(out[key], {"valid": False, "correct": False, "empty": False})

    def test_generated_questions_and_validation(self):
        script = (
            PRELUDE
            + f"const bank = await import({json.dumps(self.questions_url)});\n"
            + "const out = {};\n"
            + "for (const level of Object.keys(bank.LEVELS)) {\n"
            + "  const tracker = bank.createQuestionTracker();\n"
            + "  const qs = Array.from({length: 40}, () => bank.generateQuestion(level, tracker));\n"
            + "  out[level] = qs.map(q => ({q, good: bank.validateAnswer(q, '  ' + q.displayAnswer + '  '), bad: bank.validateAnswer(q, '999999'), empty: bank.validateAnswer(q, '   '), garbage: bank.validateAnswer(q, 'not a number')}));\n"
            + "}\nconsole.log(JSON.stringify(out));\n"
        )
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", script],
            capture_output=True, text=True, encoding="utf-8", timeout=60,
        )
        if proc.returncode != 0:
            raise AssertionError(f"node exited with {proc.returncode}:\n{proc.stderr}")
        out = json.loads(proc.stdout)
        self.assertEqual(set(out), {"ks3", "gcse-foundation", "gcse-higher", "a-level"})
        for level, cases in out.items():
            with self.subTest(level=level):
                self.assertEqual(len(cases), 40)
                self.assertEqual(len({entry["q"]["key"] for entry in cases}), 40)
                for entry in cases:
                    q = entry["q"]
                    self.assertTrue(q["prompt"].rstrip().endswith((
                        "whole number.", "exact decimal.", "decimal places.",
                        "(without the % sign).", "like 3/10.", "one clear sentence.",
                    )))
                    self.assertTrue(q["workingSteps"])
                    self.assertTrue(any(q["displayAnswer"] in step for step in q["workingSteps"]))
                    self.assertTrue(entry["good"]["correct"], (q, entry["good"]))
                    self.assertFalse(entry["bad"]["correct"])
                    self.assertFalse(entry["empty"]["correct"])
                    self.assertTrue(entry["empty"]["empty"])
                    self.assertFalse(entry["garbage"]["correct"])


# ================= 20-language translation parity helpers =================

EXPECTED_LANGUAGES = (
    "en", "es", "fr", "tr", "el", "it", "de", "pt", "nl", "zh",
    "pl", "ru", "hi", "ur", "syl", "ar", "id", "si", "ga", "cy",
)
FILE_LOCALE_CODES = ("de", "pt", "nl", "zh", "pl", "ru", "hi", "ur", "syl", "ar", "id", "si", "ga", "cy")
INLINE_LOCALE_CODES = ("en", "es", "fr", "tr", "el", "it")
DYS_FIXED_KEYS = ("settings.dyscalculia", "settings.dyscalculia.tip")
DYS_KEYS = (
    "dys.freq.outOf100",
    "dys.freq.under1OutOf100",
    "dys.freq.oneInN",
    "dys.freq.under1InN",
    "dys.freq.countOutOf",
    "dys.badge.target",
    "dys.badge.estimate",
    "dys.explain.label",
    "dys.explain.se",
    "dys.explain.band95",
    "dys.explain.rms",
) + DYS_FIXED_KEYS
# 12 UI strings added with the v1.0.1 UX simplification (step bars, Advanced
# Options, Try It Now, Start Quiz). Every non-English locale must supply its own
# text, so both the table value and the t() output are checked against English.
NEW_UI_KEYS = (
    "ui.advancedOptions",
    "playground.step1",
    "playground.step2",
    "playground.step3",
    "mc.step1",
    "mc.step2",
    "mc.step3",
    "quiz.step1",
    "quiz.step2",
    "quiz.step3",
    "cta.tryItNow",
    "quiz.start",
)
LOCKED_NEW_UI_ENGLISH = {
    "ui.advancedOptions": "Advanced Options",
    "cta.tryItNow": "Try It Now",
    "quiz.start": "Start Quiz",
}
PLACEHOLDER_RE = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")

# Narrow, documented app-wide placeholder exceptions. Each entry records the exact
# en and translated token counts; the test fails if the mismatch changes or vanishes.
# No placeholder exceptions remain after LLN-6.4. Every non-English locale
# must match the English placeholder multiset. lln.maths.card3 uses math
# set-notation braces such as min{...}, which are not app placeholders, so
# that key is excluded from the check.
MATH_SET_NOTATION_KEYS = {"lln.maths.card3"}
PLACEHOLDER_EXCEPTIONS = {}


def locale_source(code):
    return f"static/js/locales/{code}.js" if code in FILE_LOCALE_CODES else "static/js/i18n.js"


def flatten_translation_keys(obj, prefix=""):
    """Return every key path (including container paths) for exact structure parity."""
    paths = []
    if isinstance(obj, dict):
        for key, value in obj.items():
            path = f"{prefix}.{key}" if prefix else str(key)
            paths.append(path)
            if isinstance(value, dict):
                paths.extend(flatten_translation_keys(value, path))
    return paths


def extract_placeholders(text):
    """Extract app placeholder tokens (identifier names inside single braces)."""
    return Counter(PLACEHOLDER_RE.findall(text or ""))


def _fmt_counts(counter):
    return dict(sorted(counter.items()))


class _JsToken:
    __slots__ = ("kind", "value", "line", "col", "pos")

    def __init__(self, kind, value, line, col, pos):
        self.kind = kind
        self.value = value
        self.line = line
        self.col = col
        self.pos = pos


_JS_REGEX_AFTER_PUNCT = set("(,=:[!&|?{};+-*~^%<>")
_JS_REGEX_AFTER_WORDS = {
    "return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw",
    "case", "do", "else", "yield", "await",
}
_JS_NUMBER_RE = re.compile(r"(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*)?\.?\d[\d_]*(?:[eE][+-]?\d+)?)")
_JS_MULTI_PUNCT = sorted((
    "...", "=>", "?.", "??", "===", "!==", "==", "!=", "<=", ">=", "&&", "||",
    "++", "--", "**", "+=", "-=", "*=", "/=", "%=", "&=", "|=", ",",
), key=len, reverse=True)
_JS_ESCAPES = {
    "n": "\n", "r": "\r", "t": "\t", "b": "\b", "f": "\f", "v": "\v", "0": "\0",
    "'": "'", '"': '"', "\\": "\\", "\n": "", "\r": "",
}


def _decode_js_string(raw):
    out = []
    i = 0
    n = len(raw)
    while i < n:
        ch = raw[i]
        if ch != "\\":
            out.append(ch)
            i += 1
            continue
        i += 1
        if i >= n:
            break
        c = raw[i]
        if c in _JS_ESCAPES:
            out.append(_JS_ESCAPES[c])
            i += 1
        elif c == "x" and i + 2 < n:
            out.append(chr(int(raw[i + 1:i + 3], 16)))
            i += 3
        elif c == "u" and i + 1 < n and raw[i + 1] == "{":
            end = raw.find("}", i + 2)
            if end < 0:
                out.append("u")
                i += 1
            else:
                out.append(chr(int(raw[i + 2:end], 16)))
                i = end + 1
        elif c == "u" and i + 4 < n:
            out.append(chr(int(raw[i + 1:i + 5], 16)))
            i += 5
        elif c == "\n":
            i += 1
        else:
            out.append(c)
            i += 1
    return "".join(out)


def _lex_js(src):
    """Dependency-free JS tokenizer: skips comments/regex literals and decodes strings."""
    tokens = []
    i = 0
    n = len(src)
    line = 1
    line_start = 0
    prev = None

    def add(kind, value, start_line, start_col, start_pos):
        nonlocal prev
        tok = _JsToken(kind, value, start_line, start_col, start_pos)
        tokens.append(tok)
        prev = tok

    while i < n:
        ch = src[i]
        if ch == "\n":
            line += 1
            line_start = i + 1
            i += 1
            continue
        if ch in " \t\r\f\v\u00a0\ufeff":
            i += 1
            continue
        col = i - line_start + 1
        if src.startswith("//", i):
            end = src.find("\n", i)
            i = n if end < 0 else end
            continue
        if src.startswith("/*", i):
            end = src.find("*/", i + 2)
            if end < 0:
                end = n
            chunk = src[i:end + 2]
            line += chunk.count("\n")
            last_nl = chunk.rfind("\n")
            if last_nl >= 0:
                line_start = i + last_nl + 1
            i = end + 2
            continue
        if ch in ('"', "'"):
            quote = ch
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == quote:
                    break
                if src[j] == "\n":
                    line += 1
                    line_start = j + 1
                j += 1
            add("string", _decode_js_string(src[i + 1:j]), line, col, i)
            i = j + 1
            continue
        if ch == "`":
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "`":
                    break
                if src[j] == "\n":
                    line += 1
                    line_start = j + 1
                j += 1
            add("template", src[i + 1:j], line, col, i)
            i = j + 1
            continue
        if ch.isdigit() or (ch == "." and i + 1 < n and src[i + 1].isdigit()):
            match = _JS_NUMBER_RE.match(src, i)
            raw = match.group(0) if match else ch
            add("number", raw, line, col, i)
            i += len(raw)
            continue
        if ch.isalpha() or ch in "_$" or ord(ch) > 127:
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "_$" or ord(src[j]) > 127):
                j += 1
            add("ident", src[i:j], line, col, i)
            i = j
            continue
        if ch == "/":
            can_regex = (
                prev is None
                or (prev.kind == "punct" and prev.value in _JS_REGEX_AFTER_PUNCT)
                or (prev.kind == "ident" and prev.value in _JS_REGEX_AFTER_WORDS)
            )
            if can_regex:
                j = i + 1
                in_class = False
                while j < n:
                    c2 = src[j]
                    if c2 == "\\":
                        j += 2
                        continue
                    if c2 == "[":
                        in_class = True
                    elif c2 == "]":
                        in_class = False
                    elif c2 == "/" and not in_class:
                        break
                    elif c2 == "\n":
                        break
                    j += 1
                if j < n and src[j] == "/":
                    j += 1
                    while j < n and src[j].isalpha():
                        j += 1
                    add("regex", src[i:j], line, col, i)
                    i = j
                    continue
        matched_punct = None
        for punct in _JS_MULTI_PUNCT:
            if src.startswith(punct, i):
                matched_punct = punct
                break
        if matched_punct:
            add("punct", matched_punct, line, col, i)
            i += len(matched_punct)
            continue
        add("punct", ch, line, col, i)
        i += 1
    return tokens


def _skip_object_value(tokens, j):
    depth = 0
    n = len(tokens)
    while j < n:
        tok = tokens[j]
        if tok.kind == "punct":
            value = tok.value
            if value in ("{", "[", "("):
                depth += 1
            elif value in ("}", "]", ")"):
                if depth == 0:
                    return j
                depth -= 1
            elif value == "," and depth == 0:
                return j
        j += 1
    return j


def _parse_object_literal(tokens, open_idx, issues, context):
    """Parse an object literal's immediate keys. Returns (close_idx, entries).
    Each entry is (key, line, col, kind, value_idx). Unsupported syntax is recorded."""
    if open_idx >= len(tokens) or tokens[open_idx].value != "{":
        raise ValueError(f"{context}: expected '{{' at object start")
    entries = []
    j = open_idx + 1
    n = len(tokens)
    while j < n:
        tok = tokens[j]
        if tok.kind == "punct" and tok.value == "}":
            return j, entries
        if tok.kind == "punct" and tok.value == ",":
            j += 1
            continue
        if tok.kind == "punct" and tok.value == "...":
            issues.append(f"{context}: spread syntax at line {tok.line}; reliable duplicate-key detection is not guaranteed")
            j = _skip_object_value(tokens, j + 1)
            if j < n and tokens[j].kind == "punct" and tokens[j].value == ",":
                j += 1
            continue
        if tok.kind == "punct" and tok.value == "[":
            issues.append(f"{context}: computed key at line {tok.line}; reliable duplicate-key detection is not guaranteed")
            depth = 0
            k = j
            while k < n:
                tv = tokens[k]
                if tv.kind == "punct" and tv.value == "[":
                    depth += 1
                elif tv.kind == "punct" and tv.value == "]":
                    depth -= 1
                    if depth == 0:
                        k += 1
                        break
                k += 1
            j = k
            if j < n and tokens[j].kind == "punct" and tokens[j].value == ":":
                j = _skip_object_value(tokens, j + 1)
            if j < n and tokens[j].kind == "punct" and tokens[j].value == ",":
                j += 1
            continue
        if tok.kind in ("string", "ident", "number"):
            nxt = tokens[j + 1] if j + 1 < n else None
            if nxt and nxt.kind == "punct" and nxt.value in (":", "(", ",", "}"):
                if nxt.value == ":":
                    entries.append((tok.value, tok.line, tok.col, "key", j + 2))
                    j = _skip_object_value(tokens, j + 2)
                elif nxt.value == "(":
                    issues.append(f"{context}: method syntax for key {tok.value!r} at line {tok.line}; reliable duplicate-key detection is not guaranteed")
                    entries.append((tok.value, tok.line, tok.col, "method", j + 1))
                    j = _skip_object_value(tokens, j + 1)
                else:
                    entries.append((tok.value, tok.line, tok.col, "shorthand", j + 1))
                    j += 1
                if j < n and tokens[j].kind == "punct" and tokens[j].value == ",":
                    j += 1
                elif j < n and tokens[j].kind == "punct" and tokens[j].value == "}":
                    return j, entries
                continue
        issues.append(
            f"{context}: unsupported object syntax token {tok.value!r} at line {tok.line}; "
            "reliable duplicate-key detection is not guaranteed"
        )
        j += 1
    raise ValueError(f"{context}: unterminated object literal")


def scan_locale_source(src, filename):
    tokens = _lex_js(src)
    issues = []
    duplicates = []
    obj_idx = None
    for idx in range(len(tokens) - 2):
        if tokens[idx].kind == "ident" and tokens[idx].value == "locale" and tokens[idx + 1].value == "=" and tokens[idx + 2].value == "{":
            obj_idx = idx + 2
            break
        if tokens[idx].kind == "ident" and tokens[idx].value == "default" and tokens[idx + 1].value == "{":
            obj_idx = idx + 1
            break
    if obj_idx is None:
        issues.append(f"{filename}: no top-level exported object literal found; reliable duplicate-key detection is not guaranteed")
        return {"keys": [], "duplicates": duplicates, "issues": issues}
    close_idx, entries = _parse_object_literal(tokens, obj_idx, issues, filename)
    seen = {}
    for key, line, col, kind, _ in entries:
        if key in seen:
            duplicates.append({
                "file": filename, "lang": Path(filename).stem, "key": key,
                "firstLine": seen[key], "duplicateLine": line, "block": "object literal",
                "kind": "duplicate-key",
            })
        else:
            seen[key] = line
    return {"keys": [entry[0] for entry in entries], "duplicates": duplicates, "issues": issues}


def scan_i18n_source(src, filename="static/js/i18n.js"):
    tokens = _lex_js(src)
    issues = []
    duplicates = []
    blocks = []
    base_idx = None
    for idx in range(len(tokens) - 2):
        if tokens[idx].kind == "ident" and tokens[idx].value == "TRANSLATIONS" and tokens[idx + 1].value == "=" and tokens[idx + 2].value == "{":
            base_idx = idx + 2
            break
    if base_idx is None:
        issues.append(f"{filename}: TRANSLATIONS object literal not found; reliable duplicate-key detection is not guaranteed")
        return {"duplicates": duplicates, "issues": issues, "lang_keys": {}}
    _, outer_entries = _parse_object_literal(tokens, base_idx, issues, f"{filename}: TRANSLATIONS")
    outer_seen = {}
    for lang, line, col, kind, value_idx in outer_entries:
        if kind != "key" or value_idx >= len(tokens) or tokens[value_idx].value != "{":
            issues.append(f"{filename}: unsupported TRANSLATIONS entry {lang!r} at line {line}")
            continue
        if lang in outer_seen:
            duplicates.append({
                "file": filename, "lang": lang, "key": lang, "firstLine": outer_seen[lang],
                "duplicateLine": line, "block": "TRANSLATIONS language table", "kind": "duplicate-language",
            })
        else:
            outer_seen[lang] = line
        _, inner_entries = _parse_object_literal(tokens, value_idx, issues, f"{filename}: TRANSLATIONS.{lang}")
        blocks.append((value_idx, lang, f"TRANSLATIONS.{lang} base literal (line {line})", inner_entries))
    for idx in range(len(tokens) - 5):
        if not (
            tokens[idx].kind == "ident" and tokens[idx].value == "Object"
            and tokens[idx + 1].value == "." and tokens[idx + 2].kind == "ident" and tokens[idx + 2].value == "assign"
            and tokens[idx + 3].value == "(" and tokens[idx + 4].kind == "ident" and tokens[idx + 4].value == "TRANSLATIONS"
        ):
            continue
        j = idx + 5
        if j + 3 < len(tokens) and tokens[j].value == "." and tokens[j + 1].kind == "ident" and tokens[j + 2].value == "," and tokens[j + 3].value == "{":
            lang = tokens[j + 1].value
            _, entries = _parse_object_literal(tokens, j + 3, issues, f"{filename}: Object.assign(TRANSLATIONS.{lang})")
            blocks.append((j + 3, lang, f"Object.assign(TRANSLATIONS.{lang}) (line {tokens[j + 3].line})", entries))
        elif j + 1 < len(tokens) and tokens[j].value == "," and tokens[j + 1].value == "{":
            outer_idx = j + 1
            _, entries = _parse_object_literal(tokens, outer_idx, issues, f"{filename}: Object.assign(TRANSLATIONS, ...)")
            for key, line, col, kind, value_idx in entries:
                if kind == "key" and value_idx < len(tokens) and tokens[value_idx].value == "{":
                    _, inner_entries = _parse_object_literal(tokens, value_idx, issues, f"{filename}: Object.assign(TRANSLATIONS, {{{key}}})")
                    blocks.append((value_idx, key, f"Object.assign(TRANSLATIONS, {{{key}}}) (line {line})", inner_entries))
    global_seen = {}
    lang_keys = {}
    for start_idx, lang, block_name, entries in sorted(blocks, key=lambda block: block[0]):
        local_seen = {}
        lang_keys.setdefault(lang, set())
        for key, line, col, kind, _ in entries:
            lang_keys[lang].add(key)
            if key in local_seen:
                duplicates.append({
                    "file": filename, "lang": lang, "key": key,
                    "firstLine": local_seen[key], "duplicateLine": line, "block": block_name,
                    "kind": "duplicate-key-in-object",
                })
            else:
                local_seen[key] = line
            prev = global_seen.get((lang, key))
            if prev is None:
                global_seen[(lang, key)] = (line, block_name)
            elif prev[1] != block_name:
                duplicates.append({
                    "file": filename, "lang": lang, "key": key,
                    "firstLine": prev[0], "duplicateLine": line,
                    "block": f"{prev[1]} overwritten by {block_name}",
                    "kind": "duplicate-key-cross-block",
                })
    return {
        "duplicates": duplicates,
        "issues": issues,
        "lang_keys": {lang: sorted(keys) for lang, keys in lang_keys.items()},
    }


def scan_translation_sources(root=None):
    root = Path(root or ROOT)
    result = {"locale_files": {}, "i18n": None}
    for code in FILE_LOCALE_CODES:
        path = root / "static" / "js" / "locales" / f"{code}.js"
        src = path.read_text(encoding="utf-8")
        result["locale_files"][code] = scan_locale_source(src, f"static/js/locales/{code}.js")
    i18n_path = root / "static" / "js" / "i18n.js"
    result["i18n"] = scan_i18n_source(i18n_path.read_text(encoding="utf-8"))
    return result


I18N_HTML_ATTRS = ("data-i18n", "data-i18n-html", "data-i18n-placeholder", "data-i18n-title", "data-i18n-aria")


class _I18nHtmlParser(HTMLParser):
    def __init__(self, filename):
        super().__init__(convert_charrefs=True)
        self.filename = filename
        self.refs = []

    def _collect(self, attrs):
        line, col = self.getpos()
        for name, value in attrs:
            if name in I18N_HTML_ATTRS and value and value.strip():
                self.refs.append((self.filename, line, col, name, value.strip()))

    def handle_starttag(self, tag, attrs):
        self._collect(attrs)

    def handle_startendtag(self, tag, attrs):
        self._collect(attrs)


def _call_snippet(src, tokens, call_idx):
    open_idx = call_idx + 1
    depth = 0
    k = open_idx
    while k < len(tokens):
        tok = tokens[k]
        if tok.kind == "punct":
            if tok.value in ("(", "[", "{"):
                depth += 1
            elif tok.value in (")", "]", "}"):
                depth -= 1
                if depth == 0:
                    start = tokens[call_idx].pos
                    end = tok.pos + 1
                    return re.sub(r"\s+", " ", src[start:end])[:140]
        k += 1
    start = tokens[call_idx].pos
    return re.sub(r"\s+", " ", src[start:start + 140])


def extract_js_translation_refs(src, filename):
    tokens = _lex_js(src)
    static_refs = []
    dynamic_refs = []
    for idx, tok in enumerate(tokens):
        if tok.kind != "ident" or tok.value not in ("t", "tn"):
            continue
        if idx + 1 >= len(tokens) or not (tokens[idx + 1].kind == "punct" and tokens[idx + 1].value == "("):
            continue
        prev = tokens[idx - 1] if idx > 0 else None
        if prev is not None:
            if prev.kind == "punct" and prev.value == ".":
                continue
            if prev.kind == "ident" and prev.value in ("function", "class", "new"):
                continue
        if idx + 2 >= len(tokens):
            continue
        arg = tokens[idx + 2]
        nxt = tokens[idx + 3] if idx + 3 < len(tokens) else None
        followed_by_close = nxt is not None and nxt.kind == "punct" and nxt.value in (")", ",")
        if arg.kind == "string" and followed_by_close:
            static_refs.append((filename, tok.line, tok.col, f"{tok.value}()", arg.value))
            continue
        if arg.kind == "template" and "${" not in arg.value and followed_by_close:
            static_refs.append((filename, tok.line, tok.col, f"{tok.value}()", arg.value))
            continue
        if arg.kind == "string" and not followed_by_close:
            reason = "string concatenation or computed argument; static extraction cannot resolve the full key"
        elif arg.kind == "template" and "${" in arg.value:
            reason = "template interpolation; static extraction cannot resolve the key"
        else:
            reason = "non-literal key argument (variable or expression); static extraction cannot verify the key"
        dynamic_refs.append({
            "file": filename, "line": tok.line, "col": tok.col, "call": tok.value,
            "expr": _call_snippet(src, tokens, idx), "reason": reason,
        })
    return static_refs, dynamic_refs


def collect_translation_references(root=None):
    root = Path(root or ROOT)
    static_refs = []
    dynamic_refs = []
    for html_path in sorted(root.glob("*.html")):
        parser = _I18nHtmlParser(html_path.name)
        parser.feed(html_path.read_text(encoding="utf-8"))
        parser.close()
        static_refs.extend(parser.refs)
    for js_path in sorted((root / "static" / "js").glob("*.js")):
        src = js_path.read_text(encoding="utf-8")
        static, dynamic = extract_js_translation_refs(src, f"static/js/{js_path.name}")
        static_refs.extend(static)
        dynamic_refs.extend(dynamic)
    return static_refs, dynamic_refs


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestTranslationParity(JsTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.static_refs, cls.dynamic_refs = collect_translation_references()
        cls.scan = scan_translation_sources()
        static_keys = sorted({ref[4] for ref in cls.static_refs})
        locale_imports = []
        for code in FILE_LOCALE_CODES:
            url = (Path(cls.tmp) / "locales" / f"{code}.js").as_uri()
            locale_imports.append(
                f"out.fileLocales[{json.dumps(code)}] = (await import({json.dumps(url)})).default;"
            )
        body = (
            f"const i18n = await import({json.dumps(cls.i18n_url)});\n"
            "const out = {languages: i18n.LANGUAGES.map(x => x.code), languageEntries: i18n.LANGUAGES, registry: Object.keys(i18n.TRANSLATIONS), tables: {}, fileLocales: {}, fileKeys: {}, fileWiring: {}, resolvedEn: {}};\n"
            "for (const code of out.languages) out.tables[code] = i18n.TRANSLATIONS[code] || null;\n"
            + "\n".join(locale_imports) + "\n"
            + "for (const code of Object.keys(out.fileLocales)) { "
            "out.fileKeys[code] = Object.keys(out.fileLocales[code] || {}); "
            "out.fileWiring[code] = JSON.stringify(out.fileLocales[code]) === JSON.stringify(out.tables[code]); }\n"
            + f"for (const key of {json.dumps(static_keys)}) out.resolvedEn[key] = i18n.t(key);\n"
            "console.log(JSON.stringify(out));\n"
        )
        cls.data = cls.run_js(body)
        cls.languages = cls.data["languages"]
        cls.language_entries = cls.data["languageEntries"]
        cls.registry = cls.data["registry"]
        cls.tables = cls.data["tables"]
        cls.file_keys = cls.data["fileKeys"]
        cls.file_wiring = cls.data["fileWiring"]
        cls.resolved_en = cls.data["resolvedEn"]
        cls.en = cls.tables.get("en") or {}

    def _fail_if(self, messages, header):
        if messages:
            self.fail(header + "\n" + "\n".join(messages))

    def test_languages_and_translation_registry_cover_exactly_20_languages(self):
        self.assertEqual(tuple(self.languages), EXPECTED_LANGUAGES, "LANGUAGES codes/order")
        self.assertEqual(set(self.registry), set(EXPECTED_LANGUAGES), "TRANSLATIONS language registry")
        for code in EXPECTED_LANGUAGES:
            with self.subTest(language=code):
                self.assertIsInstance(self.tables.get(code), dict, f"{code}: translation table missing")

    def test_sylheti_language_selector_entry_and_label(self):
        entries = {entry.get("code"): entry for entry in self.language_entries}
        self.assertIn("syl", entries, "LANGUAGES must include the syl entry")
        syl = entries["syl"]
        self.assertEqual(syl.get("english"), "Sylheti")
        self.assertEqual(syl.get("native"), "Sylheti (সিলেটি)")
        self.assertTrue(str(syl.get("flag") or "").strip(), "LANGUAGES syl entry needs a flag")
        # settings.js renders each selector option as `flag + ' ' + native`.
        selector_label = f"{syl['flag']} {syl['native']}"
        self.assertIn("Sylheti (সিলেটি)", selector_label)
        for entry in self.language_entries:
            with self.subTest(language=entry.get("code")):
                for field in ("code", "flag", "native", "english"):
                    self.assertIsInstance(entry.get(field), str)
                    self.assertTrue(entry[field].strip(), f"LANGUAGES entry has empty {field}: {entry}")

    def test_sylheti_locale_preserves_html_tags_math_symbols_and_is_translated(self):
        table = self.tables.get("syl") or {}
        self.assertTrue(table, "syl translation table is missing")
        tag_re = re.compile(r"</?([a-zA-Z][a-zA-Z0-9]*)(?:\s[^>]*)?>")
        math_re = re.compile(r"[±×÷√≈≠≤≥∞∑∫πσθμ→←∩∪∈∉⊂⊆∅′″−²³½⅓¼]")
        messages = []
        identical = 0
        for key, en_value in self.en.items():
            if key not in table:
                continue
            value = table[key]
            if not isinstance(value, str) or not value.strip():
                messages.append(f"syl key '{key}' is not a non-empty string")
                continue
            en_tags = Counter(tag_re.findall(str(en_value)))
            syl_tags = Counter(tag_re.findall(value))
            if en_tags != syl_tags:
                messages.append(f"syl key '{key}' HTML tag mismatch: en={dict(en_tags)} syl={dict(syl_tags)}")
            en_math = Counter(math_re.findall(str(en_value)))
            syl_math = Counter(math_re.findall(value))
            if en_math != syl_math:
                messages.append(f"syl key '{key}' math symbol mismatch: en={dict(en_math)} syl={dict(syl_math)}")
            if value == en_value:
                identical += 1
        self._fail_if(messages, "Sylheti locale HTML/math parity failures")
        self.assertLess(identical, len(self.en) // 4, "syl locale looks like an untranslated copy of English")

    def test_file_locales_are_wired_into_evaluated_tables(self):
        messages = []
        for code in FILE_LOCALE_CODES:
            filename = locale_source(code)
            if not self.file_wiring.get(code):
                messages.append(f"language '{code}' ({filename}): locale module does not equal TRANSLATIONS.{code}")
        self._fail_if(messages, "Locale file wiring failures")

    def test_all_19_non_english_locales_have_exact_key_parity_with_english(self):
        en_keys = set(flatten_translation_keys(self.en))
        messages = []
        for code in EXPECTED_LANGUAGES:
            if code == "en":
                continue
            table = self.tables.get(code) or {}
            keys = set(flatten_translation_keys(table))
            filename = locale_source(code)
            for key in sorted(en_keys - keys):
                messages.append(f"language '{code}' ({filename}): missing key '{key}'")
            for key in sorted(keys - en_keys):
                messages.append(f"language '{code}' ({filename}): extra key '{key}'")
        self._fail_if(messages, "Translation key-set parity failures")

    def test_raw_locale_files_have_no_duplicates_and_parsed_keys_match_runtime(self):
        messages = []
        for code, info in self.scan["locale_files"].items():
            filename = f"static/js/locales/{code}.js"
            for issue in info["issues"]:
                messages.append(f"language '{code}' ({filename}): {issue}")
            for dup in info["duplicates"]:
                messages.append(
                    f"language '{code}' ({filename}): duplicate key '{dup['key']}' at line {dup['duplicateLine']} "
                    f"(first defined at line {dup['firstLine']})"
                )
            raw_keys = set(info["keys"])
            runtime_keys = set(self.file_keys.get(code, []))
            for key in sorted(raw_keys - runtime_keys):
                messages.append(f"language '{code}' ({filename}): raw parser found '{key}' but Node did not evaluate it")
            for key in sorted(runtime_keys - raw_keys):
                messages.append(f"language '{code}' ({filename}): Node evaluated '{key}' but raw parser did not find it")
        self._fail_if(messages, "Raw locale duplicate/parse failures")

    def test_i18n_source_has_no_duplicate_or_overwritten_keys(self):
        info = self.scan["i18n"]
        messages = []
        filename = "static/js/i18n.js"
        for issue in info["issues"]:
            messages.append(f"{filename}: {issue}")
        for dup in info["duplicates"]:
            messages.append(
                f"language '{dup['lang']}' ({filename}): duplicate key '{dup['key']}' at line {dup['duplicateLine']} "
                f"(first at line {dup['firstLine']}, {dup['block']})"
            )
        for code in INLINE_LOCALE_CODES:
            raw_keys = set(info["lang_keys"].get(code, []))
            runtime_keys = set((self.tables.get(code) or {}).keys())
            for key in sorted(raw_keys - runtime_keys):
                messages.append(f"language '{code}' ({filename}): raw parser found '{key}' but Node did not evaluate it")
            for key in sorted(runtime_keys - raw_keys):
                messages.append(f"language '{code}' ({filename}): Node evaluated '{key}' but raw parser did not find it")
        self._fail_if(messages, "i18n.js duplicate/parse failures")

    def test_duplicate_detector_catches_injected_duplicates(self):
        locale_src = (
            "const locale = {\n"
            "  // 'commented.key': 'ignored',\n"
            "  \"a.ok\": \"value with \\\"a.ok\\\": 1\",\n"
            "  \"a.dup\": \"first\",\n"
            "  \"a.dup\": \"second\",\n"
            "};\n"
            "export default locale;\n"
        )
        locale_result = scan_locale_source(locale_src, "sample-locale.js")
        self.assertEqual([dup["key"] for dup in locale_result["duplicates"]], ["a.dup"])
        i18n_src = (
            "export const TRANSLATIONS = {\n"
            "  'en': {\n"
            "    'x.one': '1',\n"
            "    'x.one': '2',\n"
            "  },\n"
            "};\n"
            "Object.assign(TRANSLATIONS.en, { 'x.one': '3', 'x.two': '4' });\n"
        )
        i18n_result = scan_i18n_source(i18n_src, "sample-i18n.js")
        kinds = sorted(dup["kind"] for dup in i18n_result["duplicates"])
        self.assertEqual(kinds, ["duplicate-key-cross-block", "duplicate-key-in-object"])
        self.assertEqual({dup["key"] for dup in i18n_result["duplicates"]}, {"x.one"})

    def test_dyscalculia_authoritative_13_keys_exist_and_are_localised(self):
        en_dys_keys = sorted(key for key in self.en if key.startswith("dys."))
        self.assertEqual(en_dys_keys, sorted(DYS_KEYS[:11]), "authoritative dys.* key set")
        self.assertEqual(len(DYS_KEYS), 13, "dyscalculia key list must contain 13 keys")
        messages = []
        for code in EXPECTED_LANGUAGES:
            table = self.tables.get(code) or {}
            filename = locale_source(code)
            for key in DYS_KEYS:
                if key not in table:
                    messages.append(f"language '{code}' ({filename}): missing dyscalculia key '{key}'")
                    continue
                value = table[key]
                if not isinstance(value, str) or not value.strip():
                    messages.append(f"language '{code}' ({filename}): dyscalculia key '{key}' is not a non-whitespace string")
                    continue
                if code != "en" and value.strip() == str(self.en.get(key, "")).strip():
                    messages.append(f"language '{code}' ({filename}): dyscalculia key '{key}' reproduces English text")
        self._fail_if(messages, "Dyscalculia completeness/localisation failures")

    def test_dyscalculia_placeholders_match_english_in_all_20_languages(self):
        messages = []
        for code in EXPECTED_LANGUAGES:
            table = self.tables.get(code) or {}
            filename = locale_source(code)
            for key in DYS_KEYS:
                en_tokens = extract_placeholders(self.en.get(key))
                tr_tokens = extract_placeholders(table.get(key))
                if en_tokens != tr_tokens:
                    messages.append(
                        f"language '{code}' ({filename}): dyscalculia key '{key}' placeholder mismatch: "
                        f"en={_fmt_counts(en_tokens)} translated={_fmt_counts(tr_tokens)}"
                    )
        self._fail_if(messages, "Dyscalculia placeholder parity failures")

    def test_all_locale_placeholders_match_english_excluding_math_set_notation(self):
        messages = []
        seen_exceptions = set()
        for code in EXPECTED_LANGUAGES:
            if code == "en":
                continue
            table = self.tables.get(code) or {}
            filename = locale_source(code)
            for key in self.en:
                if key not in table or key in MATH_SET_NOTATION_KEYS:
                    continue
                en_tokens = extract_placeholders(self.en.get(key))
                tr_tokens = extract_placeholders(table.get(key))
                if en_tokens == tr_tokens:
                    continue
                exception = PLACEHOLDER_EXCEPTIONS.get((code, key))
                if exception is not None:
                    seen_exceptions.add((code, key))
                    expected_en = Counter(exception["en"])
                    expected_tr = Counter(exception["translated"])
                    if en_tokens != expected_en or tr_tokens != expected_tr:
                        messages.append(
                            f"language '{code}' ({filename}): documented exception key '{key}' no longer matches "
                            f"its recorded counts (expected en={_fmt_counts(expected_en)} "
                            f"translated={_fmt_counts(expected_tr)}, got en={_fmt_counts(en_tokens)} "
                            f"translated={_fmt_counts(tr_tokens)})"
                        )
                    continue
                messages.append(
                    f"language '{code}' ({filename}): key '{key}' placeholder mismatch: "
                    f"en={_fmt_counts(en_tokens)} translated={_fmt_counts(tr_tokens)}"
                )
        for code, key in PLACEHOLDER_EXCEPTIONS:
            if (code, key) not in seen_exceptions:
                messages.append(
                    f"language '{code}' ({locale_source(code)}): documented placeholder exception for key '{key}' "
                    "is no longer needed (key now matches English); remove the exception"
                )
        self._fail_if(messages, "Placeholder parity failures")

    def test_placeholder_extractor_matches_app_syntax_and_ignores_unrelated_braces(self):
        tokens = extract_placeholders("{count} {count} {probability}")
        self.assertEqual(tokens, Counter({"count": 2, "probability": 1}))
        self.assertNotEqual(tokens, Counter({"count": 1, "probability": 1}))
        self.assertNotEqual(extract_placeholders("{count} {count}"), extract_placeholders("{count}"))
        self.assertEqual(extract_placeholders("min{<var>k</var> : var} .cls{color:red} {\"x\": 1}"), Counter())

    def test_static_translation_references_resolve_in_english(self):
        self.assertGreater(len(self.static_refs), 0, "expected static translation references")
        messages = []
        for filename, line, col, kind, key in self.static_refs:
            if key not in self.en:
                messages.append(f"{filename}:{line}:{col} ({kind}): key '{key}' missing from en")
                continue
            value = self.en[key]
            if not isinstance(value, str) or not value.strip():
                messages.append(f"{filename}:{line}:{col} ({kind}): key '{key}' is not a non-empty string in en")
                continue
            resolved = self.resolved_en.get(key)
            if not isinstance(resolved, str) or not resolved.strip():
                messages.append(f"{filename}:{line}:{col} ({kind}): t('{key}') resolved to empty or non-string")
        self._fail_if(messages, "Static translation reference failures")

    def test_static_reference_extraction_skips_comments_and_strings(self):
        src = (
            "// t('commented.line')\n"
            "function t(key) { return key; }\n"
            "const s = \"t('string.literal')\";\n"
            "/* t('commented.block') */\n"
            "t('static.single');\n"
            "tn(\"static.tn\");\n"
            "t('concat.' + suffix);\n"
            "t(`static.template`);\n"
            "t(`dynamic.${suffix}`);\n"
        )
        static_refs, dynamic_refs = extract_js_translation_refs(src, "sample.js")
        self.assertEqual([ref[4] for ref in static_refs], ["static.single", "static.tn", "static.template"])
        self.assertEqual([ref["expr"] for ref in dynamic_refs], ["t('concat.' + suffix)", "t(`dynamic.${suffix}`)"])
        self.assertTrue(all(ref["line"] > 0 and ref["col"] > 0 and ref["reason"] for ref in dynamic_refs))

    def test_dynamic_translation_references_are_reported(self):
        print(f"\nDynamic translation references ({len(self.dynamic_refs)}; cannot be statically verified):")
        for ref in self.dynamic_refs:
            self.assertTrue(ref["file"] and ref["line"] > 0 and ref["expr"] and ref["reason"])
            print(f"  {ref['file']}:{ref['line']}:{ref['col']} {ref['expr']} -- {ref['reason']}")


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestNewUiStringsLocaleFallback(JsTestCase):
    """v1.0.1 UI strings (step bars, Advanced Options, Try It Now, Start Quiz)
    must never resolve to the English text in a non-English locale."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        script = (
            f"const i18n = await import({json.dumps(cls.i18n_url)});"
            f"const keys = {json.dumps(list(NEW_UI_KEYS))};"
            "const out = {languages: i18n.LANGUAGES.map(x => x.code), tables: {}, resolved: {}};"
            "for (const code of out.languages) {"
            "out.tables[code] = {};"
            "out.resolved[code] = {};"
            "i18n.setLang(code, false);"
            "const table = i18n.TRANSLATIONS[code] || {};"
            "for (const key of keys) {"
            "out.tables[code][key] = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;"
            "out.resolved[code][key] = i18n.t(key);"
            "}"
            "}"
            "i18n.setLang('en', false);"
            "console.log(JSON.stringify(out));"
        )
        cls.out = cls.run_js(script)

    def test_english_values_are_present_and_locked_labels_are_unchanged(self):
        en = self.out["tables"].get("en") or {}
        messages = []
        for key in NEW_UI_KEYS:
            value = en.get(key)
            if not isinstance(value, str) or not value.strip():
                messages.append(f"language 'en' (static/js/i18n.js): missing or empty key '{key}'")
        for key, expected in LOCKED_NEW_UI_ENGLISH.items():
            if en.get(key) != expected:
                messages.append(
                    f"language 'en' (static/js/i18n.js): locked key '{key}' must be "
                    f"{expected!r}, got {en.get(key)!r}"
                )
        if messages:
            self.fail("English new UI string failures" + chr(10) + chr(10).join(messages))

    def test_no_non_english_locale_resolves_new_ui_keys_to_english_text(self):
        self.assertEqual(sorted(self.out["languages"]), sorted(EXPECTED_LANGUAGES))
        en = self.out["tables"].get("en") or {}
        messages = []
        for code in EXPECTED_LANGUAGES:
            if code == "en":
                continue
            table = self.out["tables"].get(code) or {}
            resolved = self.out["resolved"].get(code) or {}
            filename = locale_source(code)
            for key in NEW_UI_KEYS:
                en_value = en.get(key)
                if not isinstance(en_value, str) or not en_value.strip():
                    continue
                value = table.get(key)
                if not isinstance(value, str) or not value.strip():
                    messages.append(
                        f"language '{code}' ({filename}): missing or empty key '{key}' (got {value!r})"
                    )
                elif value.strip().casefold() == en_value.strip().casefold():
                    messages.append(
                        f"language '{code}' ({filename}): key '{key}' uses English text {en_value!r}"
                    )
                elif value.strip() == key:
                    messages.append(
                        f"language '{code}' ({filename}): key '{key}' fell back to the raw key"
                    )
                runtime = resolved.get(key)
                if not isinstance(runtime, str) or not runtime.strip():
                    messages.append(
                        f"language '{code}' ({filename}): t('{key}') resolved to {runtime!r}"
                    )
                elif runtime.strip().casefold() == en_value.strip().casefold():
                    messages.append(
                        f"language '{code}' ({filename}): t('{key}') resolves to English text {en_value!r}"
                    )
                elif isinstance(value, str) and runtime != value:
                    messages.append(
                        f"language '{code}' ({filename}): t('{key}') returned {runtime!r} "
                        f"instead of locale text {value!r}"
                    )
        if messages:
            self.fail("New UI string English-fallback failures" + chr(10) + chr(10).join(messages))


class TestSeededSpinContract(unittest.TestCase):
    """Seeded (client-precomputed) spins send the ordered outcomes to /api/spin, so the server records full history."""

    def test_plan_spin_sends_ordered_outcomes(self):
        src = (JS_DIR / "state.js").read_text(encoding="utf-8")
        m = re.search(r"async function planSpin\(.*?\n}\n", src, re.S)
        self.assertIsNotNone(m, "planSpin not found")
        body = m.group(0)
        self.assertIn("{ n, outcomes: precomputed.outcomes }", body)
        self.assertNotIn("added_counts: precomputed.added_counts", body)
        self.assertNotIn("winner_index: precomputed.winner_index", body)

    def test_start_spin_precomputes_outcomes_only(self):
        src = (JS_DIR / "spin.js").read_text(encoding="utf-8")
        m = re.search(r"export function startSpin\(batch, btn\)\{.*?\n}\n", src, re.S)
        self.assertIsNotNone(m, "startSpin not found")
        body = m.group(0)
        self.assertIn("startSpinServer(batch, btn, { outcomes, nextRngA })", body)
        self.assertNotIn("added_counts", body)
        self.assertNotIn("winner_index", body)


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class LocalePlaceholderRegressionTests(JsTestCase):
    """LLN-6.4 regression: all 20 locales expose 961 non-empty keys and all 19
    non-English locales keep the exact English placeholder tokens. The math
    set-notation braces in lln.maths.card3 are not app placeholders and are
    excluded."""

    EXPECTED_KEY_COUNT = 961
    MATH_ONLY_KEY = "lln.maths.card3"

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        locale_imports = []
        for code in FILE_LOCALE_CODES:
            url = (Path(cls.tmp) / "locales" / f"{code}.js").as_uri()
            locale_imports.append(
                f"out.fileLocales[{json.dumps(code)}] = (await import({json.dumps(url)})).default;"
            )
        body = (
            f"const i18n = await import({json.dumps(cls.i18n_url)});\n"
            "const out = {languages: i18n.LANGUAGES.map(x => x.code), tables: {}, fileLocales: {}};\n"
            "for (const code of out.languages) out.tables[code] = i18n.TRANSLATIONS[code] || null;\n"
            + "\n".join(locale_imports) + "\n"
            + "for (const code of Object.keys(out.fileLocales)) out.tables[code] = out.fileLocales[code];\n"
            "console.log(JSON.stringify(out));\n"
        )
        cls.data = cls.run_js(body)
        cls.tables = cls.data["tables"]

    def test_all_20_locales_have_961_keys_with_no_missing_extra_or_empty(self):
        self.assertEqual(tuple(self.data["languages"]), EXPECTED_LANGUAGES)
        en = self.tables.get("en")
        self.assertIsInstance(en, dict, "en table missing")
        self.assertEqual(len(en), self.EXPECTED_KEY_COUNT, "en key count")
        en_keys = set(en.keys())
        messages = []
        for code in self.data["languages"]:
            table = self.tables.get(code)
            filename = locale_source(code)
            if not isinstance(table, dict):
                messages.append(f"language '{code}' ({filename}): table missing")
                continue
            keys = set(table.keys())
            if len(table) != self.EXPECTED_KEY_COUNT:
                messages.append(
                    f"language '{code}' ({filename}): {len(table)} keys != {self.EXPECTED_KEY_COUNT}"
                )
            for key in sorted(en_keys - keys):
                messages.append(f"language '{code}' ({filename}): missing key '{key}'")
            for key in sorted(keys - en_keys):
                messages.append(f"language '{code}' ({filename}): extra key '{key}'")
            for key in sorted(keys):
                value = table[key]
                if not isinstance(value, str) or not value.strip():
                    messages.append(f"language '{code}' ({filename}): empty or non-string key '{key}'")
        if messages:
            self.fail("Locale key count parity failures\n" + "\n".join(messages))

    def test_all_19_non_english_locales_match_english_placeholders_excluding_math_set_notation(self):
        en = self.tables.get("en") or {}
        math_value = en.get(self.MATH_ONLY_KEY, "")
        self.assertIn("{", math_value, "lln.maths.card3 should keep its math set braces")
        messages = []
        for code in self.data["languages"]:
            if code == "en":
                continue
            table = self.tables.get(code) or {}
            filename = locale_source(code)
            for key, en_value in en.items():
                if key == self.MATH_ONLY_KEY or key not in table:
                    continue
                en_tokens = extract_placeholders(en_value)
                tr_tokens = extract_placeholders(table.get(key))
                if en_tokens != tr_tokens:
                    messages.append(
                        f"language '{code}' ({filename}): key '{key}' placeholder mismatch: "
                        f"en={_fmt_counts(en_tokens)} translated={_fmt_counts(tr_tokens)}"
                    )
        if messages:
            self.fail("Locale placeholder parity failures\n" + "\n".join(messages))


if __name__ == "__main__":
    unittest.main()
