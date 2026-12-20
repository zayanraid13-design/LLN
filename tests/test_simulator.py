# tests/test_simulator.py
"""Unit tests for engine.py and the FastAPI endpoints in web_app.py (standard-library unittest)."""

import math
import os
import random
import sys
import unittest
from itertools import accumulate

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import engine
from engine import Variable

try:
    from fastapi.testclient import TestClient
    import httpx  # noqa: F401  (TestClient needs it)
    import web_app

    HAVE_API = True
except ImportError:
    HAVE_API = False


def make_vars(*weights):
    return engine.create_variables([{"name": f"V{i}", "weight": w} for i, w in enumerate(weights)])


class TestCreateAndValidateVariables(unittest.TestCase):
    def test_valid_config(self):
        variables = engine.create_variables([{"name": " A ", "weight": 1}, {"name": "B", "weight": "2.5"}])
        self.assertEqual([v.name for v in variables], ["A", "B"])
        self.assertEqual([v.weight for v in variables], [1.0, 2.5])

    def test_rejects_bool_weights(self):
        for bad in (True, False):
            with self.subTest(weight=bad):
                with self.assertRaises(ValueError):
                    engine.create_variables([{"name": "A", "weight": bad}])

    def test_validate_variables_rejects_bool_weight(self):
        for bad in (True, False):
            with self.subTest(weight=bad):
                with self.assertRaises(ValueError):
                    engine.validate_variables([Variable("A", bad), Variable("B", 1.0)])

    def test_rejects_negative_nan_inf(self):
        for bad in (-1, float("nan"), float("inf"), float("-inf")):
            with self.subTest(weight=bad):
                with self.assertRaises(ValueError):
                    engine.create_variables([{"name": "A", "weight": bad}])

    def test_value_validation(self):
        self.assertEqual(engine.create_variables([{"name": "A", "weight": 1, "value": 2.5}])[0].value, 2.5)
        self.assertIsNone(engine.create_variables([{"name": "A", "weight": 1}])[0].value)
        for bad in (True, False, float("nan"), float("inf"), float("-inf"), "abc"):
            with self.subTest(value=bad):
                with self.assertRaises(ValueError):
                    engine.create_variables([{"name": "A", "weight": 1, "value": bad}])

    def test_rejects_missing_or_non_numeric_weight(self):
        for bad in (None, "abc"):
            with self.subTest(weight=bad):
                with self.assertRaises(ValueError):
                    engine.create_variables([{"name": "A", "weight": bad}])

    def test_all_zero_weights_fail_validation(self):
        variables = engine.create_variables([{"name": "A", "weight": 0}, {"name": "B", "weight": 0}])
        with self.assertRaises(ValueError):
            engine.validate_variables(variables)

    def test_validate_variables_rejects_empty_list_and_bad_weights(self):
        with self.assertRaises(ValueError):
            engine.validate_variables([])
        for bad in (-1.0, float("nan"), float("inf")):
            with self.subTest(weight=bad):
                with self.assertRaises(ValueError):
                    engine.validate_variables([Variable("A", bad)])

    def test_rejects_empty_names(self):
        for bad in ("", "   "):
            with self.subTest(name=bad):
                with self.assertRaises(ValueError):
                    engine.create_variables([{"name": bad, "weight": 1}])

    def test_rejects_duplicate_names(self):
        with self.assertRaises(ValueError):
            engine.create_variables([{"name": "A", "weight": 1}, {"name": "A", "weight": 2}])

    def test_rejects_non_string_names(self):
        for bad in (None, 123, ["A"], {"A": 1}, True):
            with self.subTest(name=bad):
                with self.assertRaisesRegex(ValueError, "Variable name must be a string"):
                    engine.create_variables([{"name": bad, "weight": 1}])

    def test_huge_integer_weight_and_value_raise_value_error(self):
        huge = 10 ** 400
        with self.assertRaises(ValueError):
            engine.create_variables([{"name": "A", "weight": huge}])
        with self.assertRaises(ValueError):
            engine.create_variables([{"name": "A", "weight": 1, "value": huge}])
        with self.assertRaises(ValueError):
            engine.create_variables([{"name": "A", "weight": 1, "value": -huge}])

    def test_validate_variables_rejects_non_numeric_weight(self):
        for bad in ("1", None, [1]):
            with self.subTest(weight=bad):
                with self.assertRaisesRegex(ValueError, "non-negative finite number"):
                    engine.validate_variables([Variable("A", bad)])

    def test_probabilities_treat_non_numeric_weight_as_zero(self):
        probs = engine.calculate_probabilities([Variable("A", "2"), Variable("B", 1.0)])
        self.assertEqual(probs, {"A": 0.0, "B": 1.0})
        self.assertEqual(engine.calculate_slices([Variable("A", "2")]), [])


class TestValidateN(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(engine.validate_n(1), 1)
        self.assertEqual(engine.validate_n(engine.MAX_N), engine.MAX_N)

    def test_invalid(self):
        for bad in (0, -1, True, engine.MAX_N + 1):
            with self.subTest(n=bad):
                with self.assertRaises(ValueError):
                    engine.validate_n(bad)


class TestSlices(unittest.TestCase):
    def test_angles_cover_0_to_360(self):
        slices = engine.calculate_slices(make_vars(1, 2, 3))
        self.assertEqual(len(slices), 3)
        self.assertEqual(slices[0].start, 0.0)
        self.assertEqual(slices[-1].end, 360.0)
        for a, b in zip(slices, slices[1:]):
            self.assertAlmostEqual(a.end, b.start)
        for s in slices:
            self.assertTrue(0.0 <= s.start <= s.end <= 360.0)
        self.assertAlmostEqual(sum(s.end - s.start for s in slices), 360.0)

    def test_invalid_variables_give_no_slices(self):
        self.assertEqual(engine.calculate_slices([]), [])
        self.assertEqual(engine.calculate_slices(make_vars(0, 0)), [])

    def test_slice_at_angle_360_returns_first_positive_width_slice(self):
        slices = engine.calculate_slices(make_vars(0, 1, 1))
        self.assertEqual(engine.slice_at_angle(slices, 360.0).index, 1)
        slices = engine.calculate_slices(make_vars(1, 1))
        self.assertEqual(engine.slice_at_angle(slices, 360.0).index, 0)

    def test_slice_at_angle_other_inputs(self):
        slices = engine.calculate_slices(make_vars(1, 1))
        self.assertEqual(engine.slice_at_angle(slices, 90.0).index, 0)
        self.assertEqual(engine.slice_at_angle(slices, 270.0).index, 1)
        self.assertIsNone(engine.slice_at_angle([], 10.0))
        self.assertIsNone(engine.slice_at_angle(slices, float("nan")))


class TestPlanAndReset(unittest.TestCase):
    def snapshot(self, variables):
        return [(v.count, list(v.history), list(v.history_x)) for v in variables]

    def test_plan_does_not_mutate_until_apply(self):
        variables = make_vars(1, 2, 3)
        before = self.snapshot(variables)
        plan = engine.plan_simulation(variables, 1000, seed=1)
        self.assertEqual(self.snapshot(variables), before)
        self.assertEqual(sum(plan.added_counts) + 1, 1000)

        engine.apply_plan(variables, plan)
        self.assertEqual(sum(v.count for v in variables), 1000)
        for i, v in enumerate(variables):
            self.assertEqual(v.count, plan.added_counts[i] + (1 if i == plan.final_index else 0))
        self.assertTrue(all(v.history for v in variables))

    def test_plan_progress_is_monotonic_through_precomputation(self):
        updates = []
        engine.plan_simulation(make_vars(2), engine.CHUNK_SIZE * 2 + 3, seed=1,
                               on_progress=lambda done, total: updates.append((done, total)))
        self.assertTrue(updates)
        done_values = [done for done, _ in updates]
        self.assertEqual(done_values, sorted(done_values))
        self.assertEqual(done_values[-1], engine.CHUNK_SIZE * 2 + 2)
        self.assertTrue(all(total == done_values[-1] for _, total in updates))

    def test_apply_plan_rejects_changed_variables(self):
        variables = make_vars(1, 1)
        plan = engine.plan_simulation(variables, 10, seed=1)
        variables[0].count += 1
        with self.assertRaises(ValueError):
            engine.apply_plan(variables, plan)

    def test_reset_clears_counts_and_history(self):
        variables = make_vars(1, 1)
        engine.run_simulation(variables, 50, seed=1)
        self.assertTrue(any(v.count for v in variables))
        engine.reset_variables(variables)
        for v in variables:
            self.assertEqual(v.count, 0)
            self.assertEqual(v.history, [])
            self.assertEqual(v.history_x, [])

    def test_plan_checkpoints_never_exceed_max_history_points(self):
        variables = make_vars(2, 1)
        for n in (399, 400, 401, 1000, 2500):
            with self.subTest(n=n):
                plan = engine.plan_simulation(variables, n, seed=1)
                self.assertLessEqual(len(plan.checkpoints), engine.MAX_HISTORY_POINTS)
                self.assertEqual(len(plan.checkpoints), len(plan.checkpoint_spins))
                self.assertEqual(plan.checkpoint_spins, sorted(plan.checkpoint_spins))
                self.assertTrue(all(spins > 0 for spins in plan.checkpoint_spins))
                self.assertEqual(sum(plan.added_counts) + 1, n)

    def test_apply_plan_rejects_malformed_plans_without_mutating(self):
        def snapshot(vs):
            return [(v.count, list(v.history), list(v.history_x)) for v in vs]

        variables = make_vars(1, 1)
        plan = engine.plan_simulation(variables, 4, seed=1)
        base = dict(
            n=plan.n,
            names=plan.names,
            base_counts=plan.base_counts,
            final_index=plan.final_index,
            final_angle=plan.final_angle,
            checkpoints=[],
            checkpoint_spins=[],
        )
        without = lambda key: {k: v for k, v in base.items() if k != key}
        bad_plans = {
            "negative added_counts": engine.SpinPlan(added_counts=[-1, 4], **base),
            "bool added_counts": engine.SpinPlan(added_counts=[True, 2], **base),
            "wrong sum": engine.SpinPlan(added_counts=[0, 0], **base),
            "short added_counts": engine.SpinPlan(added_counts=[1], **base),
            "final_index out of range": engine.SpinPlan(
                added_counts=list(plan.added_counts), **{**without("final_index"), "final_index": 2},
            ),
            "bool final_index": engine.SpinPlan(
                added_counts=list(plan.added_counts), **{**without("final_index"), "final_index": True},
            ),
            "ragged checkpoint": engine.SpinPlan(
                added_counts=list(plan.added_counts),
                **{**without("checkpoints"), "checkpoints": [[0.5]], "checkpoint_spins": [3]},
            ),
        }
        before = snapshot(variables)
        for label, bad in bad_plans.items():
            with self.subTest(case=label):
                with self.assertRaisesRegex(ValueError, "Spin plan is inconsistent"):
                    engine.apply_plan(variables, bad)
                self.assertEqual(snapshot(variables), before)


class TestPlanFromOutcomes(unittest.TestCase):
    def snapshot(self, variables):
        return [(v.count, list(v.history), list(v.history_x)) for v in variables]

    def seed_outcomes(self, variables, n, seed):
        cum = list(accumulate(float(v.weight) for v in variables))
        return random.Random(seed).choices(range(len(variables)), cum_weights=cum, k=n)

    def test_replay_matches_plan_simulation_for_same_outcomes(self):
        for n in (1, 2, 10, 399, 400, 401, 1000, engine.CHUNK_SIZE + 5):
            for seed in (1, 7):
                with self.subTest(n=n, seed=seed):
                    variables = make_vars(1, 2, 3)
                    outcomes = self.seed_outcomes(variables, n, seed)
                    expected = engine.plan_simulation(variables, n, seed)
                    plan = engine.plan_from_outcomes(variables, outcomes, final_angle=expected.final_angle)
                    self.assertEqual(plan.n, expected.n)
                    self.assertEqual(plan.names, expected.names)
                    self.assertEqual(plan.base_counts, expected.base_counts)
                    self.assertEqual(plan.added_counts, expected.added_counts)
                    self.assertEqual(plan.final_index, expected.final_index)
                    self.assertEqual(plan.final_angle, expected.final_angle)
                    self.assertEqual(plan.checkpoints, expected.checkpoints)
                    self.assertEqual(plan.checkpoint_spins, expected.checkpoint_spins)
                    self.assertLessEqual(len(plan.checkpoints), engine.MAX_HISTORY_POINTS)

                    a, b = make_vars(1, 2, 3), make_vars(1, 2, 3)
                    engine.apply_plan(a, engine.plan_simulation(a, n, seed))
                    engine.apply_plan(b, plan)
                    self.assertEqual(self.snapshot(a), self.snapshot(b))

    def test_replay_records_history_from_existing_counts(self):
        variables = make_vars(1, 1)
        engine.run_simulation(variables, 50, seed=3)
        before = self.snapshot(variables)
        base0, base1 = variables[0].count, variables[1].count
        base_total = base0 + base1
        base_points = len(variables[0].history)
        outcomes = [0, 1, 1, 0, 1, 1, 1, 0, 1, 1]  # 10 outcomes, n = 10 -> stride 1

        plan = engine.plan_from_outcomes(variables, outcomes, final_angle=17.5)
        self.assertEqual(self.snapshot(variables), before)  # planning never mutates
        self.assertEqual(plan.final_angle, 17.5)
        self.assertEqual(plan.added_counts, [3, 6])  # first 9 outcomes: 3 zeros, 6 ones
        self.assertEqual(plan.final_index, 1)
        self.assertEqual(plan.checkpoint_spins, list(range(base_total + 1, base_total + 10)))

        engine.apply_plan(variables, plan)
        v0, v1 = variables
        self.assertEqual((v0.count, v1.count), (base0 + 3, base1 + 7))  # + final outcome (index 1)
        self.assertEqual(len(v0.history), base_points + 10)
        self.assertEqual(len(v1.history), base_points + 10)
        self.assertEqual(v0.history_x[-10:], list(range(base_total + 1, base_total + 11)))
        self.assertEqual(v1.history_x[-10:], list(range(base_total + 1, base_total + 11)))
        c0, c1 = base0, base1
        for step, idx in enumerate(outcomes, start=1):
            c0 += 1 if idx == 0 else 0
            c1 += 1 if idx == 1 else 0
            total = base_total + step
            self.assertAlmostEqual(v0.history[base_points + step - 1], c0 / total, places=15)
            self.assertAlmostEqual(v1.history[base_points + step - 1], c1 / total, places=15)

    def test_replay_validates_outcomes_without_mutating(self):
        variables = make_vars(1, 0)
        before = self.snapshot(variables)
        bad_cases = {
            "not a list": "01",
            "none": None,
            "empty": [],
            "bool entry": [0, True],
            "float entry": [0, 1.0],
            "string entry": [0, "1"],
            "negative index": [0, -1],
            "out of range": [0, 2],
            "zero weight": [1],
        }
        for label, bad in bad_cases.items():
            with self.subTest(case=label):
                with self.assertRaises(ValueError):
                    engine.plan_from_outcomes(variables, bad)
                self.assertEqual(self.snapshot(variables), before)
        for bad_angle in (True, float("nan"), float("inf"), "10"):
            with self.subTest(final_angle=bad_angle):
                with self.assertRaises(ValueError):
                    engine.plan_from_outcomes(variables, [0], final_angle=bad_angle)
                self.assertEqual(self.snapshot(variables), before)
        with self.assertRaises(ValueError):
            engine.plan_from_outcomes(make_vars(1e308, 1e308), [0])

    def test_replay_checkpoints_never_exceed_max_history_points(self):
        variables = make_vars(2, 1)
        for n in (399, 400, 401, 1000, 2500):
            with self.subTest(n=n):
                outcomes = self.seed_outcomes(variables, n, 1)
                plan = engine.plan_from_outcomes(variables, outcomes)
                self.assertLessEqual(len(plan.checkpoints), engine.MAX_HISTORY_POINTS)
                self.assertEqual(len(plan.checkpoints), len(plan.checkpoint_spins))
                self.assertEqual(plan.checkpoint_spins, sorted(plan.checkpoint_spins))
                self.assertTrue(all(spins > 0 for spins in plan.checkpoint_spins))
                self.assertEqual(sum(plan.added_counts) + 1, n)
                self.assertTrue(all(0.0 <= c <= 1.0 for row in plan.checkpoints for c in row))


class TestInferValue(unittest.TestCase):
    def test_matches_frontend_infer_value_rules(self):
        cases = (
            ("Heads", 0, 1.0),
            (" tails ", 3, 0.0),
            ("Face 3", 0, 3.0),
            ("die 6", 0, 6.0),
            ("Face 7", 2, 3.0),
            ("\u2682", 0, 3.0),
            ("\u2685", 0, 6.0),
            ("42", 0, 42.0),
            ("-3.5", 0, -3.5),
            (".5", 0, 0.5),
            ("+2", 0, 2.0),
            ("9999999", 0, 1_000_000.0),
            ("-9999999", 0, -1_000_000.0),
            ("Score", 0, 1.0),
            ("Score", 4, 5.0),
            ("1e3", 2, 3.0),
        )
        for name, index, expected in cases:
            with self.subTest(name=name, index=index):
                self.assertEqual(engine.infer_value(name, index), expected)


class TestStats(unittest.TestCase):
    def test_probabilities(self):
        probs = engine.calculate_probabilities(make_vars(1, 3))
        self.assertAlmostEqual(probs["V0"], 0.25)
        self.assertAlmostEqual(probs["V1"], 0.75)
        self.assertEqual(engine.calculate_probabilities([]), {})
        self.assertEqual(engine.calculate_probabilities(make_vars(0, 0)), {"V0": 0.0, "V1": 0.0})

    def test_experimental(self):
        variables = make_vars(1, 1)
        self.assertEqual(engine.calculate_experimental(variables), {"V0": 0.0, "V1": 0.0})
        variables[0].count, variables[1].count = 1, 3
        exp = engine.calculate_experimental(variables)
        self.assertAlmostEqual(exp["V0"], 0.25)
        self.assertAlmostEqual(exp["V1"], 0.75)
        self.assertEqual(engine.calculate_experimental([]), {})

    def test_confidence_band_edges(self):
        self.assertEqual(engine.calculate_confidence_band(0.0, 100), (0.0, 0.0))
        self.assertEqual(engine.calculate_confidence_band(1.0, 100), (1.0, 1.0))
        self.assertEqual(engine.calculate_confidence_band(0.5, 0), (0.0, 1.0))
        self.assertEqual(engine.calculate_confidence_band(0.5, -5), (0.0, 1.0))
        self.assertEqual(engine.calculate_confidence_band(float("nan"), 100), (0.0, 0.0))

    def test_confidence_band_normal_branch(self):
        low, high = engine.calculate_confidence_band(0.5, 1000)
        margin = 1.96 * math.sqrt(0.25 / 1000)
        self.assertAlmostEqual(low, 0.5 - margin, places=9)
        self.assertAlmostEqual(high, 0.5 + margin, places=9)

    def test_confidence_band_exact_branch_is_ordered_and_in_range(self):
        self.assertEqual(engine.calculate_confidence_band(0.5, 1), (0.0, 1.0))
        for p, n in ((0.01, 100), (0.99, 100), (0.3, 20), (0.5, 10)):
            with self.subTest(p=p, n=n):
                low, high = engine.calculate_confidence_band(p, n)
                self.assertTrue(0.0 <= low <= high <= 1.0)


class TestConvergence(unittest.TestCase):
    def long_history_vars(self, length=1000):
        xs = list(range(1, length + 1))
        return [
            Variable("A", 1.0, history=[0.5] * length, history_x=list(xs)),
            Variable("B", 1.0, history=[0.5] * length, history_x=list(xs)),
        ]

    def test_point_cap(self):
        variables = self.long_history_vars()
        x, series = engine.build_convergence(variables)
        self.assertEqual(len(x), engine.MAX_PLOT_POINTS)
        self.assertEqual((x[0], x[-1]), (1, 1000))
        self.assertEqual(len(series["A"]), engine.MAX_PLOT_POINTS)
        self.assertEqual(series["A"][0], 50.0)

    def test_point_cap_cannot_be_exceeded_by_argument(self):
        x, _ = engine.build_convergence(self.long_history_vars(), max_points=5000)
        self.assertEqual(len(x), engine.MAX_PLOT_POINTS)
        x, _ = engine.build_convergence(self.long_history_vars(), max_points=5)
        self.assertEqual(len(x), 5)

    def test_short_and_empty_history(self):
        self.assertEqual(engine.build_convergence([]), ([], {}))
        x, series = engine.build_convergence(make_vars(1, 1))
        self.assertEqual(x, [])
        self.assertEqual(series, {"V0": [], "V1": []})


@unittest.skipUnless(HAVE_API, "fastapi.testclient / httpx not installed")
class TestWebApi(unittest.TestCase):
    AB = {"variables": [{"name": "A", "weight": 1}, {"name": "B", "weight": 3}]}

    def setUp(self):
        web_app.SESSIONS.clear()
        self.client = TestClient(web_app.app, headers={"X-Session-Id": "test-a"})

    def tearDown(self):
        web_app.SESSIONS.clear()

    def server_state(self, sid="test-a"):
        return web_app.SESSIONS[sid]

    def load_ab(self):
        r = self.client.post("/api/variables", json=self.AB)
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def test_montecarlo_pages_are_html_and_not_cached(self):
        for path in ("/montecarlo", "/montecarlo.html", "/montecarlo-guide", "/montecarlo-guide.html"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("text/html", response.headers.get("content-type", ""))
                self.assertEqual(response.headers.get("cache-control"), "no-store")

    def test_questions_pages_are_html_and_not_cached(self):
        for path in ("/questions", "/questions.html"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("text/html", response.headers.get("content-type", ""))
                self.assertEqual(response.headers.get("cache-control"), "no-store")
        response = self.client.get("/favicon.ico")
        self.assertEqual(response.status_code, 204)

    def test_download_pages_are_html_and_not_cached(self):
        for path in ("/download", "/download.html"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("text/html", response.headers.get("content-type", ""))
                self.assertEqual(response.headers.get("cache-control"), "no-store")

    def test_hub_and_lln_pages_are_html_and_not_cached(self):
        for path in ("/", "/lln", "/lln.html", "/explain", "/explain.html"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn("text/html", response.headers.get("content-type", ""))
                self.assertEqual(response.headers.get("cache-control"), "no-store")

    def test_set_variables_validation(self):
        self.load_ab()
        bad_payloads = {
            "negative weight": {"variables": [{"name": "A", "weight": -1}]},
            "bool weight": {"variables": [{"name": "A", "weight": True}]},
            "string weight": {"variables": [{"name": "A", "weight": "abc"}]},
            "duplicate names": {"variables": [{"name": "A", "weight": 1}, {"name": "A", "weight": 2}]},
        }
        for label, payload in bad_payloads.items():
            with self.subTest(case=label):
                r = self.client.post("/api/variables", json=payload)
                self.assertEqual(r.status_code, 400, r.text)
        names = [v["name"] for v in self.client.get("/api/state").json()["variables"]]
        self.assertEqual(names, ["A", "B"])

    def test_selected(self):
        self.load_ab()
        r = self.client.post("/api/selected", json={"name": "B"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["selected"], "B")
        self.assertEqual(self.server_state().selected, "B")

        revision = self.server_state().revision
        r = self.client.post("/api/selected", json={"name": "Nope"})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.server_state().selected, "B")
        self.assertEqual(self.server_state().revision, revision)

        r = self.client.post("/api/selected", json={"name": None})
        self.assertEqual(r.status_code, 200)
        self.assertIsNone(self.server_state().selected)

    def test_spin_then_commit_mutates_state_only_on_commit(self):
        self.load_ab()
        r = self.client.post("/api/spin", json={"n": 100, "seed": 1})
        self.assertEqual(r.status_code, 200, r.text)
        spin = r.json()
        self.assertEqual(spin["n"], 100)
        self.assertEqual(spin["precomputed"], 99)
        self.assertEqual(len(spin["added_counts"]), 2)
        self.assertEqual(sum(spin["added_counts"]) + 1, 100)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 0)
        self.assertIsNotNone(self.server_state().pending)

        r = self.client.post("/api/spin/commit", json={"token": "wrong"})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 0)

        revision = self.server_state().revision
        r = self.client.post("/api/spin/commit", json={"token": spin["token"]})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["total_spins"], 100)
        self.assertIsNone(self.server_state().pending)
        self.assertEqual(self.server_state().revision, revision + 1)

        r = self.client.post("/api/spin/commit", json={"token": spin["token"]})
        self.assertEqual(r.status_code, 409)

    def test_spin_without_variables_is_rejected(self):
        r = self.client.post("/api/spin", json={"n": 10})
        self.assertEqual(r.status_code, 400)

    def test_spin_rejects_n_above_web_limit(self):
        self.load_ab()
        r = self.client.post("/api/spin", json={"n": web_app.MAX_WEB_N + 1})
        self.assertEqual(r.status_code, 400)

    def test_value_update_persists_without_resetting_simulation(self):
        self.load_ab()
        token = self.client.post("/api/spin", json={"n": 20, "seed": 3}).json()["token"]
        self.client.post("/api/spin/commit", json={"token": token})
        before = self.server_state()
        counts = [v.count for v in before.variables]
        histories = [(list(v.history), list(v.history_x)) for v in before.variables]
        pending = self.client.post("/api/spin", json={"n": 5, "seed": 4}).json()["token"]
        state = self.server_state()
        revision = state.revision
        r = self.client.put("/api/variables/A/value", json={"value": 12.5})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["variables"][0]["value"], 12.5)
        self.assertEqual(state.variables[0].value, 12.5)
        self.assertEqual([v.count for v in state.variables], counts)
        self.assertEqual([(list(v.history), list(v.history_x)) for v in state.variables], histories)
        self.assertEqual(state.pending[0], pending)
        self.assertEqual(state.revision, revision + 1)
        self.assertEqual(self.client.get("/api/state").json()["variables"][0]["value"], 12.5)

    def test_value_update_rejects_invalid_values(self):
        self.load_ab()
        for value in (True, False, None, "abc"):
            with self.subTest(value=value):
                r = self.client.put("/api/variables/A/value", json={"value": value})
                self.assertIn(r.status_code, (400, 422), r.text)

        for payload in (
            b'{"value": NaN}',
            b'{"value": Infinity}',
            b'{"value": -Infinity}',
        ):
            with self.subTest(payload=payload):
                r = self.client.put(
                    "/api/variables/A/value",
                    content=payload,
                    headers={"Content-Type": "application/json"},
                )
                self.assertIn(r.status_code, (400, 422), r.text)

    def test_reset(self):
        self.load_ab()
        token = self.client.post("/api/spin", json={"n": 50, "seed": 2}).json()["token"]
        self.client.post("/api/spin/commit", json={"token": token})
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 50)
        r = self.client.post("/api/reset")
        self.assertEqual(r.status_code, 200)
        state = r.json()
        self.assertEqual(state["total_spins"], 0)
        self.assertTrue(all(row["count"] == 0 for row in state["variables"]))
        self.assertEqual([v["name"] for v in state["variables"]], ["A", "B"])

    def test_batch_shape_and_counts(self):
        self.load_ab()
        r = self.client.post("/api/batch", json={"trials": 3, "spins_per_trial": 50})
        self.assertEqual(r.status_code, 200, r.text)
        body = r.json()
        self.assertEqual(body["names"], ["A", "B"])
        self.assertEqual(body["trial_count"], 3)
        self.assertEqual(body["spins_per_trial"], 50)
        self.assertAlmostEqual(body["p"][0], 0.25)
        self.assertAlmostEqual(body["p"][1], 0.75)
        self.assertEqual(len(body["trials"]), 3)
        for i, trial in enumerate(body["trials"]):
            self.assertEqual(trial["index"], i)
            self.assertEqual(len(trial["counts"]), 2)
            self.assertEqual(sum(trial["counts"]), 50)
            self.assertAlmostEqual(sum(trial["frequencies"]), 1.0)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 0)

    def test_batch_explicit_variables_leave_session_and_pending_spin_untouched(self):
        self.load_ab()
        self.client.post("/api/spin", json={"n": 8, "seed": 9})
        pending = self.server_state().pending
        before = self.client.get("/api/state").json()
        response = self.client.post("/api/batch", json={
            "trials": 2, "spins_per_trial": 20,
            "variables": [{"name": "X", "weight": 0}, {"name": "Y", "weight": 5}],
        })
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["names"], ["X", "Y"])
        self.assertEqual(body["p"], [0.0, 1.0])
        self.assertTrue(all(trial["counts"] == [0, 20] for trial in body["trials"]))
        self.assertEqual(self.client.get("/api/state").json(), before)
        self.assertEqual(self.server_state().pending, pending)
        for variables in (
            [{"name": "X", "weight": -1}],
            [{"name": "X", "weight": 0}],
        ):
            invalid = self.client.post("/api/batch", json={
                "trials": 1, "spins_per_trial": 4, "variables": variables,
            })
            self.assertEqual(invalid.status_code, 400, invalid.text)
            self.assertEqual(self.client.get("/api/state").json(), before)
            self.assertEqual(self.server_state().pending, pending)

    def test_spin_accepts_client_outcomes_and_validates_them(self):
        self.client.post("/api/variables", json={"variables": [
            {"name": "A", "weight": 1}, {"name": "B", "weight": 0},
        ]})
        response = self.client.post("/api/spin", json={
            "n": 6, "added_counts": [5, 0], "winner_index": 0,
        })
        self.assertEqual(response.status_code, 200, response.text)
        spin = response.json()
        self.assertEqual(spin["added_counts"], [5, 0])
        self.assertEqual(spin["winner_index"], 0)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 0)
        committed = self.client.post("/api/spin/commit", json={"token": spin["token"]})
        self.assertEqual(committed.status_code, 200, committed.text)
        self.assertEqual([v["count"] for v in committed.json()["variables"]], [6, 0])
        self.assertEqual(committed.json()["total_spins"], 6)

        bad_cases = (
            {"n": 2, "added_counts": [1], "winner_index": 0},
            {"n": 2, "added_counts": [-1, 1], "winner_index": 0},
            {"n": 2, "added_counts": [True, 0], "winner_index": 0},
            {"n": 2, "added_counts": [1, 0], "winner_index": 1},
        )
        for payload in bad_cases:
            with self.subTest(payload=payload):
                before = self.client.get("/api/state").json()
                self.assertEqual(self.client.post("/api/spin", json=payload).status_code, 400)
                self.assertEqual(self.client.get("/api/state").json(), before)

    def test_spin_with_outcomes_records_full_history(self):
        self.load_ab()
        outcomes = [0, 1, 0, 0, 1, 1, 1, 0, 1, 1]
        response = self.client.post("/api/spin", json={"n": 10, "outcomes": outcomes})
        self.assertEqual(response.status_code, 200, response.text)
        spin = response.json()
        self.assertEqual(spin["n"], 10)
        self.assertEqual(spin["added_counts"], [4, 5])
        self.assertEqual(spin["winner_index"], 1)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 0)  # nothing applied before commit

        committed = self.client.post("/api/spin/commit", json={"token": spin["token"]})
        self.assertEqual(committed.status_code, 200, committed.text)
        body = committed.json()
        self.assertEqual(body["total_spins"], 10)
        self.assertEqual([v["count"] for v in body["variables"]], [4, 6])

        state = self.server_state()
        self.assertEqual(state.variables[0].history_x, list(range(1, 11)))
        self.assertEqual(state.variables[1].history_x, list(range(1, 11)))
        c0 = c1 = 0
        for step, idx in enumerate(outcomes, start=1):
            c0 += 1 if idx == 0 else 0
            c1 += 1 if idx == 1 else 0
            self.assertAlmostEqual(state.variables[0].history[step - 1], c0 / step, places=15)
            self.assertAlmostEqual(state.variables[1].history[step - 1], c1 / step, places=15)

        conv = body["convergence"]
        self.assertEqual(conv["mode"], "standard")
        self.assertEqual(conv["x"], list(range(1, 11)))  # all points recorded, not only the final one
        self.assertEqual(len(conv["series"]), 2)
        self.assertAlmostEqual(conv["series"][0]["y"][-1], 40.0, places=12)
        reloaded = self.client.get("/api/state").json()["convergence"]
        self.assertEqual(reloaded["x"], list(range(1, 11)))

    def test_spin_with_outcomes_records_checkpoints_for_large_batch(self):
        self.load_ab()
        outcomes = random.Random(11).choices([0, 1], weights=[1, 3], k=1000)
        response = self.client.post("/api/spin", json={"n": 1000, "outcomes": outcomes})
        self.assertEqual(response.status_code, 200, response.text)
        committed = self.client.post("/api/spin/commit", json={"token": response.json()["token"]})
        self.assertEqual(committed.status_code, 200, committed.text)
        state = self.server_state()
        v0 = state.variables[0]
        self.assertEqual(sum(v.count for v in state.variables), 1000)
        self.assertEqual(len(v0.history), 334)  # 333 checkpoints (every 3rd of 999) + the final point
        self.assertEqual(len(v0.history), len(v0.history_x))
        self.assertEqual(v0.history_x[:3], [3, 6, 9])
        self.assertEqual(v0.history_x[-1], 1000)
        self.assertAlmostEqual(v0.history[-1], v0.count / 1000, places=15)
        conv = committed.json()["convergence"]
        self.assertLessEqual(len(conv["x"]), engine.MAX_PLOT_POINTS)
        self.assertGreater(len(conv["x"]), 1)
        self.assertEqual(conv["x"][-1], 1000)

    def test_spin_with_outcomes_validation(self):
        self.load_ab()
        cases = (
            ("length short", {"n": 2, "outcomes": [0]}),
            ("length long", {"n": 2, "outcomes": [0, 1, 0]}),
            ("both contracts", {"n": 2, "outcomes": [0, 1], "added_counts": [1, 0], "winner_index": 0}),
            ("bool entry", {"n": 2, "outcomes": [0, True]}),
            ("string entry", {"n": 2, "outcomes": [0, "1"]}),
            ("float entry", {"n": 2, "outcomes": [0, 1.5]}),
            ("out of range", {"n": 2, "outcomes": [0, 2]}),
            ("negative index", {"n": 2, "outcomes": [-1, 0]}),
            ("not a list", {"n": 2, "outcomes": "01"}),
            ("legacy winner only", {"n": 2, "winner_index": 0}),
        )
        for label, payload in cases:
            with self.subTest(case=label):
                before = self.client.get("/api/state").json()
                pending = self.server_state().pending
                r = self.client.post("/api/spin", json=payload)
                self.assertEqual(r.status_code, 400, r.text)
                self.assertEqual(self.client.get("/api/state").json(), before)
                self.assertEqual(self.server_state().pending, pending)

        self.client.post("/api/variables", json={"variables": [
            {"name": "A", "weight": 1}, {"name": "B", "weight": 0},
        ]})
        before = self.client.get("/api/state").json()
        r = self.client.post("/api/spin", json={"n": 2, "outcomes": [0, 1]})
        self.assertEqual(r.status_code, 400, r.text)
        self.assertEqual(self.client.get("/api/state").json(), before)
        self.assertIsNone(self.server_state().pending)

        ok = self.client.post("/api/spin", json={"n": 2, "outcomes": [0, 0]})
        self.assertEqual(ok.status_code, 200, ok.text)

    def test_batch_rejects_bad_input(self):
        r = self.client.post("/api/batch", json={"trials": 1, "spins_per_trial": 10})
        self.assertEqual(r.status_code, 400)  # no variables yet
        self.load_ab()
        for payload in (
            {"trials": 0, "spins_per_trial": 10},
            {"trials": 51, "spins_per_trial": 10},
            {"trials": 1, "spins_per_trial": 0},
            {"trials": 1, "spins_per_trial": 100001},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(self.client.post("/api/batch", json=payload).status_code, 400)

    def test_two_clients_do_not_share_state(self):
        other = TestClient(web_app.app, headers={"X-Session-Id": "test-b"})
        self.load_ab()
        xyz = {"variables": [{"name": "X", "weight": 1}, {"name": "Y", "weight": 1}, {"name": "Z", "weight": 2}]}
        self.assertEqual(other.post("/api/variables", json=xyz).status_code, 200)
        self.assertEqual([v["name"] for v in self.client.get("/api/state").json()["variables"]], ["A", "B"])
        self.assertEqual([v["name"] for v in other.get("/api/state").json()["variables"]], ["X", "Y", "Z"])

        spin_a = self.client.post("/api/spin", json={"n": 100, "seed": 1}).json()
        spin_b = other.post("/api/spin", json={"n": 30, "seed": 2}).json()
        self.assertNotEqual(spin_a["token"], spin_b["token"])
        self.assertEqual(self.server_state("test-a").pending[0], spin_a["token"])
        self.assertEqual(self.server_state("test-b").pending[0], spin_b["token"])

        # a token only commits in the session that issued it, and a failed commit leaves the other pending spin alone
        self.assertEqual(other.post("/api/spin/commit", json={"token": spin_a["token"]}).status_code, 409)
        self.assertIsNotNone(self.server_state("test-b").pending)
        self.assertEqual(self.client.post("/api/spin/commit", json={"token": spin_a["token"]}).json()["total_spins"], 100)
        self.assertEqual(other.get("/api/state").json()["total_spins"], 0)
        self.assertEqual(other.post("/api/spin/commit", json={"token": spin_b["token"]}).json()["total_spins"], 30)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 100)

        # reset / selection in one session never touch the other
        self.assertEqual(other.post("/api/reset").json()["total_spins"], 0)
        self.assertEqual(self.client.get("/api/state").json()["total_spins"], 100)
        self.assertEqual(self.client.post("/api/selected", json={"name": "B"}).status_code, 200)
        self.assertIsNone(self.server_state("test-b").selected)

    def test_huge_integer_values_are_rejected_without_server_error(self):
        self.load_ab()
        huge = 10 ** 400
        cases = (
            ("set variables", "post", "/api/variables", {"variables": [{"name": "A", "weight": 1, "value": huge}]}),
            ("add variable", "post", "/api/variables/add", {"name": "C", "weight": 1, "value": huge}),
            ("update value", "put", "/api/variables/A/value", {"value": huge}),
        )
        for label, method, path, payload in cases:
            with self.subTest(case=label):
                r = getattr(self.client, method)(path, json=payload)
                self.assertEqual(r.status_code, 400, r.text)
        state = self.client.get("/api/state").json()
        self.assertEqual([v["name"] for v in state["variables"]], ["A", "B"])
        self.assertEqual([v["value"] for v in state["variables"]], [None, None])

    def test_boolean_inputs_are_rejected(self):
        self.load_ab()
        cases = (
            ("weight", "put", "/api/variables/A", {"weight": True}),
            ("spin n", "post", "/api/spin", {"n": True}),
            ("spin seed", "post", "/api/spin", {"n": 5, "seed": True}),
            ("spin winner_index", "post", "/api/spin", {"n": 2, "added_counts": [1, 0], "winner_index": True}),
            ("generate k", "post", "/api/generate", {"k": True}),
            ("batch trials", "post", "/api/batch", {"trials": True, "spins_per_trial": 2}),
            ("batch spins", "post", "/api/batch", {"trials": 1, "spins_per_trial": True}),
        )
        for label, method, path, payload in cases:
            with self.subTest(case=label):
                r = getattr(self.client, method)(path, json=payload)
                self.assertEqual(r.status_code, 400, r.text)
        state = self.client.get("/api/state").json()
        self.assertEqual([v["name"] for v in state["variables"]], ["A", "B"])
        self.assertEqual([v["weight"] for v in state["variables"]], [1.0, 3.0])
        self.assertIsNone(self.server_state().pending)

    def test_cookie_session_when_no_header(self):
        c1, c2 = TestClient(web_app.app), TestClient(web_app.app)
        r = c1.post("/api/variables", json=self.AB)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertIn("httponly", r.headers["set-cookie"].lower())
        self.assertIn(c1.cookies.get("lln_session"), web_app.SESSIONS)
        self.assertEqual(len(c1.get("/api/state").json()["variables"]), 2)  # cookie reused, no new session
        self.assertEqual(c2.get("/api/state").json()["variables"], [])
        self.assertEqual(len(web_app.SESSIONS), 2)

    def test_invalid_session_header_is_not_used_as_a_key(self):
        c = TestClient(web_app.app, headers={"X-Session-Id": "bad id!"})
        self.assertEqual(c.get("/api/state").status_code, 200)
        self.assertNotIn("bad id!", web_app.SESSIONS)
        self.assertEqual(len(web_app.SESSIONS), 1)

    def test_session_store_evicts_idle_and_least_recently_used(self):
        def hit(sid):
            TestClient(web_app.app, headers={"X-Session-Id": sid}).get("/api/state")

        saved, web_app.MAX_SESSIONS = web_app.MAX_SESSIONS, 2
        try:
            for sid in ("s1", "s2", "s1", "s3"):
                hit(sid)
            self.assertEqual(list(web_app.SESSIONS), ["s1", "s3"])  # s2 was least recently used
        finally:
            web_app.MAX_SESSIONS = saved
        web_app.SESSIONS["s1"].last_seen -= 2 * web_app.SESSION_TTL_SECONDS
        hit("s4")
        self.assertNotIn("s1", web_app.SESSIONS)
        self.assertIn("s3", web_app.SESSIONS)


if __name__ == "__main__":
    unittest.main()
