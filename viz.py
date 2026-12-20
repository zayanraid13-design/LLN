# viz.py
"""Matplotlib charts for the probability simulator (Stage 4 convergence rules)."""

import os
import math
from pathlib import Path

import matplotlib
import matplotlib.patches as mpatches
import matplotlib.pyplot as plt
from matplotlib.figure import Figure
from matplotlib.lines import Line2D

import engine
from engine import Variable

LABEL_LIMIT = 12
MULTI_COLOR_MAX = 5
MUTED_MAX = 9
MUTED_COLOR = "#cccccc"
HIGHLIGHT_COLOR = "#d62728"
BAND_COLOR = "#4C78A8"
NON_INTERACTIVE_BACKENDS = {"agg", "pdf", "svg", "ps", "cairo", "pgf", "template"}
FALLBACK_DIR = "charts"


def is_interactive_backend() -> bool:
    """True if the active matplotlib backend can open a window."""
    backend = str(matplotlib.get_backend()).lower()
    if backend in NON_INTERACTIVE_BACKENDS:
        return False
    if "inline" in backend:
        return False
    return True


def _colors(count: int) -> list:
    cmap = plt.get_cmap("tab20")
    return [cmap(i % 20) for i in range(count)]


def _no_data(ax, message: str) -> None:
    ax.text(0.5, 0.5, message, ha="center", va="center", transform=ax.transAxes, fontsize=12)
    ax.set_axis_off()


def close_figures(figures: list[Figure]) -> None:
    """Clear and close the given figures, then close anything pyplot still tracks."""
    for fig in figures:
        try:
            fig.clear()
            plt.close(fig)
        except Exception:
            pass
    plt.close("all")


def resolve_selected(variables: list[Variable], selected: str | None) -> int:
    """Return the index of the selected variable name; falls back to the first variable."""
    if selected is not None:
        for i, v in enumerate(variables):
            if v.name == selected:
                return i
    return 0


def band_bounds(p: float, n: int) -> tuple[float, float]:
    """
    Shaded 95% sampling band around theoretical p (fractions 0..1): delegates to
    engine.calculate_confidence_band (exact binomial when n * min(p, 1 - p) < 25,
    else p +/- 1.96 * sqrt(p * (1 - p) / n), clamped to [0, 1]). n <= 0 gives (0, 1).
    """
    return engine.calculate_confidence_band(p, n)


def create_pie_chart(variables: list[Variable]) -> Figure:
    """Pie chart of final counts per variable."""
    fig, ax = plt.subplots(figsize=(7, 6))
    total = sum(v.count for v in variables)
    colors = _colors(len(variables))
    data = [(v.name, v.count, c) for v, c in zip(variables, colors) if v.count > 0]

    if not data or total <= 0:
        _no_data(ax, "No spins yet")
        ax.set_title("Final Counts")
        return fig

    show_labels = len(variables) <= LABEL_LIMIT
    names = [d[0] for d in data]
    counts = [d[1] for d in data]
    slice_colors = [d[2] for d in data]

    ax.pie(
        counts,
        labels=names if show_labels else None,
        colors=slice_colors,
        autopct=(lambda p: f"{p:.1f}%" if p >= 3 else "") if show_labels else None,
        startangle=90,
        counterclock=False,
        wedgeprops={"edgecolor": "white", "linewidth": 0.8},
    )
    ax.axis("equal")
    ax.set_title(f"Final Counts ({total:,} spins)")
    if not show_labels:
        ax.text(
            0.5,
            -0.05,
            f"Labels hidden ({len(variables)} variables > {LABEL_LIMIT})",
            ha="center",
            va="top",
            transform=ax.transAxes,
            fontsize=9,
        )
    return fig


def create_bar_chart(variables: list[Variable]) -> Figure:
    """Grouped bar chart: Experimental % vs Theoretical % per variable."""
    fig, ax = plt.subplots(figsize=(9, 5.5))
    total = sum(v.count for v in variables)

    if not variables:
        _no_data(ax, "No variables")
        ax.set_title("Experimental % vs Theoretical %")
        return fig

    probs = engine.calculate_probabilities(variables)
    exp = engine.calculate_experimental(variables)
    names = [v.name for v in variables]
    exp_pct = [exp[n] * 100.0 for n in names]
    theory_pct = [probs[n] * 100.0 for n in names]
    positions = list(range(len(names)))
    width = 0.4
    show_labels = len(variables) <= LABEL_LIMIT

    bars_exp = ax.bar([p - width / 2 for p in positions], exp_pct, width, label="Experimental %", color="#4C78A8")
    bars_theory = ax.bar([p + width / 2 for p in positions], theory_pct, width, label="Theoretical %", color="#F58518")

    if show_labels:
        long_names = max(len(n) for n in names) > 6
        ax.set_xticks(positions)
        ax.set_xticklabels(names, rotation=30 if long_names else 0, ha="right" if long_names else "center")
        ax.bar_label(bars_exp, fmt="%.1f", fontsize=8, padding=2)
        ax.bar_label(bars_theory, fmt="%.1f", fontsize=8, padding=2)
    else:
        ax.set_xticks([])
        ax.set_xlabel(f"{len(variables)} variables (labels hidden)")

    top = max(exp_pct + theory_pct + [1.0])
    ax.set_ylim(0, top * 1.15)
    ax.set_ylabel("Percent (%)")
    ax.set_title(f"Experimental % vs Theoretical % ({total:,} spins)")
    ax.legend()
    fig.tight_layout()
    return fig


def _plot_standard(ax, variables: list[Variable], x: list[int], series: dict[str, list[float]], probs: dict[str, float]) -> None:
    """1 to 5 variables: standard multi-color lines with dashed theoretical lines."""
    colors = _colors(len(variables))
    for v, color in zip(variables, colors):
        ax.plot(x, series[v.name], color=color, linewidth=1.6, label=v.name)
        ax.axhline(probs[v.name] * 100.0, color=color, linestyle="--", linewidth=1.0, alpha=0.6)
    handles, _ = ax.get_legend_handles_labels()
    handles.append(Line2D([0], [0], color="gray", linestyle="-", label="Experimental"))
    handles.append(Line2D([0], [0], color="gray", linestyle="--", label="Theoretical"))
    ax.legend(handles=handles, loc="best", fontsize=8)
    ax.set_title(f"Convergence ({len(x)} sampled points)")


def _plot_muted(
    ax,
    variables: list[Variable],
    x: list[int],
    series: dict[str, list[float]],
    probs: dict[str, float],
    sel: int,
) -> None:
    """6 to 9 variables: light grey lines, with the chosen variable highlighted."""
    chosen = variables[sel]
    for i, v in enumerate(variables):
        if i == sel:
            continue
        ax.plot(x, series[v.name], color=MUTED_COLOR, linewidth=1.0, zorder=1)
    ax.plot(x, series[chosen.name], color=HIGHLIGHT_COLOR, linewidth=2.4, zorder=3)
    ax.axhline(probs[chosen.name] * 100.0, color=HIGHLIGHT_COLOR, linestyle="--", linewidth=1.2, alpha=0.8, zorder=2)

    handles = [
        Line2D([0], [0], color=HIGHLIGHT_COLOR, linewidth=2.4, label=f"{chosen.name} (experimental)"),
        Line2D([0], [0], color=HIGHLIGHT_COLOR, linestyle="--", linewidth=1.2, label=f"{chosen.name} (theoretical)"),
        Line2D([0], [0], color=MUTED_COLOR, linewidth=1.5, label="Other variables"),
    ]
    ax.legend(handles=handles, loc="best", fontsize=8)
    ax.set_title(f"Convergence: {chosen.name} highlighted ({len(x)} sampled points)")


def _plot_band(
    ax,
    variables: list[Variable],
    x: list[int],
    series: dict[str, list[float]],
    probs: dict[str, float],
    sel: int,
) -> bool:
    """
    More than 9 variables: cumulative experimental %, theoretical p, and the shaded
    95% sampling band around p (band_bounds) for the selected variable.
    Points with n <= 0 are skipped. Returns False if no valid points remain.
    """
    chosen = variables[sel]
    p = probs[chosen.name]
    valid = [i for i, n in enumerate(x) if n > 0]
    if not valid:
        return False

    xs = [x[i] for i in valid]
    ys = [series[chosen.name][i] for i in valid]
    lows: list[float] = []
    highs: list[float] = []
    for n in xs:
        low, high = band_bounds(p, n)
        lows.append(low * 100.0)
        highs.append(high * 100.0)

    ax.fill_between(xs, lows, highs, color=BAND_COLOR, alpha=0.25, linewidth=0, zorder=1)
    ax.plot(xs, ys, color=HIGHLIGHT_COLOR, linewidth=2.0, zorder=3)
    ax.axhline(p * 100.0, color="black", linestyle="--", linewidth=1.2, zorder=2)

    handles = [
        Line2D([0], [0], color=HIGHLIGHT_COLOR, linewidth=2.0, label="Cumulative experimental %"),
        Line2D([0], [0], color="black", linestyle="--", linewidth=1.2, label=f"Theoretical (P) = {p * 100.0:.2f}%"),
        mpatches.Patch(facecolor=BAND_COLOR, alpha=0.25, label="95% sampling band around (P)\n(exact binomial if n\u00b7min(P,1\u2212P) < 25, else \u00b11.96\u00b7SE)"),
    ]
    ax.legend(handles=handles, loc="best", fontsize=8)
    ax.set_title(f"Sampling band: {chosen.name} ({len(xs)} sampled points)")
    return True


def create_convergence_plot(variables: list[Variable], selected: str | None = None) -> Figure:
    """
    Convergence plot capped at 200 sampled points. Style depends on variable count:
    1-5 multi-color, 6-9 muted grey with highlight, >9 sampling band for one variable.
    """
    fig, ax = plt.subplots(figsize=(9, 5.5))
    x, series = engine.build_convergence(variables, engine.MAX_PLOT_POINTS)

    if not variables or not x or not any(n > 0 for n in x):
        _no_data(ax, "No history yet")
        ax.set_title("Convergence")
        return fig

    probs = engine.calculate_probabilities(variables)
    count = len(variables)
    sel = resolve_selected(variables, selected)

    if count <= MULTI_COLOR_MAX:
        _plot_standard(ax, variables, x, series, probs)
    elif count <= MUTED_MAX:
        _plot_muted(ax, variables, x, series, probs, sel)
    else:
        if not _plot_band(ax, variables, x, series, probs, sel):
            ax.clear()
            _no_data(ax, "No history yet")
            ax.set_title("Convergence")
            return fig

    ax.set_xlabel("Spins")
    ax.set_ylabel("Cumulative experimental %")
    ax.set_ylim(bottom=0)
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    return fig


def create_mean_plot(variables: list[Variable]) -> Figure:
    """Plot cumulative sample mean against E[X] and its 95% normal band."""
    fig, ax = plt.subplots(figsize=(9, 5.5))
    total = sum(v.count for v in variables)
    if not variables or total <= 0:
        _no_data(ax, "No history yet")
        ax.set_title("Sample Mean")
        return fig

    # Missing values use the same inference rule as the web app (engine.infer_value).
    values = [
        float(v.value)
        if isinstance(v.value, (int, float)) and not isinstance(v.value, bool) and math.isfinite(v.value)
        else engine.infer_value(v.name, i)
        for i, v in enumerate(variables)
    ]
    valid_weights = all(
        not isinstance(v.weight, bool) and isinstance(v.weight, (int, float)) and math.isfinite(v.weight) and v.weight >= 0
        for v in variables
    )
    weight_total = sum(float(v.weight) for v in variables) if valid_weights else float("nan")
    if not math.isfinite(weight_total) or weight_total <= 0:
        _no_data(ax, "No positive weights")
        ax.set_title("Sample Mean")
        return fig
    try:
        expected = sum(v.weight * value for v, value in zip(variables, values)) / weight_total
        variance = sum(v.weight * ((value - expected) * (value - expected)) for v, value in zip(variables, values)) / weight_total
    except OverflowError:
        expected = variance = float("nan")
    if not (math.isfinite(expected) and math.isfinite(variance)):
        _no_data(ax, "Invalid values")
        ax.set_title("Sample Mean")
        return fig
    sigma = variance ** 0.5
    points = []
    # Use aligned recorded fractions for exact sample means at each checkpoint.
    # engine.build_convergence() returns percentages (0..100), so divide by 100.
    aligned_x, fractions = engine.build_convergence(variables, engine.MAX_PLOT_POINTS)
    for j, n in enumerate(aligned_x):
        if n <= 0:
            continue
        mean = sum(fractions[v.name][j] * value for v, value in zip(variables, values)) / 100.0
        if math.isfinite(mean):
            points.append((n, mean))
    if not points:
        _no_data(ax, "No history yet")
        ax.set_title("Sample Mean")
        return fig
    xs, means = zip(*points)
    ax.plot(xs, means, color=HIGHLIGHT_COLOR, linewidth=1.8, label="Sample mean")
    ax.axhline(expected, color="black", linestyle="--", linewidth=1.2, label=f"Theoretical E[X] = {expected:.4g}")
    lows = [expected - 1.96 * sigma / (n ** 0.5) for n in xs]
    highs = [expected + 1.96 * sigma / (n ** 0.5) for n in xs]
    ax.fill_between(xs, lows, highs, color=BAND_COLOR, alpha=0.2, label="E[X] ± 1.96·σ/√n")
    ax.set_title(f"Sample Mean ({total:,} spins)")
    ax.set_xlabel("Spins")
    ax.set_ylabel("Cumulative sample mean")
    ax.legend(loc="best", fontsize=8)
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    return fig


def build_figures(variables: list[Variable], selected: str | None = None) -> list[Figure]:
    """Create the standard charts and sample mean view."""
    figures: list[Figure] = []
    try:
        figures.append(create_pie_chart(variables))
        figures.append(create_bar_chart(variables))
        figures.append(create_convergence_plot(variables, selected))
        figures.append(create_mean_plot(variables))
    except Exception:
        close_figures(figures)
        raise
    return figures


def save_charts(
    variables: list[Variable],
    directory: str = FALLBACK_DIR,
    selected: str | None = None,
    base_dir: str | os.PathLike | None = None,
) -> list[str]:
    """Save the three charts as PNG files in directory, close them, and return the paths."""
    if not variables:
        raise ValueError("No variables defined. Load a preset or add variables first.")
    if sum(v.count for v in variables) == 0:
        raise ValueError("No spins have been run yet. Run some spins first.")
    directory = directory.strip() or FALLBACK_DIR
    if "\x00" in directory:
        raise ValueError("Invalid directory: null bytes are not allowed.")
    dir_path = Path(directory)
    if ".." in dir_path.parts:
        raise ValueError("Invalid directory: '..' path segments are not allowed.")
    if base_dir is None and dir_path.is_absolute():
        raise ValueError("Absolute directories are not allowed without a base_dir.")
    base = Path(base_dir).resolve() if base_dir is not None else Path.cwd().resolve()
    target = (base / dir_path).resolve()
    if not target.is_relative_to(base):
        raise ValueError("Invalid directory: path escapes the allowed base directory.")
    directory = str(target)
    os.makedirs(directory, exist_ok=True)

    names = ("pie_counts.png", "bar_experimental_vs_theoretical.png", "convergence.png", "sample_mean.png")
    figures: list[Figure] = []
    paths: list[str] = []
    try:
        figures = build_figures(variables, selected)
        for fig, filename in zip(figures, names):
            path = os.path.join(directory, filename)
            fig.savefig(path, dpi=120)
            paths.append(path)
    finally:
        close_figures(figures)
    return paths


def show_charts(variables: list[Variable], selected: str | None = None, fallback_dir: str = FALLBACK_DIR) -> bool:
    """
    Show the three charts in windows (blocking until closed), then close them.
    If the backend cannot open windows, the charts are saved as PNG files in
    fallback_dir instead. Always prints a message when it cannot show anything.
    Returns True if charts were displayed or saved, False otherwise.
    """
    if not variables:
        print("No variables defined. Load a preset or add variables first.")
        return False
    if sum(v.count for v in variables) == 0:
        print("No spins have been run yet. Run some spins first.")
        return False

    if not is_interactive_backend():
        print(f"Matplotlib backend {matplotlib.get_backend()!r} cannot open windows; saving PNG files instead.")
        paths = save_charts(variables, fallback_dir, selected)
        print("Saved:")
        for path in paths:
            print(f"  {path}")
        return True

    figures: list[Figure] = []
    try:
        figures = build_figures(variables, selected)
        plt.show(block=True)
    finally:
        close_figures(figures)
    return True
