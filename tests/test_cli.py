# tests/test_cli.py
"""Unit tests for the helpers in main.py (standard-library unittest, input()/stdout mocked)."""

import io
import os
import sys
import unittest
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

os.environ.setdefault("MPLBACKEND", "Agg")  # main.py imports viz, which imports matplotlib

import engine
import main


def call(func, *args, inputs=(), **kwargs):
    """Call func with builtins.input and sys.stdout mocked; return (result, printed_text, input_mock)."""
    with mock.patch("builtins.input", side_effect=list(inputs)) as fake_input:
        with mock.patch("sys.stdout", new_callable=io.StringIO) as out:
            result = func(*args, **kwargs)
    return result, out.getvalue(), fake_input


def make_vars(k):
    return engine.create_variables([{"name": f"V{i}", "weight": 1} for i in range(k)])


def simulated(k, n=100, seed=3):
    variables = make_vars(k)
    engine.run_simulation(variables, n, seed)
    return variables


class TestAutoGenerate(unittest.TestCase):
    def test_rejects_k_above_limit_before_building_config(self):
        for raw in (str(engine.MAX_VARIABLES + 1), "999999999999"):
            with self.subTest(raw=raw):
                result, out, _ = call(main.auto_generate, inputs=[raw])
                self.assertIsNone(result)
                self.assertIn(f"Value must not exceed {engine.MAX_VARIABLES}.", out)

    def test_boundary_k_is_accepted(self):
        result, out, _ = call(main.auto_generate, inputs=[str(engine.MAX_VARIABLES)])
        self.assertEqual(len(result), engine.MAX_VARIABLES)
        self.assertEqual(out, "")


class TestChooseN(unittest.TestCase):
    def test_custom_n_respects_engine_max(self):
        result, out, _ = call(main.choose_n, inputs=["5", str(engine.MAX_N + 1)])
        self.assertIsNone(result)
        self.assertIn(f"Value must not exceed {engine.MAX_N}.", out)
        result, _, _ = call(main.choose_n, inputs=["5", "100"])
        self.assertEqual(result, 100)

    def test_preset_choices(self):
        self.assertEqual(call(main.choose_n, inputs=["1"])[0], 10)
        self.assertEqual(call(main.choose_n, inputs=["4"])[0], 100000)
        result, out, _ = call(main.choose_n, inputs=["9"])
        self.assertIsNone(result)
        self.assertIn("Invalid choice.", out)


class TestNormalizeChoice(unittest.TestCase):
    def test_trims_whitespace_and_trailing_dot_or_paren(self):
        for raw, expected in (
            ("7", "7"),
            (" 7 ", "7"),
            ("7.", "7"),
            ("7)", "7"),
            (" 10. ", "10"),
            ("7 .", "7"),
            ("7.)", "7"),
            ("", ""),
            ("   ", ""),
            ("abc", "abc"),
        ):
            with self.subTest(raw=raw):
                self.assertEqual(main.normalize_choice(raw), expected)


class TestPromptInt(unittest.TestCase):
    def test_valid_numbers(self):
        for raw, expected in (("5", 5), (" 1,000 ", 1000), ("1_000", 1000)):
            with self.subTest(raw=raw):
                result, out, _ = call(main.prompt_int, "N: ", inputs=[raw])
                self.assertEqual(result, expected)
                self.assertEqual(out, "")

    def test_passes_message_to_input(self):
        _, _, fake_input = call(main.prompt_int, "How many? ", inputs=["3"])
        fake_input.assert_called_once_with("How many? ")

    def test_invalid_number(self):
        for raw in ("abc", "2.5", ""):
            with self.subTest(raw=raw):
                result, out, _ = call(main.prompt_int, "N: ", inputs=[raw])
                self.assertIsNone(result)
                self.assertIn("Invalid number.", out)

    def test_below_minimum(self):
        for raw in ("0", "-3"):
            with self.subTest(raw=raw):
                result, out, _ = call(main.prompt_int, "N: ", inputs=[raw])
                self.assertIsNone(result)
                self.assertIn("Value must be at least 1.", out)

    def test_custom_minimum(self):
        result, _, _ = call(main.prompt_int, "N: ", inputs=["0"], minimum=0)
        self.assertEqual(result, 0)
        result, out, _ = call(main.prompt_int, "N: ", inputs=["4"], minimum=5)
        self.assertIsNone(result)
        self.assertIn("Value must be at least 5.", out)

    def test_maximum(self):
        result, out, _ = call(main.prompt_int, "N: ", inputs=["11"], maximum=10)
        self.assertIsNone(result)
        self.assertIn("Value must not exceed 10.", out)
        result, out, _ = call(main.prompt_int, "N: ", inputs=["10"], maximum=10)
        self.assertEqual(result, 10)
        self.assertEqual(out, "")


class TestPromptFloat(unittest.TestCase):
    def test_valid_numbers(self):
        for raw, expected in (("2.5", 2.5), ("0", 0.0), (" 10 ", 10.0)):
            with self.subTest(raw=raw):
                result, _, _ = call(main.prompt_float, "W: ", inputs=[raw])
                self.assertEqual(result, expected)

    def test_invalid_text(self):
        result, out, _ = call(main.prompt_float, "W: ", inputs=["abc"])
        self.assertIsNone(result)
        self.assertIn("Invalid number.", out)

    def test_negative_or_non_finite(self):
        for raw in ("-1", "inf", "nan"):
            with self.subTest(raw=raw):
                result, out, _ = call(main.prompt_float, "W: ", inputs=[raw])
                self.assertIsNone(result)
                self.assertIn("Weight must be a non-negative finite number.", out)


class TestBuildWheelCells(unittest.TestCase):
    def setUp(self):
        self.slices = engine.calculate_slices(make_vars(2))

    def test_labelled_cells_use_slice_symbols(self):
        cells = main.build_wheel_cells(self.slices, True)
        self.assertEqual(len(cells), main.WHEEL_WIDTH)
        self.assertEqual(cells, ["1"] * 36 + ["2"] * 36)

    def test_unlabelled_cells_alternate_fill(self):
        cells = main.build_wheel_cells(self.slices, False)
        self.assertEqual(cells, ["#"] * 36 + ["."] * 36)

    def test_custom_width(self):
        self.assertEqual(len(main.build_wheel_cells(self.slices, True, width=10)), 10)

    def test_no_slices_gives_question_marks(self):
        self.assertEqual(main.build_wheel_cells([], True, width=5), ["?"] * 5)

    def test_symbol_overflow_gives_question_mark(self):
        big = [engine.Slice(index=len(main.SYMBOLS), name="x", weight=1.0, start=0.0, end=360.0)]
        self.assertEqual(main.build_wheel_cells(big, True, width=4), ["?"] * 4)

    def test_print_wheel_legend_overflow_uses_question_mark(self):
        count = len(main.SYMBOLS) + 1
        slices = engine.calculate_slices(make_vars(count))
        _, out, _ = call(main.print_wheel_legend, slices, True)
        self.assertIn("[?]", out)
        self.assertEqual(out.count("weight 1"), count)


class TestRenderFrame(unittest.TestCase):
    def setUp(self):
        self.slices = engine.calculate_slices(make_vars(2))
        self.cells = ["-"] * main.WHEEL_WIDTH

    def test_pointer_at_zero_with_label(self):
        frame = main.render_frame(self.cells, self.slices, 0.0, True)
        expected = "|@" + "-" * 71 + "|" + f" {0.0:6.1f} deg  " + f"{'V0':<20}"
        self.assertEqual(frame, expected)

    def test_pointer_position_and_label_follow_angle(self):
        frame = main.render_frame(self.cells, self.slices, 270.0, True)
        self.assertEqual(frame.count("@"), 1)
        self.assertEqual(frame.index("@"), 1 + 54)
        self.assertIn("270.0 deg", frame)
        self.assertTrue(frame.rstrip().endswith("V1"))

    def test_angle_wraps_modulo_360(self):
        frame = main.render_frame(self.cells, self.slices, 450.0, True)
        self.assertEqual(frame.index("@"), 1 + 18)
        self.assertIn("  90.0 deg", frame)

    def test_last_cell_for_angle_just_below_360(self):
        frame = main.render_frame(self.cells, self.slices, 359.99, True)
        self.assertEqual(frame.index("@"), 1 + 71)

    def test_hidden_labels_leave_label_blank(self):
        frame = main.render_frame(self.cells, self.slices, 0.0, False)
        self.assertEqual(frame, "|@" + "-" * 71 + "|" + f" {0.0:6.1f} deg  " + " " * 20)

    def test_label_truncated_to_20_characters(self):
        long_slices = engine.calculate_slices(
            engine.create_variables([{"name": "x" * 25, "weight": 1}])
        )
        frame = main.render_frame(self.cells, long_slices, 10.0, True)
        self.assertTrue(frame.rstrip().endswith("x" * 20))
        self.assertNotIn("x" * 21, frame)


class TestLoadVariables(unittest.TestCase):
    def test_valid_config(self):
        result, out, _ = call(main.load_variables, [{"name": "A", "weight": 1}, {"name": "B", "weight": 2}])
        self.assertEqual([v.name for v in result], ["A", "B"])
        self.assertEqual(out, "")

    def test_empty_name_prints_error_and_returns_none(self):
        result, out, _ = call(main.load_variables, [{"name": "", "weight": 1}])
        self.assertIsNone(result)
        self.assertIn("Error: Variable name must not be empty.", out)

    def test_duplicate_name_prints_error_and_returns_none(self):
        result, out, _ = call(main.load_variables, [{"name": "A", "weight": 1}, {"name": "A", "weight": 1}])
        self.assertIsNone(result)
        self.assertIn("Error: Duplicate variable name: 'A'.", out)


class TestShowTable(unittest.TestCase):
    def test_empty(self):
        _, out, _ = call(main.show_table, [])
        self.assertIn("No variables defined yet.", out)
        self.assertNotIn("Total spins", out)

    def test_populated_without_spins(self):
        _, out, _ = call(main.show_table, make_vars(3))
        self.assertIn("Name", out)
        self.assertIn("Total spins: 0", out)
        self.assertIn("No spins have been run yet, so all counts are zero.", out)

    def test_populated_with_spins(self):
        _, out, _ = call(main.show_table, simulated(3, n=100))
        self.assertIn("Total spins: 100", out)
        self.assertNotIn("No spins have been run yet", out)
        for name in ("V0", "V1", "V2"):
            self.assertIn(name, out)

    def test_blind_table_hides_theoretical_odds(self):
        _, out, _ = call(main.print_table, make_vars(2), reveal=False)
        self.assertNotIn("Theory %", out)
        self.assertNotIn("95% Band", out)


class TestShowHistorySummary(unittest.TestCase):
    def test_empty_states(self):
        _, out, _ = call(main.show_history_summary, [])
        self.assertIn("No variables defined yet.", out)
        _, out, _ = call(main.show_history_summary, make_vars(3))
        self.assertIn("No history yet: no spins have been run.", out)

    def test_up_to_nine_variables_lists_every_variable(self):
        for k in (3, 9):
            with self.subTest(k=k):
                variables = simulated(k, n=100)
                _, out, fake_input = call(main.show_history_summary, variables)
                fake_input.assert_not_called()
                self.assertIn("Convergence (cumulative experimental % at 8 sampled points):", out)
                self.assertIn("  Spins: ", out)
                for v in variables:
                    self.assertIn(f"  {v.name} (theoretical {100.0 / k:.2f}%): ", out)
                self.assertNotIn("95% sampling band", out)
                self.assertNotIn("Showing 1 of", out)

    def test_more_than_nine_variables_shows_chosen_variable_with_band(self):
        variables = simulated(10, n=100)
        _, out, fake_input = call(main.show_history_summary, variables, inputs=["3"])
        self.assertEqual(fake_input.call_count, 1)
        self.assertIn("  V2 (theoretical 10.00%): ", out)
        self.assertNotIn("  V0 (theoretical", out)
        self.assertIn("95% sampling band", out)
        self.assertIn("(Showing 1 of 10 variables.)", out)

    def test_more_than_nine_variables_blank_choice_uses_first(self):
        _, out, _ = call(main.show_history_summary, simulated(10, n=100), inputs=[""])
        self.assertIn("  V0 (theoretical 10.00%): ", out)
        self.assertIn("(Showing 1 of 10 variables.)", out)


class TestBandPercent(unittest.TestCase):
    def test_scales_engine_band_to_percent(self):
        low, high = engine.calculate_confidence_band(0.1, 100)
        self.assertEqual(main.band_percent(0.1, 100), (low * 100.0, high * 100.0))


class TestRunSpins(unittest.TestCase):
    def test_simulation_cancellation_leaves_stats_unchanged(self):
        variables = main.load_variables(main.PRESETS["Fair Coin (50/50)"])
        before = [v.count for v in variables]
        with mock.patch.object(engine, "plan_simulation", side_effect=KeyboardInterrupt):
            _, out, _ = call(main.run_spins, variables, inputs=["1", "42"])
        self.assertIn("Simulation cancelled. Stats unchanged.", out)
        self.assertEqual([v.count for v in variables], before)

    def test_happy_path(self):
        variables = main.load_variables(main.PRESETS["Fair Coin (50/50)"])
        _, out, fake_input = call(main.run_spins, variables, inputs=["1", "42", "n"])
        self.assertEqual(sum(v.count for v in variables), 10)
        self.assertIn("Computed 9 outcome(s) in memory. Spinning for outcome 10...", out)
        self.assertIn("Winner:", out)
        self.assertIn("Ran 10 spins.", out)
        self.assertIn("Total spins: 10", out)
        self.assertEqual(fake_input.call_count, 3 if main.viz is not None else 2)

    def test_same_seed_gives_same_counts(self):
        counts = []
        for _ in range(2):
            variables = main.load_variables(main.PRESETS["Fair Coin (50/50)"])
            call(main.run_spins, variables, inputs=["2", "42", "n"])
            counts.append([v.count for v in variables])
        self.assertEqual(counts[0], counts[1])
        self.assertEqual(sum(counts[0]), 100)

    def test_cancellation_leaves_stats_unchanged(self):
        variables = main.load_variables(main.PRESETS["Fair Coin (50/50)"])
        with mock.patch.object(main, "animate_spin", side_effect=KeyboardInterrupt):
            _, out, fake_input = call(main.run_spins, variables, inputs=["1", "42"])
        self.assertIn("Spin cancelled. Stats unchanged.", out)
        self.assertNotIn("Ran ", out)
        self.assertEqual([v.count for v in variables], [0, 0])
        self.assertEqual(fake_input.call_count, 2)


class TestCliParityOptions(unittest.TestCase):
    def test_add_variable_accepts_numeric_value(self):
        variables = []
        call(main.add_variable, variables, inputs=["Score", "2", "3.5"])
        self.assertEqual(variables[0].value, 3.5)

    def test_blind_test_hides_odds_until_guess_then_reveals(self):
        variables = []
        with mock.patch.object(main.random, "choice", return_value="Fair Coin (50/50)"):
            _, out, _ = call(main.blind_test, variables, inputs=["Fair Coin (50/50)"])
        hidden, revealed = out.split("Preset: Fair Coin (50/50)", 1)
        self.assertNotIn("Theory %", hidden)
        self.assertIn("Theory %", revealed)


if __name__ == "__main__":
    unittest.main()
