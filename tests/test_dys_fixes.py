# tests/test_dys_fixes.py
"""Focused Node-based tests for the authorised dyscalculia fixes D1, D3 and D4."""

import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS_DIR = Path(ROOT) / "static" / "js"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"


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


SCRIPT = r"""
const handlers = [];
globalThis.window = {
  addEventListener(type, fn){ if (type === 'lln:langchange') handlers.push(fn); },
  dispatchEvent(){}
};
globalThis.CustomEvent = class { constructor(type, opts){ this.type = type; this.detail = opts && opts.detail; } };
globalThis.document = {
  documentElement: { dataset: { dyscalculia: 'on' }, lang: 'en', dir: 'ltr' },
  dispatchEvent(){}
};
globalThis.matchMedia = () => ({ matches: false });

const util = await import(__UTIL_URL__);
const i18n = await import(__I18N_URL__);
const setDys = on => { document.documentElement.dataset.dyscalculia = on ? 'on' : 'off'; };
const setLang = lang => { i18n.setLang(lang); handlers.forEach(fn => fn({ detail: { lang } })); };

const out = {};

setDys(true);
out.natOn = {
  half: util.fmtNaturalPct(0.5),
  point6: util.fmtNaturalPct(0.6),
  point99: util.fmtNaturalPct(0.99),
  one: util.fmtNaturalPct(1),
  onePoint5: util.fmtNaturalPct(1.5),
  fifty: util.fmtNaturalPct(50),
  n99_6: util.fmtNaturalPct(99.6),
  n99_9: util.fmtNaturalPct(99.9),
  n100: util.fmtNaturalPct(100),
  n150: util.fmtNaturalPct(150),
  tiny: util.fmtNaturalPct(0.05),
  zero: util.fmtNaturalPct(0),
  partsBelow: util.naturalPctParts(0.99, 2),
  partsMid: util.naturalPctParts(99.9, 2),
  partsHundred: util.naturalPctParts(100, 2),
};

out.pctNumOn = {
  posSmall: util.fmtPctNum(0.05),
  negSmall: util.fmtPctNum(-0.05),
  posJustBelow: util.fmtPctNum(0.099),
  posJustAbove: util.fmtPctNum(0.11),
  atThreshold: util.fmtPctNum(0.1),
  negAtThreshold: util.fmtPctNum(-0.1),
  zero: util.fmtPctNum(0),
  negZero: util.fmtPctNum(-0),
  normal: util.fmtPctNum(1.05),
};

out.decOn = {
  posSmall: util.fmtDec(0.0005),
  negSmall: util.fmtDec(-0.0005),
  posJustAbove: util.fmtDec(0.0011),
  negJustAbove: util.fmtDec(-0.0011),
  atThreshold: util.fmtDec(0.001),
  negAtThreshold: util.fmtDec(-0.001),
  zero: util.fmtDec(0),
  negZero: util.fmtDec(-0),
  normal: util.fmtDec(0.25),
};

out.plainPctOn = {
  posSmall: util.fmtPct(0.05),
  negSmall: util.fmtPct(-0.05),
  posJustAbove: util.fmtPct(0.11),
  negJustAbove: util.fmtPct(-0.11),
  atThreshold: util.fmtPct(0.1),
  negAtThreshold: util.fmtPct(-0.1),
  zero: util.fmtPct(0),
  negZero: util.fmtPct(-0),
  normal: util.fmtPct(1),
};

setLang('ar');
out.natAr = {
  fifty: util.fmtNaturalPct(50),
  half: util.fmtNaturalPct(0.5),
  negSmall: util.fmtPctNum(-0.05),
  decSmall: util.fmtDec(-0.0005),
  pctSmall: util.fmtPct(-0.05),
};

setLang('ur');
out.natUr = {
  fifty: util.fmtNaturalPct(50),
  half: util.fmtNaturalPct(0.5),
};

setLang('en');
setDys(false);
out.off = {
  pctNum: util.fmtPctNum(0.05),
  dec: util.fmtDec(0.0005),
  pct: util.fmtPct(-0.05),
  nat: util.fmtNaturalPct(0.5),
  natParts: util.naturalPctParts(0.5, 2),
};

setDys(true);
setLang('de');
out.d5 = {
  decDe: util.fmtDec(0.25),
  numDe: util.fmtNum(1234),
  negZeroDec: util.fmtDec(-0),
  negNearZero: util.fmtDec(-0.0005),
  iso: util.numIso('0.25'),
};
setLang('fr');
out.d5.decFr = util.fmtDec(0.25);
setLang('en');
out.d5.decEn = util.fmtDec(0.25);

out.d7 = {
  zero: util.fmtNaturalProb(0),
  one: util.fmtNaturalProb(1),
  p99: util.fmtNaturalProb(0.99),
  p999: util.fmtNaturalProb(0.999),
  half: util.fmtNaturalProb(0.5),
  p04: util.fmtNaturalProb(0.4),
  p05: util.fmtNaturalProb(0.05),
  p025: util.fmtNaturalProb(0.25),
  below: util.fmtNaturalProb(0.0005),
  small: util.fmtNaturalProb(0.00001),
  atThreshold: util.fmtNaturalProb(0.001),
  above: util.fmtNaturalProb(0.0015),
  nan: util.fmtNaturalProb(NaN),
  inf: util.fmtNaturalProb(Infinity),
  negative: util.fmtNaturalProb(-0.5),
  aboveOne: util.fmtNaturalProb(1.5),
  zeroFrac: util.fmtNaturalProb(0, 2),
  oneFrac: util.fmtNaturalProb(1, 2),
};
setLang('de');
out.d7De = {
  half: util.fmtNaturalProb(0.5),
  p04: util.fmtNaturalProb(0.4),
  p99: util.fmtNaturalProb(0.99),
  below: util.fmtNaturalProb(0.0005),
};
setLang('ar');
out.d7Ar = {
  half: util.fmtNaturalProb(0.5),
  p99: util.fmtNaturalProb(0.99),
  below: util.fmtNaturalProb(0.0005),
};
setLang('ur');
out.d7Ur = {
  half: util.fmtNaturalProb(0.5),
  p99: util.fmtNaturalProb(0.99),
};
setLang('en');
setDys(false);
out.d7Off = {
  half: util.fmtNaturalProb(0.5),
  zero: util.fmtNaturalProb(0),
  one: util.fmtNaturalProb(1),
  p04: util.fmtNaturalProb(0.4),
};
out.d5Off = {
  dec: util.fmtDec(0.25),
  num: util.fmtNum(1234),
  negZero: util.fmtDec(-0),
};

console.log(JSON.stringify(out));
"""


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestDyscalculiaFixes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln_dys_")
        for name in ("util.js", "i18n.js"):
            shutil.copyfile(JS_DIR / name, Path(cls.tmp) / name)
        shutil.copytree(JS_DIR / "locales", Path(cls.tmp) / "locales", dirs_exist_ok=True)
        (Path(cls.tmp) / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        script = (
            SCRIPT
            .replace("__UTIL_URL__", json.dumps((Path(cls.tmp) / "util.js").as_uri()))
            .replace("__I18N_URL__", json.dumps((Path(cls.tmp) / "i18n.js").as_uri()))
        )
        proc = subprocess.run(
            ["node", "--input-type=module", "-e", script],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=60,
        )
        if proc.returncode != 0:
            raise AssertionError(f"node exited with {proc.returncode}:\n{proc.stderr}")
        cls.out = json.loads(proc.stdout)

    @classmethod
    def tearDownClass(cls):
        _rmtree_temp(cls.tmp)

    def test_d1_low_and_middle_bounds(self):
        nat = self.out["natOn"]
        for key in ("half", "point6", "point99"):
            with self.subTest(case=key):
                self.assertIn("less than 1 in 100", nat[key])
                self.assertNotIn("about 1 in 100", nat[key])
        self.assertIn("about 1 in 100", nat["one"])
        self.assertIn("about 2 in 100", nat["onePoint5"])
        self.assertEqual(nat["fifty"], "50% (about 50 in 100)")
        self.assertEqual(nat["n99_6"], "99.6% (about 99 in 100)")
        self.assertEqual(nat["n99_9"], "99.9% (about 99 in 100)")
        self.assertEqual(nat["n100"], "100%")
        self.assertEqual(nat["n150"], "150%")
        self.assertEqual(nat["zero"], "0%")
        self.assertEqual(nat["tiny"], "< 0.1% (less than 1 in 100)")

    def test_d1_shared_parts_match_natural_format(self):
        self.assertEqual(self.out["natOn"]["partsBelow"], {"main": "0.99%", "nat": "(less than 1 in 100)"})
        self.assertEqual(self.out["natOn"]["partsMid"], {"main": "99.9%", "nat": "(about 99 in 100)"})
        self.assertEqual(self.out["natOn"]["partsHundred"], {"main": "100%", "nat": ""})

    def test_d3_fmt_pct_num_preserves_less_than_and_sign(self):
        p = self.out["pctNumOn"]
        self.assertEqual(p["posSmall"], "< 0.1")
        self.assertEqual(p["negSmall"], "-< 0.1")
        self.assertEqual(p["posJustBelow"], "< 0.1")
        self.assertEqual(p["posJustAbove"], "0.11")
        self.assertEqual(p["atThreshold"], "0.1")
        self.assertEqual(p["negAtThreshold"], "-0.1")
        self.assertEqual(p["zero"], "0")
        self.assertEqual(p["negZero"], "0")
        self.assertEqual(p["normal"], "1.05")

    def test_d4_fmt_dec_negative_near_zero_keeps_sign(self):
        d = self.out["decOn"]
        self.assertEqual(d["posSmall"], "< 0.001")
        self.assertEqual(d["negSmall"], "-< 0.001")
        self.assertEqual(d["posJustAbove"], "0.0011")
        self.assertEqual(d["negJustAbove"], "-0.0011")
        self.assertEqual(d["atThreshold"], "0.001")
        self.assertEqual(d["negAtThreshold"], "-0.001")
        self.assertEqual(d["zero"], "0")
        self.assertEqual(d["negZero"], "0")
        self.assertEqual(d["normal"], "0.25")

    def test_d4_plain_pct_negative_near_zero_keeps_sign(self):
        p = self.out["plainPctOn"]
        self.assertEqual(p["posSmall"], "< 0.1%")
        self.assertEqual(p["negSmall"], "-< 0.1%")
        self.assertEqual(p["posJustAbove"], "0.11%")
        self.assertEqual(p["negJustAbove"], "-0.11%")
        self.assertEqual(p["atThreshold"], "0.1%")
        self.assertEqual(p["negAtThreshold"], "-0.1%")
        self.assertEqual(p["zero"], "0%")
        self.assertEqual(p["negZero"], "0%")
        self.assertEqual(p["normal"], "1%")

    def test_arabic_and_urdu_translations(self):
        ar = self.out["natAr"]
        self.assertEqual(ar["fifty"], "50% (نحو 50 من كل 100)")
        self.assertIn("أقل من 1 من كل 100", ar["half"])
        self.assertTrue(ar["negSmall"].endswith("-< 0.1"))
        self.assertTrue(ar["decSmall"].endswith("-< 0.001"))
        self.assertTrue(ar["pctSmall"].endswith("-< 0.1%"))
        ur = self.out["natUr"]
        self.assertEqual(ur["fifty"], "50% (100 میں سے تقریباً 50)")
        self.assertIn("100 میں سے 1 سے کم", ur["half"])

    def test_dyscalculia_off_unchanged(self):
        off = self.out["off"]
        self.assertEqual(off["pctNum"], "0.05")
        self.assertEqual(off["dec"], "0.0005")
        self.assertEqual(off["pct"], "-0.05%")
        self.assertEqual(off["nat"], "0.5%")
        self.assertEqual(off["natParts"], {"main": "0.5%", "nat": ""})

    def test_d5_formatting_locale_negative_zero_and_iso(self):
        d5 = self.out["d5"]
        self.assertEqual(d5["decDe"], "0,25")
        self.assertEqual(d5["numDe"], "1.234")
        self.assertEqual(d5["decFr"], "0,25")
        self.assertEqual(d5["decEn"], "0.25")
        self.assertEqual(d5["negZeroDec"], "0")
        self.assertEqual(d5["negNearZero"], "-< 0,001")
        self.assertEqual(d5["iso"], '<span class="num-iso" dir="ltr">0.25</span>')

    def test_d5_standard_mode_unchanged_after_toggle(self):
        d5 = self.out["d5Off"]
        self.assertEqual(d5["dec"], "0.25")
        self.assertEqual(d5["num"], "1,234")
        self.assertEqual(d5["negZero"], "0")

    def test_d7_boundaries_and_invalid_inputs(self):
        d7 = self.out["d7"]
        self.assertEqual(d7["zero"], "0%")
        self.assertEqual(d7["zeroFrac"], "0%")
        self.assertEqual(d7["one"], "100%")
        self.assertEqual(d7["oneFrac"], "100%")
        self.assertEqual(d7["p99"], "99% (about 99 in 100)")
        self.assertNotIn("about 1 in 1", d7["p99"])
        self.assertNotIn("about 1 in 1", d7["p999"])
        self.assertIn("99.9%", d7["p999"])
        self.assertEqual(d7["half"], "1 out of 2")
        self.assertNotIn("about", d7["half"])
        self.assertEqual(d7["p04"], "0.4 (about 1 in 3)")
        self.assertNotIn("in 2.5", d7["p04"])
        self.assertEqual(d7["p05"], "1 out of 20")
        self.assertEqual(d7["p025"], "1 out of 4")
        self.assertIn("less than 1 in 1,000", d7["below"])
        self.assertNotIn("1,000,000", d7["below"])
        self.assertNotIn("about", d7["below"])
        self.assertIn("0.0005", d7["below"])
        self.assertIn("less than 1 in 1,000", d7["small"])
        self.assertIn("0.00001", d7["small"])
        self.assertEqual(d7["atThreshold"], "1 out of 1,000")
        self.assertNotIn("less than", d7["atThreshold"])
        self.assertEqual(d7["above"], "0.0015 (about 1 in 667)")
        self.assertEqual(d7["nan"], "NaN")
        self.assertEqual(d7["inf"], "Infinity")
        self.assertEqual(d7["negative"], "-0.5")
        self.assertEqual(d7["aboveOne"], "1.5")

    def test_d7_localisation_reuses_existing_keys(self):
        de, ar, ur = self.out["d7De"], self.out["d7Ar"], self.out["d7Ur"]
        self.assertEqual(de["half"], "1 von 2")
        self.assertEqual(de["p04"], "0,4 (etwa 1 von 3)")
        self.assertEqual(de["p99"], "99% (etwa 99 von 100)")
        self.assertEqual(de["below"], "0,0005 (weniger als 1 von 1.000)")
        self.assertIn("من أصل", ar["half"])
        self.assertIn("99 من كل 100", ar["p99"])
        self.assertIn("أقل من 1 من", ar["below"])
        self.assertIn("میں سے", ur["half"])
        self.assertIn("تقریباً 99", ur["p99"])

    def test_d7_dyscalculia_off_unchanged(self):
        off = self.out["d7Off"]
        self.assertEqual(off["half"], "0.5")
        self.assertEqual(off["zero"], "0")
        self.assertEqual(off["one"], "1")
        self.assertEqual(off["p04"], "0.4")


class TestMonteCarloDysWiring(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (Path(ROOT) / "montecarlo.html").read_text(encoding="utf-8")
        cls.js = (JS_DIR / "montecarlo.js").read_text(encoding="utf-8")
        cls.css = (Path(ROOT) / "static" / "base.css").read_text(encoding="utf-8")

    def test_d6_callouts_use_existing_i18n_keys_and_no_hardcoded_text(self):
        expected = {"se": "dys.explain.se", "band95": "dys.explain.band95", "rms": "dys.explain.rms"}
        for name, key in expected.items():
            with self.subTest(callout=name):
                pattern = r'<div[^>]*data-dys-callout="' + name + r'"[^>]*>(.*?)</div>'
                match = re.search(pattern, self.html, re.S)
                self.assertIsNotNone(match)
                inner = match.group(1)
                self.assertIn('class="dys-callout-label" data-i18n="dys.explain.label"', inner)
                self.assertIn('data-i18n="' + key + '"', inner)
                visible_text = re.sub(r'<[^>]+>', '', inner).strip()
                self.assertEqual(visible_text, "", "callout must not hardcode text")

    def test_d6_callouts_hidden_when_off_and_shown_when_on(self):
        self.assertIn(".dys-callout{display:none}", self.css)
        self.assertIn(':root[data-dyscalculia="on"] .dys-callout:not([hidden]){display:block}', self.css)
        self.assertIn("ui.rmsCallout.hidden=mode!=='walk'", self.js)

    def test_d5_montecarlo_formatting_and_reactivity_wiring(self):
        self.assertIn("isDyscalculia, fmtDec, fmtNum, numIso", self.js)
        self.assertIn("if(isDyscalculia()){", self.js)
        self.assertIn("return Number.isInteger(v)?fmtNum(v,0):fmtDec(v,3);", self.js)
        self.assertIn("window.addEventListener('lln:a11ychange',()=>{draw();decorateMathDom(document);});", self.js)
        handler = self.js[self.js.index("lln:a11ychange"):]
        handler_line = handler.splitlines()[0]
        self.assertNotIn("reset()", handler_line)
        self.assertNotIn("createSimulation", handler_line)
        self.assertIn("ui.band.innerHTML=isDyscalculia()", self.js)
        self.assertIn("ui.tip.innerHTML=t('mc.tooltip',{n:numIso", self.js)
        self.assertNotIn("isoText", self.js)
        self.assertNotIn("\\u2066", self.js)
        self.assertNotIn("\\u2069", self.js)

    def test_d8_dyslexia_css_scopes_prose_measure_and_spacing(self):
        self.assertIn(':root[data-dyslexia="on"] p{margin-bottom:1.15em}', self.css)
        for token in ('max-width:62ch', 'line-height:1.8', 'li + li{margin-top:.65em}', ":is(.card, .card-wide, .privacy-section, .guide-card, .explainer-copy)"):
            self.assertIn(token, self.css)
        # Every 62ch rule must be scoped to the Dyslexia attribute so disabling it restores the base layout.
        for block in self.css.split('}'):
            if '62ch' in block.split('{')[-1]:
                self.assertIn('data-dyslexia="on"', block.split('{')[0])

    def test_d9_dyscalculia_containers_and_skip_guards(self):
        dom = (JS_DIR / "dyscalculia-dom.js").read_text(encoding="utf-8")
        for selector in ('.card p', '.card li', '.note', '.footnote', '.lead', '.panel-intro', '.mc-integrand-desc', '#answerFeedback', '.privacy-section p', '.site-footer'):
            self.assertIn(selector, dom)
        self.assertIn("target.className = 'math-run';", dom)
        self.assertIn(".math-num, .math-op, .math-run", dom)
        self.assertIn(':root[data-dyscalculia="on"] .math-run,', self.css)
        for guard in ('code', 'pre', 'kbd', 'select', 'option', 'var', 'sub', 'sup', '.num-pill', '.math-frac'):
            self.assertIn(guard, dom)
        self.assertIn('if (!isDyscalculia()) return;', dom)


if __name__ == "__main__":
    unittest.main()
