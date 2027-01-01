# tests/test_animation_math.py
"""Node-based regression tests for static/js/anim-math.js and its use in the spin flow.

The animation plan must decode to the precomputed outcome for every stage, start angle,
batch size and reduced-motion setting. It must never call the RNG or mutate outcomes.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS_DIR = Path(ROOT) / "static" / "js"
HAVE_NODE = shutil.which("node") is not None
SKIP_REASON = "node is not installed"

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


@unittest.skipUnless(HAVE_NODE, SKIP_REASON)
class TestAnimationMath(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="lln_anim_")
        for name in ("anim-math.js", "util.js", "i18n.js"):
            shutil.copyfile(JS_DIR / name, Path(cls.tmp) / name)
        shutil.copytree(JS_DIR / "locales", Path(cls.tmp) / "locales", dirs_exist_ok=True)
        (Path(cls.tmp) / "package.json").write_text('{"type": "module"}', encoding="utf-8")
        cls.anim_url = (Path(cls.tmp) / "anim-math.js").as_uri()

    @classmethod
    def tearDownClass(cls):
        _rmtree_temp(cls.tmp)

    def run_js(self, body):
        script = (
            PRELUDE
            + f"const A = await import({json.dumps(self.anim_url)});\n"
            + "const { TAU, HALF, DICE_TILT } = await import("
            + json.dumps((Path(self.tmp) / "util.js").as_uri())
            + ");\n"
            + body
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
        return json.loads(proc.stdout)

    def test_plans_land_on_precomputed_outcome(self):
        body = r"""
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const norm = a => ((a % TAU) + TAU) % TAU;
const adiff = (a, b) => { const d = Math.abs(norm(a) - norm(b)); return Math.min(d, TAU - d); };
const starts = [0, 0.3, 1, -0.4, Math.PI / 2, 2.2, Math.PI, 4.9, TAU - 0.01, TAU + 2.5, 13.7, 100.25];
const batches = [1, 2, 10, 100, 1000, 100000];
let checks = 0;

/* ---------- coin ---------- */
for (const rm of [false, true]) for (const batch of batches) for (const face of [0, 1]) for (const repeat of [false, true]) {
  for (const from of starts) {
    const p0 = A.planCoinSpin(from, face, batch, rm);
    const p = repeat ? A.planCoinSpin(p0.finalAngle, face, batch, rm) : p0;
    const cur = repeat ? p0.finalAngle : from;
    checks++;
    assert(p.from === cur, 'coin: start angle must not snap');
    assert(A.coinFaceAt(p.finalAngle) === face, `coin: final face ${A.coinFaceAt(p.finalAngle)} != ${face}`);
    assert(p.finalAngle === face * Math.PI, 'coin: canonical rest angle');
    assert(adiff(p.to, p.finalAngle) < 1e-9, 'coin: landing angle equals rest angle mod TAU');
    const minHalves = rm ? 2 : 9;
    assert(p.to >= cur + minHalves * Math.PI - 1e-9, 'coin: too few half turns');
    assert(p.to <= cur + (batch >= 1000 ? 18 : 16) * Math.PI + 1e-9, 'coin: too many half turns');
    assert(A.coinFaceAt(p.to) === face, 'coin: rendered face at landing angle');
    assert(A.coinFaceAt(p.to - 0.25 * Math.PI) === face, 'coin: winning face visible in last half-turn');
    /* the visible face switches only edge-on, where the renderer hides the face (cos = 0) */
    let prev = A.coinFaceAt(cur - 1e-7);
    for (let ang = cur; ang <= p.to + 1e-7; ang += 0.01) {
      const f = A.coinFaceAt(ang);
      if (f !== prev) assert(Math.abs(Math.cos(ang)) < 0.05, `coin: face flips face-on at ${ang}`);
      prev = f;
    }
  }
}
assert(A.coinFaceAt(Math.PI / 2 - 0.01) === 0 && A.coinFaceAt(Math.PI / 2 + 0.01) === 1, 'coin: edge-on switch');

/* ---------- dice ---------- */
for (const rm of [false, true]) for (const batch of batches) for (const face of [1, 2, 3, 4, 5, 6]) for (const repeat of [false, true]) {
  for (const from of starts) {
    const p0 = A.planDiceSpin(from, face, batch, rm);
    const p = repeat ? A.planDiceSpin(p0.finalAngle, face, batch, rm) : p0;
    const cur = repeat ? p0.finalAngle : from;
    checks++;
    assert(p.from === cur, 'dice: start angle must not snap');
    assert(p.face === face, 'dice: face preserved');
    assert(A.diceOrientationAt(p.finalAngle) === A.diceOrientation(face), 'dice: final orientation encodes face');
    assert(p.finalAngle === A.diceRestAngle(face), 'dice: canonical rest angle');
    assert(adiff(p.to, p.finalAngle) < 1e-9, 'dice: landing angle equals rest angle mod TAU');
    const revs = rm ? 0 : (batch >= 1000 ? 8 : batch >= 100 ? 6 : batch >= 10 ? 5 : 4);
    assert(p.to >= cur + revs * TAU - 1e-9, 'dice: too few turns');
    assert(p.to <= cur + (revs + 1) * TAU + 1e-9, 'dice: too many turns');
    assert(p.to >= cur - 1e-12, 'dice: never lands behind the start');
    assert(A.diceFaceDuringSpin(p.to, p.to, face) === face, 'dice: landing face shown at rest of spin');
    assert(A.diceFaceDuringSpin(p.to - 0.25 * Math.PI, p.to, face) === face, 'dice: winning face shown in last quarter-turn');
    for (const frac of [0.12, 0.37, 0.62, 0.88]) {
      const f = A.diceFaceDuringSpin(cur + (p.to - cur) * frac, p.to, face);
      assert(f >= 1 && f <= 6 && Number.isInteger(f), 'dice: in-flight face valid');
    }
  }
}
const restRepeated = A.planDiceSpin(A.diceRestAngle(4), 4, 1, true);
assert(restRepeated.to === restRepeated.from, 'dice: reduced repeated outcome at rest does not move');
let seen = new Set();
for (let ang = 0; ang < 6 * TAU; ang += 0.05) seen.add(A.diceFaceDuringSpin(ang, 100, 6));
assert(seen.size === 6, 'dice: tumble shows all six faces');

/* ---------- traffic light ---------- */
for (const rm of [false, true]) for (const batch of batches) for (const lamp of [0, 1, 2]) for (const repeat of [false, true]) {
  for (const from of starts) {
    const p0 = A.planTrafficSpin(from, lamp, batch, rm);
    const p = repeat ? A.planTrafficSpin(p0.finalAngle, lamp, batch, rm) : p0;
    const cur = repeat ? p0.finalAngle : from;
    checks++;
    assert(p.from === cur, 'traffic: start angle must not snap');
    assert(p.finalAngle === lamp && p.lamp === lamp, 'traffic: final lamp');
    assert(p.to >= cur + 4 - 1e-9, 'traffic: too few steps');
    assert(A.trafficLampAt(p.finalAngle) === lamp, 'traffic: decoded final lamp');
    assert(A.trafficLampAt(p.to) === lamp, 'traffic: lamp lit at landing angle');
    assert(Math.abs(((p.to - lamp) % 3 + 3) % 3 - 0.5) < 1e-9, 'traffic: lands half a step into the winner lamp');
    for (const back of [0.05, 0.25, 0.49]) assert(A.trafficLampAt(p.to - back) === lamp, 'traffic: winner lit before landing');
  }
}

/* ---------- wheel ---------- */
const layouts = [
  { weights: [1], name: 'one slice' },
  { weights: [1, 1], name: 'two slices' },
  { weights: [99, 1], name: 'long shot' },
  { weights: Array.from({ length: 40 }, (_, i) => i % 5 + 1), name: '40 slices' },
];
for (const layout of layouts) {
  const tw = layout.weights.reduce((a, b) => a + b, 0);
  const segs = [];
  let acc = 0;
  layout.weights.forEach((w, idx) => { const start = acc; acc += w / tw * TAU; segs.push({ start, end: acc, idx }); });
  const frozen = JSON.stringify(segs);
  for (const rm of [false, true]) for (const batch of batches) {
    for (let winner = 0; winner < layout.weights.length; winner++) for (const repeat of [false, true]) {
      for (const from of starts) {
        const p0 = A.planWheelSpin(from, segs, winner, batch, rm);
        const p = repeat ? A.planWheelSpin(p0.finalAngle, segs, winner, batch, rm) : p0;
        const cur = repeat ? p0.finalAngle : from;
        checks++;
        assert(p.from === cur, 'wheel: start angle must not snap');
        assert(A.wheelSegmentAt(p.finalAngle, segs).idx === winner, 'wheel: pointer segment at rest angle');
        assert(A.wheelSegmentAt(p.to, segs).idx === winner, 'wheel: pointer segment at landing angle');
        assert(adiff(p.to, p.finalAngle) < 1e-9, 'wheel: landing angle equals rest angle mod TAU');
        const mid = (p.seg.start + p.seg.end) / 2;
        assert(Math.abs(norm(-p.to) - mid) < 1e-9, 'wheel: lands at segment midpoint');
        const revs = rm ? 0 : (batch >= 1000 ? 9 : batch >= 100 ? 7 : batch >= 10 ? 6 : 4);
        assert(p.to >= cur + revs * TAU - 1e-9, 'wheel: too few turns');
        assert(p.to <= cur + (revs + 1) * TAU + 1e-9, 'wheel: too many turns');
        assert(p.to >= cur - 1e-12, 'wheel: never lands behind the start');
      }
    }
  }
  assert(JSON.stringify(segs) === frozen, 'wheel: plan must not mutate segments');
}
const noSeg = A.planWheelSpin(1.25, null, 0, 10, false);
assert(noSeg.to === 1.25 && noSeg.seg === null && noSeg.finalAngle === A.normalizeAngle(1.25), 'wheel: missing slice is a no-op');

/* ---------- helpers ---------- */
assert(Number.isFinite(A.normalizeAngle(-0)) && !Object.is(A.normalizeAngle(-TAU), -0), 'normalizeAngle: no -0');
assert(A.normalizeAngle(-0.5) === TAU - 0.5 && A.normalizeAngle(TAU + 0.25) === 0.25, 'normalizeAngle: range [0, TAU)');
const dispatchCoin = A.planStageSpin({ kind: 'coin', coin: [1] }, 0.4, 0, 1, false);
assert(dispatchCoin.kind === 'coin' && A.coinFaceAt(dispatchCoin.to) === 1, 'dispatch: coin');
const dispatchDice = A.planStageSpin({ kind: 'dice', face: [6] }, 0.4, 0, 1, false);
assert(dispatchDice.kind === 'dice' && A.diceFaceDuringSpin(dispatchDice.to, dispatchDice.to, 6) === 6, 'dispatch: dice');
const dispatchTraffic = A.planStageSpin({ kind: 'traffic', lamp: [2] }, 0.4, 0, 1, false);
assert(dispatchTraffic.kind === 'traffic' && A.trafficLampAt(dispatchTraffic.to) === 2, 'dispatch: traffic');
const dispatchWheel = A.planStageSpin({ kind: 'wheel' }, 0.4, 0, 1, false, [{ start: 0, end: TAU, idx: 0 }]);
assert(dispatchWheel.kind === 'wheel' && A.wheelSegmentAt(dispatchWheel.to, [{ start: 0, end: TAU, idx: 0 }]).idx === 0, 'dispatch: wheel');
console.log(JSON.stringify({ checks }));
"""
        result = self.run_js(body)
        self.assertGreater(result["checks"], 15000)


class TestAnimationWiring(unittest.TestCase):
    """The spin flow must take outcomes from the RNG before the animation and plan from them."""

    @classmethod
    def setUpClass(cls):
        cls.spin = (JS_DIR / "spin.js").read_text(encoding="utf-8")
        cls.anim = (JS_DIR / "anim-math.js").read_text(encoding="utf-8")
        cls.render = (JS_DIR / "render.js").read_text(encoding="utf-8")

    def test_start_outcomes_plans_from_winner_and_current_angle(self):
        m = re.search(r"export function startOutcomes\(.*?\n}\n", self.spin, re.S)
        self.assertIsNotNone(m, "startOutcomes not found")
        body = m.group(0)
        self.assertIn("planStageSpin(", body)
        self.assertIn("const from = state.wheelAngle", body)
        self.assertIn("finalAngle", body)
        self.assertNotIn("Math.random", body, "animation must not pick the outcome or use extra randomness")
        self.assertNotIn("rng.next", body)
        self.assertNotIn("makeRng", body)

    def test_finish_spin_uses_planned_resting_angle(self):
        m = re.search(r"export function finishSpin\(a\)\{.*?\n}\n", self.spin, re.S)
        self.assertIsNotNone(m)
        self.assertIn("state.wheelAngle = a.finalAngle", m.group(0))
        self.assertNotIn("DICE_TILT", m.group(0))

    def test_anim_math_is_pure(self):
        self.assertNotIn("Math.random", self.anim)
        code = re.sub(r"/\*.*?\*/", "", self.anim, flags=re.S)
        self.assertNotRegex(code, r"\bstate\.")
        self.assertNotRegex(code, r"\brng\b")
        self.assertNotRegex(code, r"from\s+['\"]\./(state|rng)\.js['\"]")

    def test_renderers_share_the_decoders(self):
        for name, needle in (
            ("coin.js", "coinFaceAt"),
            ("dice.js", "diceFaceDuringSpin"),
            ("traffic.js", "trafficLampAt"),
        ):
            src = (JS_DIR / "stages" / name).read_text(encoding="utf-8")
            self.assertIn("anim-math.js", src, f"{name} must import anim-math.js")
            self.assertIn(needle, src, f"{name} must use {needle}")
        self.assertIn("diceRestAngle", self.render)
        self.assertIn("diceRestAngle", self.spin)


if __name__ == "__main__":
    unittest.main()
