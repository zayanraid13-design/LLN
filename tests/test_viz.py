# tests/test_viz.py
"""Unit tests for viz.py (standard-library unittest; matplotlib forced to the Agg backend)."""

import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

try:
    import matplotlib

    matplotlib.use("Agg", force=True)  # must happen before viz (and pyplot) are imported
    HAVE_MPL = True
except ImportError:
    HAVE_MPL = False

import engine

if HAVE_MPL:
    import matplotlib.pyplot as plt
    from matplotlib.figure import Figure

    import viz

SKIP_REASON = "matplotlib is not installed"
CHART_FILES = ("pie_counts.png", "bar_experimental_vs_theoretical.png", "convergence.png", "sample_mean.png")


def make_vars(k, weights=None):
    weights = weights if weights is not None else [1] * k
    return engine.create_variables([{"name": f"V{i}", "weight": w} for i, w in enumerate(weights)])


def simulated(k, n=200, seed=7):
    variables = make_vars(k)
    engine.run_simulation(variables, n, seed)
    return variables


def texts(ax):
    return [t.get_text() for t in ax.texts]


def legend_labels(ax):
    return [t.get_text() for t in ax.get_legend().get_texts()]


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class VizTestCase(unittest.TestCase):
    def setUp(self):
        plt.close("all")
        self.addCleanup(plt.close, "all")

    def enter_temp_cwd(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        old = os.getcwd()
        os.chdir(tmp.name)
        self.addCleanup(os.chdir, old)
        return tmp.name


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestResolveSelected(VizTestCase):
    def test_finds_name(self):
        self.assertEqual(viz.resolve_selected(make_vars(4), "V2"), 2)

    def test_none_falls_back_to_first(self):
        self.assertEqual(viz.resolve_selected(make_vars(4), None), 0)

    def test_unknown_name_falls_back_to_first(self):
        self.assertEqual(viz.resolve_selected(make_vars(4), "nope"), 0)

    def test_empty_list_returns_zero(self):
        self.assertEqual(viz.resolve_selected([], "V1"), 0)


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestBandBounds(VizTestCase):
    def test_delegates_to_engine(self):
        for p, n in ((0.5, 10), (0.01, 100), (0.2, 1000), (0.99, 20)):
            with self.subTest(p=p, n=n):
                self.assertEqual(viz.band_bounds(p, n), engine.calculate_confidence_band(p, n))

    def test_non_positive_n_gives_full_range(self):
        self.assertEqual(viz.band_bounds(0.5, 0), (0.0, 1.0))
        self.assertEqual(viz.band_bounds(0.5, -3), (0.0, 1.0))

    def test_zero_probability(self):
        self.assertEqual(viz.band_bounds(0.0, 10), (0.0, 0.0))


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestPieChart(VizTestCase):
    def test_no_spins_shows_message(self):
        fig = viz.create_pie_chart(make_vars(2))
        ax = fig.axes[0]
        self.assertIn("No spins yet", texts(ax))
        self.assertEqual(ax.get_title(), "Final Counts")

    def test_with_spins_has_one_wedge_per_nonzero_count(self):
        variables = simulated(3, n=100)
        fig = viz.create_pie_chart(variables)
        ax = fig.axes[0]
        self.assertEqual(len(ax.patches), sum(1 for v in variables if v.count > 0))
        self.assertEqual(ax.get_title(), "Final Counts (100 spins)")
        self.assertFalse(any("Labels hidden" in t for t in texts(ax)))

    def test_many_variables_hides_labels(self):
        variables = simulated(13, n=300)
        self.assertGreater(len(variables), viz.LABEL_LIMIT)
        fig = viz.create_pie_chart(variables)
        self.assertIn("Labels hidden (13 variables > 12)", texts(fig.axes[0]))


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestBarChart(VizTestCase):
    def test_no_variables_shows_message(self):
        fig = viz.create_bar_chart([])
        ax = fig.axes[0]
        self.assertIn("No variables", texts(ax))
        self.assertEqual(ax.get_title(), "Experimental % vs Theoretical %")

    def test_labelled_bars(self):
        variables = simulated(3, n=200)
        fig = viz.create_bar_chart(variables)
        ax = fig.axes[0]
        self.assertEqual(len(ax.patches), 6)
        self.assertEqual(ax.get_title(), "Experimental % vs Theoretical % (200 spins)")
        self.assertEqual(legend_labels(ax), ["Experimental %", "Theoretical %"])
        self.assertEqual(ax.get_ylabel(), "Percent (%)")
        self.assertEqual([t.get_text() for t in ax.get_xticklabels()], ["V0", "V1", "V2"])

    def test_many_variables_hides_tick_labels(self):
        variables = simulated(13, n=300)
        fig = viz.create_bar_chart(variables)
        ax = fig.axes[0]
        self.assertEqual(len(list(ax.get_xticks())), 0)
        self.assertEqual(ax.get_xlabel(), "13 variables (labels hidden)")
        self.assertEqual(len(ax.patches), 26)


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestConvergencePlot(VizTestCase):
    def test_no_history_shows_message(self):
        for variables in (make_vars(3), []):
            with self.subTest(count=len(variables)):
                fig = viz.create_convergence_plot(variables)
                ax = fig.axes[0]
                self.assertIn("No history yet", texts(ax))
                self.assertEqual(ax.get_title(), "Convergence")

    def test_standard_style_for_1_to_5_variables(self):
        for k in (1, 3, 5):
            with self.subTest(k=k):
                fig = viz.create_convergence_plot(simulated(k))
                ax = fig.axes[0]
                self.assertTrue(ax.get_title().startswith("Convergence ("))
                self.assertEqual(len(ax.lines), 2 * k)  # k experimental lines + k dashed theoretical lines
                labels = legend_labels(ax)
                self.assertEqual(labels[:k], [f"V{i}" for i in range(k)])
                self.assertEqual(labels[k:], ["Experimental", "Theoretical"])
                self.assertEqual(ax.get_xlabel(), "Spins")
                self.assertEqual(ax.get_ylabel(), "Cumulative experimental %")

    def test_muted_style_for_6_to_9_variables(self):
        for k in (6, 9):
            with self.subTest(k=k):
                fig = viz.create_convergence_plot(simulated(k), "V2")
                ax = fig.axes[0]
                self.assertTrue(ax.get_title().startswith("Convergence: V2 highlighted ("))
                self.assertEqual(len(ax.lines), k + 1)  # k-1 muted + 1 highlighted + 1 theoretical line
                self.assertEqual(
                    legend_labels(ax),
                    ["V2 (experimental)", "V2 (theoretical)", "Other variables"],
                )

    def test_muted_style_falls_back_to_first_variable(self):
        for selected in (None, "does-not-exist"):
            with self.subTest(selected=selected):
                fig = viz.create_convergence_plot(simulated(7), selected)
                self.assertTrue(fig.axes[0].get_title().startswith("Convergence: V0 highlighted ("))

    def test_band_style_for_more_than_9_variables(self):
        for k in (10, 13):
            with self.subTest(k=k):
                fig = viz.create_convergence_plot(simulated(k, n=500), "V3")
                ax = fig.axes[0]
                self.assertTrue(ax.get_title().startswith("Sampling band: V3 ("))
                self.assertEqual(len(ax.lines), 2)  # cumulative experimental line + theoretical line
                self.assertEqual(len(ax.collections), 1)  # shaded 95% band
                self.assertEqual(legend_labels(ax)[1], f"Theoretical (P) = {100.0 / k:.2f}%")
                self.assertEqual(ax.get_ylim()[0], 0)


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestBuildFigures(VizTestCase):
    def test_returns_four_figures_including_sample_mean(self):
        figures = viz.build_figures(simulated(10), "V1")
        self.assertEqual(len(figures), 4)
        for fig in figures:
            self.assertIsInstance(fig, Figure)

    def test_sample_mean_plot_includes_theory_and_band(self):
        variables = engine.create_variables([
            {"name": "Low", "weight": 1, "value": 0},
            {"name": "High", "weight": 1, "value": 2},
        ])
        engine.run_simulation(variables, 100, 7)
        ax = viz.create_mean_plot(variables).axes[0]
        self.assertEqual(ax.get_ylabel(), "Cumulative sample mean")
        self.assertTrue(any("Theoretical E[X] = 1" in label for label in legend_labels(ax)))
        self.assertTrue(any("1.96" in label for label in legend_labels(ax)))

    def test_failure_closes_already_created_figures(self):
        with mock.patch.object(viz, "create_bar_chart", side_effect=RuntimeError("boom")):
            with self.assertRaises(RuntimeError):
                viz.build_figures(simulated(3))
        self.assertEqual(plt.get_fignums(), [])

    def test_sample_mean_matches_true_sample_mean(self):
        variables = engine.create_variables([
            {"name": "Low", "weight": 1, "value": 0},
            {"name": "High", "weight": 1, "value": 2},
        ])
        engine.run_simulation(variables, 100, 7)
        true_mean = sum(v.count * v.value for v in variables) / sum(v.count for v in variables)
        ax = viz.create_mean_plot(variables).axes[0]
        xs = list(ax.lines[0].get_xdata())
        ys = list(ax.lines[0].get_ydata())
        self.assertEqual(xs[-1], 100)
        self.assertAlmostEqual(ys[-1], true_mean, places=12)
        self.assertTrue(all(0.0 <= y <= 2.0 for y in ys))

    def test_sample_mean_uses_frontend_value_inference_for_blank_values(self):
        variables = engine.create_variables([
            {"name": "Heads", "weight": 1},
            {"name": "Tails", "weight": 1},
        ])
        engine.run_simulation(variables, 100, 7)
        true_mean = variables[0].count / 100
        ax = viz.create_mean_plot(variables).axes[0]
        self.assertIn("Theoretical E[X] = 0.5", legend_labels(ax))
        ys = list(ax.lines[0].get_ydata())
        self.assertAlmostEqual(ys[-1], true_mean, places=12)
        self.assertTrue(all(0.0 <= y <= 1.0 for y in ys))

    def test_mean_plot_guards_overflowing_weights_and_values(self):
        heavy = engine.create_variables([
            {"name": "A", "weight": 1e308, "value": 1},
            {"name": "B", "weight": 1e308, "value": 2},
        ])
        heavy[0].count, heavy[1].count = 1, 1
        heavy[0].history, heavy[0].history_x = [0.5], [2]
        heavy[1].history, heavy[1].history_x = [0.5], [2]
        ax = viz.create_mean_plot(heavy).axes[0]
        self.assertIn("No positive weights", texts(ax))
        self.assertEqual(ax.get_title(), "Sample Mean")

        huge_values = engine.create_variables([
            {"name": "A", "weight": 1, "value": 1e308},
            {"name": "B", "weight": 1, "value": -1e308},
        ])
        huge_values[0].count, huge_values[1].count = 1, 1
        huge_values[0].history, huge_values[0].history_x = [0.5], [2]
        huge_values[1].history, huge_values[1].history_x = [0.5], [2]
        ax = viz.create_mean_plot(huge_values).axes[0]
        self.assertIn("Invalid values", texts(ax))
        self.assertEqual(ax.get_title(), "Sample Mean")


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestSaveCharts(VizTestCase):
    def setUp(self):
        super().setUp()
        self.tmp = self.enter_temp_cwd()
        self.variables = simulated(3)

    def assert_inside(self, path, root):
        real_root = os.path.realpath(root)
        real_path = os.path.realpath(path)
        self.assertEqual(os.path.commonpath([real_root, real_path]), real_root)

    def test_saves_three_pngs_in_relative_dir(self):
        paths = viz.save_charts(self.variables, os.path.join("out", "charts"))
        self.assertEqual([os.path.basename(p) for p in paths], list(CHART_FILES))
        for path in paths:
            self.assertTrue(os.path.isfile(path))
            self.assertGreater(os.path.getsize(path), 0)
            self.assert_inside(path, self.tmp)
        self.assertEqual(plt.get_fignums(), [])

    def test_blank_directory_uses_default_folder(self):
        paths = viz.save_charts(self.variables, "   ")
        for path in paths:
            self.assertEqual(os.path.basename(os.path.dirname(path)), viz.FALLBACK_DIR)
            self.assertTrue(os.path.isfile(path))

    def test_base_dir_is_respected(self):
        base = Path(self.tmp) / "base"
        base.mkdir()
        paths = viz.save_charts(self.variables, "sub/dir", base_dir=base)
        for path in paths:
            self.assertTrue(os.path.isfile(path))
            self.assert_inside(path, base)

    def test_rejects_parent_segments(self):
        for bad in ("..", "../out", "a/../b"):
            with self.subTest(directory=bad):
                with self.assertRaisesRegex(ValueError, r"'\.\.'"):
                    viz.save_charts(self.variables, bad)
        self.assertEqual(os.listdir(self.tmp), [])

    def test_rejects_null_bytes(self):
        with self.assertRaisesRegex(ValueError, "null bytes"):
            viz.save_charts(self.variables, "bad\x00dir")
        self.assertEqual(os.listdir(self.tmp), [])

    def test_rejects_absolute_path_without_base_dir(self):
        absolute = os.path.abspath(os.path.join(self.tmp, "abs_target"))
        with self.assertRaisesRegex(ValueError, "Absolute directories"):
            viz.save_charts(self.variables, absolute)
        self.assertFalse(os.path.exists(absolute))

    def test_rejects_absolute_path_outside_base_dir(self):
        base = Path(self.tmp) / "base"
        base.mkdir()
        outside = os.path.abspath(os.path.join(self.tmp, "elsewhere"))
        with self.assertRaisesRegex(ValueError, "escapes the allowed base directory"):
            viz.save_charts(self.variables, outside, base_dir=base)
        self.assertFalse(os.path.exists(outside))

    def test_requires_variables_and_spins(self):
        with self.assertRaisesRegex(ValueError, "No variables defined"):
            viz.save_charts([])
        with self.assertRaisesRegex(ValueError, "No spins have been run"):
            viz.save_charts(make_vars(3))


@unittest.skipUnless(HAVE_MPL, SKIP_REASON)
class TestShowCharts(VizTestCase):
    def test_is_interactive_backend(self):
        for backend, expected in (
            ("agg", False),
            ("Agg", False),
            ("module://matplotlib_inline.backend_inline", False),
            ("TkAgg", True),
        ):
            with self.subTest(backend=backend):
                with mock.patch.object(viz.matplotlib, "get_backend", return_value=backend):
                    self.assertEqual(viz.is_interactive_backend(), expected)

    def test_non_interactive_backend_saves_png_files(self):
        tmp = self.enter_temp_cwd()
        variables = simulated(3)
        self.assertFalse(viz.is_interactive_backend())
        with mock.patch("sys.stdout", new_callable=io.StringIO) as out, mock.patch.object(viz.plt, "show") as show:
            result = viz.show_charts(variables, None, fallback_dir="fallback_charts")
        self.assertTrue(result)
        show.assert_not_called()
        printed = out.getvalue()
        self.assertIn("cannot open windows; saving PNG files instead.", printed)
        self.assertIn("Saved:", printed)
        for name in CHART_FILES:
            self.assertTrue(os.path.isfile(os.path.join(tmp, "fallback_charts", name)))
        self.assertEqual(plt.get_fignums(), [])

    def test_empty_states_print_message_and_return_false(self):
        tmp = self.enter_temp_cwd()
        for variables, message in (
            ([], "No variables defined."),
            (make_vars(3), "No spins have been run yet."),
        ):
            with self.subTest(message=message):
                with mock.patch("sys.stdout", new_callable=io.StringIO) as out:
                    result = viz.show_charts(variables)
                self.assertFalse(result)
                self.assertIn(message, out.getvalue())
        self.assertEqual(os.listdir(tmp), [])


if __name__ == "__main__":
    unittest.main()
