# main.py
"""Interactive probability simulator, Stage 4 (convergence rules)."""

import math
import random
import sys
import time

import engine
from engine import Slice, Variable

try:
    import viz
    VIZ_ERROR: str | None = None
except ImportError as exc:
    viz = None  # type: ignore[assignment]
    VIZ_ERROR = str(exc)

PRESETS: dict[str, list[dict]] = {
    "Fair Coin (50/50)": [
        {"name": "Heads", "weight": 1},
        {"name": "Tails", "weight": 1},
    ],
    "Biased Coin (80/20)": [
        {"name": "Heads", "weight": 80},
        {"name": "Tails", "weight": 20},
    ],
    "Fair 6-Sided Die": [{"name": str(i), "weight": 1} for i in range(1, 7)],
}

RUN_OPTIONS = {"1": 10, "2": 100, "3": 10000, "4": 100000}
LABEL_LIMIT = 12
SYMBOLS = "123456789ABC"
WHEEL_WIDTH = 72
SELECT_THRESHOLD = 5
MUTED_MAX = 9
HISTORY_POINTS = 8
LIST_LIMIT = 30


def prompt_int(message: str, minimum: int = 1, maximum: int | None = None) -> int | None:
    """Prompt for an integer in [minimum, maximum]. Returns None if input is invalid."""
    raw = input(message).strip().replace(",", "").replace("_", "")
    try:
        value = int(raw)
    except ValueError:
        print("Invalid number.")
        return None
    if value < minimum:
        print(f"Value must be at least {minimum}.")
        return None
    if maximum is not None and value > maximum:
        print(f"Value must not exceed {maximum}.")
        return None
    return value


def prompt_float(message: str) -> float | None:
    """Prompt for a non-negative finite float. Returns None if input is invalid."""
    raw = input(message).strip()
    try:
        value = float(raw)
    except ValueError:
        print("Invalid number.")
        return None
    if not math.isfinite(value) or value < 0:
        print("Weight must be a non-negative finite number.")
        return None
    return value


def total_spins(variables: list[Variable]) -> int:
    return sum(v.count for v in variables)


def band_percent(p: float, n: int) -> tuple[float, float]:
    """95% sampling band around known theoretical p as percentages (see engine.calculate_confidence_band)."""
    low, high = engine.calculate_confidence_band(p, n)
    return (low * 100.0, high * 100.0)


def print_table(variables: list[Variable], reveal: bool = True) -> None:
    if not variables:
        print("\n(No variables defined.)")
        return

    probs = engine.calculate_probabilities(variables)
    total = total_spins(variables)
    name_width = max(len("Name"), max(len(v.name) for v in variables))

    header = (f"{'Name':<{name_width}}  {'Count':>10}  {'Exp. Fraction':>14}  {'Exp. %':>9}  "
              + (f"{'Theory %':>9}  {'95% Band (Exp. %)':>19}" if reveal else ""))
    print()
    print(header)
    print("-" * len(header))
    for v in variables:
        fraction = v.count / total if total > 0 else 0.0
        row = f"{v.name:<{name_width}}  {v.count:>10}  {fraction:>14.6f}  {fraction * 100:>8.3f}%"
        if reveal:
            low, high = engine.calculate_confidence_band(probs[v.name], total)
            band = f"{low * 100:6.2f}-{high * 100:6.2f}" if total > 0 else "n/a"
            row += f"  {probs[v.name] * 100:>8.3f}%  {band:>19}"
        print(row)
    print("-" * len(header))
    print(f"Total spins: {total}")


def show_table(variables: list[Variable]) -> None:
    """Menu option 7: always prints something clear, including for empty states."""
    if not variables:
        print("\nNo variables defined yet. Use option 1 (preset), 2 (auto-generate) or 3 (add variable) first.")
        return
    print_table(variables)
    if total_spins(variables) == 0:
        print("No spins have been run yet, so all counts are zero. Use option 5 to run spins.")


def load_variables(config: list[dict]) -> list[Variable] | None:
    try:
        return engine.create_variables(config)
    except ValueError as exc:
        print(f"Error: {exc}")
        return None


def choose_preset() -> list[Variable] | None:
    names = list(PRESETS)
    print("\nPresets:")
    for i, name in enumerate(names, 1):
        print(f"  {i}. {name}")
    choice = prompt_int("Choose preset: ")
    if choice is None:
        return None
    if choice > len(names):
        print("Invalid preset.")
        return None
    return load_variables(PRESETS[names[choice - 1]])


def auto_generate() -> list[Variable] | None:
    k = prompt_int(f"Number of variables K (1-{engine.MAX_VARIABLES}): ", maximum=engine.MAX_VARIABLES)
    if k is None:
        return None
    config = [{"name": f"Var {i}", "weight": 1} for i in range(1, k + 1)]
    return load_variables(config)


def add_variable(variables: list[Variable], value: float | None = None) -> None:
    if len(variables) >= engine.MAX_VARIABLES:
        print(f"At most {engine.MAX_VARIABLES} variables are supported.")
        return
    name = input("Variable name: ").strip()
    if not name:
        print("Name must not be empty.")
        return
    if any(v.name == name for v in variables):
        print(f"A variable named {name!r} already exists.")
        return
    weight = prompt_float("Weight (non-negative number): ")
    if weight is None:
        return
    if value is None:
        raw_value = input("Numeric value (blank to infer): ").strip()
        if raw_value:
            try:
                value = float(raw_value)
                if not math.isfinite(value):
                    raise ValueError
            except ValueError:
                print("Value must be a finite number.")
                return
    variables.append(Variable(name=name, weight=weight, value=value))
    engine.reset_variables(variables)
    print(f"Added {name!r}. Counts were reset because the variable set changed.")


def remove_variable(variables: list[Variable]) -> None:
    if not variables:
        print("No variables to remove.")
        return
    for i, v in enumerate(variables, 1):
        print(f"  {i}. {v.name} (weight {v.weight:g})")
    idx = prompt_int("Number to remove: ")
    if idx is None:
        return
    if idx > len(variables):
        print("Invalid number.")
        return
    removed = variables.pop(idx - 1)
    engine.reset_variables(variables)
    print(f"Removed {removed.name!r}. Counts were reset because the variable set changed.")


def build_wheel_cells(slices: list[Slice], show_labels: bool, width: int = WHEEL_WIDTH) -> list[str]:
    """Build one character per wheel cell. Labelled wheels use slice symbols; otherwise alternating fill."""
    cells: list[str] = []
    for c in range(width):
        angle = (c + 0.5) * 360.0 / width
        s = engine.slice_at_angle(slices, angle)
        if s is None:
            cells.append("?")
        elif show_labels:
            cells.append(SYMBOLS[s.index] if s.index < len(SYMBOLS) else "?")
        else:
            cells.append("#" if s.index % 2 == 0 else ".")
    return cells


def render_frame(
    cells: list[str],
    slices: list[Slice],
    angle: float,
    show_labels: bool,
) -> str:
    width = len(cells)
    pos = min(width - 1, int((angle % 360.0) / 360.0 * width))
    frame = list(cells)
    frame[pos] = "@"
    label = ""
    if show_labels:
        current = engine.slice_at_angle(slices, angle)
        if current is not None:
            label = current.name[:20]
    return f"|{''.join(frame)}| {angle % 360.0:6.1f} deg  {label:<20}"


def print_wheel_legend(slices: list[Slice], show_labels: bool) -> None:
    print("\nWheel (slices sized by weight, @ = pointer):")
    if not show_labels:
        print(f"  Slice labels hidden ({len(slices)} variables > {LABEL_LIMIT}).")
        return
    for s in slices:
        symbol = SYMBOLS[s.index] if s.index < len(SYMBOLS) else "?"
        print(
            f"  [{symbol}] {s.name}  weight {s.weight:g}  "
            f"{s.start:7.2f}-{s.end:7.2f} deg ({(s.end - s.start) / 360.0 * 100:.2f}%)"
        )


def animate_spin(slices: list[Slice], final_angle: float, show_labels: bool) -> None:
    angles = engine.spin_angles(final_angle)
    cells = build_wheel_cells(slices, show_labels)
    interactive = sys.stdout.isatty()
    last = len(angles) - 1
    for i, angle in enumerate(angles):
        if interactive or i == last:
            print("\r" + render_frame(cells, slices, angle, show_labels), end="", flush=True)
        if interactive and i < last:
            t = (i + 1) / len(angles)
            time.sleep(0.015 + 0.06 * t * t)
    print()


def choose_n() -> int | None:
    print("\nRun how many spins?")
    print("  1. 10")
    print("  2. 100")
    print("  3. 10,000")
    print("  4. 100,000")
    print("  5. Custom")
    choice = input("Choice: ").strip()
    if choice in RUN_OPTIONS:
        return RUN_OPTIONS[choice]
    if choice == "5":
        return prompt_int(f"Custom N (1-{engine.MAX_N:,}): ", minimum=1, maximum=engine.MAX_N)
    print("Invalid choice.")
    return None


def charts_available() -> bool:
    if viz is None:
        print(f"Charts unavailable: matplotlib could not be imported ({VIZ_ERROR}).")
        print("Install it with: pip install matplotlib")
        return False
    return True


def choose_variable(variables: list[Variable], purpose: str) -> str:
    """
    Ask which variable to use. Accepts a list number, an exact name, or blank
    for the first variable. Always returns a valid variable name.
    """
    count = len(variables)
    print(f"\nChoose a variable to {purpose}.")
    if count <= LIST_LIMIT:
        for i, v in enumerate(variables, 1):
            print(f"  {i}. {v.name}")
    else:
        print(f"  ({count} variables; showing no list. Type a number 1-{count} or an exact name.)")
    raw = input(f"Variable number (1-{count}) or name (blank = {variables[0].name!r}): ").strip()
    if not raw:
        return variables[0].name
    if raw.isdigit():
        idx = int(raw)
        if 1 <= idx <= count:
            return variables[idx - 1].name
    for v in variables:
        if v.name == raw:
            return v.name
    print(f"Not found; using {variables[0].name!r}.")
    return variables[0].name


def pick_selected_variable(variables: list[Variable]) -> str | None:
    """
    For 6-9 variables, ask which variable to highlight in the convergence plot.
    For more than 9, ask which variable to show the sampling band for.
    With 5 or fewer, no choice is needed and None is returned.
    """
    count = len(variables)
    if count <= SELECT_THRESHOLD:
        return None
    if count <= MUTED_MAX:
        purpose = "highlight in the convergence plot"
    else:
        purpose = "show the sampling band for"
    return choose_variable(variables, purpose)


def show_charts(variables: list[Variable]) -> None:
    """Menu option 9: shows charts, or explains clearly why it cannot."""
    if not charts_available():
        return
    if not variables:
        print("No variables defined yet. Use option 1, 2 or 3 first.")
        return
    if total_spins(variables) == 0:
        print("No spins have been run yet. Use option 5 to run spins first.")
        return
    selected = pick_selected_variable(variables)
    print("Building charts (close the chart windows to continue)...")
    try:
        shown = viz.show_charts(variables, selected)
    except Exception as exc:
        print(f"Could not show charts: {exc}")
        return
    if shown:
        print("Charts closed.")


def save_charts(variables: list[Variable]) -> None:
    """Menu option 10: saves charts as PNG files, or explains clearly why it cannot."""
    if not charts_available():
        return
    if not variables:
        print("No variables defined yet. Use option 1, 2 or 3 first.")
        return
    if total_spins(variables) == 0:
        print("No spins have been run yet. Use option 5 to run spins first.")
        return
    selected = pick_selected_variable(variables)
    directory = input("Output folder (blank for 'charts'): ").strip() or "charts"
    try:
        paths = viz.save_charts(variables, directory, selected)
    except (OSError, ValueError) as exc:
        print(f"Could not save charts: {exc}")
        return
    except Exception as exc:
        print(f"Could not save charts: {exc}")
        return
    print("Saved:")
    for path in paths:
        print(f"  {path}")


def run_spins(variables: list[Variable]) -> None:
    if not variables:
        print("Add at least one variable first.")
        return
    try:
        engine.validate_variables(variables)
    except ValueError as exc:
        print(f"Error: {exc}")
        return

    n = choose_n()
    if n is None:
        return
    try:
        n = engine.validate_n(n)
    except ValueError as exc:
        print(f"Error: {exc}")
        return

    seed_raw = input("Seed (blank for random): ").strip()
    seed: int | None = None
    if seed_raw:
        try:
            seed = int(seed_raw)
        except ValueError:
            print("Invalid seed; using random.")

    def report_progress(done: int, total: int) -> None:
        if sys.stdout.isatty():
            pct = int(done * 100 / total) if total else 100
            print(f"\rSimulating... {pct}% ({done:,}/{total:,})", end="", flush=True)

    try:
        if n >= engine.CHUNK_SIZE:
            plan = engine.plan_simulation(variables, n, seed, on_progress=report_progress)
        else:
            plan = engine.plan_simulation(variables, n, seed)
    except KeyboardInterrupt:
        print("\nSimulation cancelled. Stats unchanged.")
        return
    except ValueError as exc:
        print(f"Error: {exc}")
        return

    slices = engine.calculate_slices(variables)
    show_labels = len(variables) <= LABEL_LIMIT

    print(f"\nComputed {n - 1:,} outcome(s) in memory. Spinning for outcome {n:,}...")
    print_wheel_legend(slices, show_labels)
    print()

    try:
        animate_spin(slices, plan.final_angle, show_labels)
    except KeyboardInterrupt:
        print("\nSpin cancelled. Stats unchanged.")
        return

    winner = slices[plan.final_index]
    print(f"Winner: {winner.name} (slice {winner.start:.2f}-{winner.end:.2f} deg)")

    try:
        engine.apply_plan(variables, plan)
    except ValueError as exc:
        print(f"Error: {exc}")
        return
    print(f"Ran {n:,} spins.")
    print_table(variables)

    if viz is not None:
        answer = input("\nShow charts now? (y/N): ").strip().lower()
        if answer in ("y", "yes"):
            show_charts(variables)


def blind_test(variables: list[Variable]) -> None:
    """Load a random preset, hide its theoretical odds, then reveal after a guess."""
    name = random.choice(list(PRESETS))
    # Accept a short display-name alias from callers while keeping PRESETS keys authoritative.
    if name not in PRESETS:
        name = next((key for key in PRESETS if key.casefold().startswith(str(name).casefold())), None)
        if name is None:
            print("No matching preset is available for the blind test.")
            return
    picked = load_variables(PRESETS[name])
    if picked is None:
        return
    variables[:] = picked
    print(f"Blind test loaded: {len(variables)} outcomes. Weights and theoretical percentages are hidden.")
    print_table(variables, reveal=False)
    guess = input("Which preset do you think it is? ").strip()
    print(f"Preset: {name}. Your guess: {guess or '(no guess)'}.")
    print_table(variables, reveal=True)


def show_sample_mean(variables: list[Variable]) -> None:
    if not charts_available():
        return
    if not variables or total_spins(variables) == 0:
        print("Run spins before opening the sample mean view.")
        return
    fig = viz.create_mean_plot(variables)
    if viz.is_interactive_backend():
        viz.plt.show(block=True)
        viz.close_figures([fig])
    else:
        directory = "charts"
        import os
        os.makedirs(directory, exist_ok=True)
        path = os.path.join(directory, "sample_mean.png")
        fig.savefig(path, dpi=120)
        viz.close_figures([fig])
        print(f"Matplotlib backend {viz.matplotlib.get_backend()!r} cannot open windows; saved: {path}")


def show_history_summary(variables: list[Variable]) -> None:
    """
    Menu option 8: text convergence history at up to 8 sampled points.
    1-9 variables: every variable is listed. More than 9: the user picks one
    variable and sees its experimental %, theoretical p and 95% band.
    """
    if not variables:
        print("\nNo variables defined yet. Use option 1 (preset), 2 (auto-generate) or 3 (add variable) first.")
        return
    if total_spins(variables) == 0:
        print("\nNo history yet: no spins have been run. Use option 5 to run spins first.")
        return

    count = len(variables)
    shown = variables
    single = False
    if count > MUTED_MAX:
        chosen_name = choose_variable(variables, "show convergence history for")
        shown = [v for v in variables if v.name == chosen_name]
        single = True

    x, series = engine.build_convergence(variables, HISTORY_POINTS)
    valid = [i for i, n in enumerate(x) if n > 0]
    if not valid:
        print("\nHistory is empty. Run some spins first.")
        return

    xs = [x[i] for i in valid]
    probs = engine.calculate_probabilities(variables)

    print(f"\nConvergence (cumulative experimental % at {len(xs)} sampled points):")
    print("  Spins: " + ", ".join(f"{n:,}" for n in xs))
    for v in shown:
        ys = [series[v.name][i] for i in valid]
        print(f"  {v.name} (theoretical {probs[v.name] * 100:.2f}%): " + ", ".join(f"{y:.2f}%" for y in ys))
        if single:
            bands = [band_percent(probs[v.name], n) for n in xs]
            print("  95% sampling band (exact binomial if n*min(p,1-p) < 25, else p +/- 1.96*sqrt(p(1-p)/n)): " + ", ".join(f"{lo:.2f}-{hi:.2f}%" for lo, hi in bands))
    if single:
        print(f"  (Showing 1 of {count} variables.)")


def print_menu() -> None:
    print("\n=== Probability Simulator ===")
    print("1.  Load preset")
    print("2.  Auto-generate K equal-weight variables")
    print("3.  Add variable")
    print("4.  Remove variable")
    print("5.  Run spins")
    print("6.  Reset counts")
    print("7.  Show table")
    print("8.  Show convergence history (text)")
    print("9.  Show charts (pie, bar, convergence)")
    print("10. Save charts as PNG")
    print("11. Mystery / Blind test")
    print("12. Sample mean view")
    print("13. Quit")


def normalize_choice(raw: str) -> str:
    """Trim whitespace and a trailing dot or parenthesis, so '7', ' 7 ', '7.' and '7)' all match."""
    return raw.strip().rstrip(".)").strip()


def main() -> None:
    variables: list[Variable] = []

    while True:
        print_menu()
        choice = normalize_choice(input("Select: "))

        try:
            if choice == "1":
                loaded = choose_preset()
                if loaded is not None:
                    variables = loaded
                    print_table(variables)
            elif choice == "2":
                loaded = auto_generate()
                if loaded is not None:
                    variables = loaded
                    print_table(variables)
            elif choice == "3":
                add_variable(variables)
                print_table(variables)
            elif choice == "4":
                remove_variable(variables)
                print_table(variables)
            elif choice == "5":
                run_spins(variables)
            elif choice == "6":
                engine.reset_variables(variables)
                print("Counts reset.")
                print_table(variables)
            elif choice == "7":
                show_table(variables)
            elif choice == "8":
                show_history_summary(variables)
            elif choice == "9":
                show_charts(variables)
            elif choice == "10":
                save_charts(variables)
            elif choice == "11":
                blind_test(variables)
            elif choice == "12":
                show_sample_mean(variables)
            elif choice == "13":
                print("Goodbye.")
                break
            elif not choice:
                print("Please enter a number from 1 to 13.")
            else:
                print(f"Invalid selection: {choice!r}. Please enter a number from 1 to 13.")
        except (KeyboardInterrupt, EOFError):
            raise
        except Exception as exc:
            print(f"Error while running option {choice}: {exc}")


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print("\nGoodbye.")
        
