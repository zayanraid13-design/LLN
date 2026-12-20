# engine.py
"""Probability simulation engine, Stage 3 (standard library only)."""

import math
import random
import re
from typing import Callable
from dataclasses import dataclass, field
from itertools import accumulate

MAX_N = 10_000_000
MAX_VARIABLES = 10_000
MAX_HISTORY_POINTS = 400
MAX_PLOT_POINTS = 200
CHUNK_SIZE = 20_000


@dataclass
class Variable:
    name: str
    weight: float
    count: int = 0
    history: list[float] = field(default_factory=list)
    history_x: list[int] = field(default_factory=list)
    value: float | None = None


@dataclass(frozen=True)
class Slice:
    index: int
    name: str
    weight: float
    start: float
    end: float


@dataclass
class SpinPlan:
    n: int
    names: tuple[str, ...]
    base_counts: tuple[int, ...]
    added_counts: list[int]
    final_index: int
    final_angle: float
    checkpoints: list[list[float]]
    checkpoint_spins: list[int]


def create_variables(config: list[dict]) -> list[Variable]:
    """Build Variable objects from a list of {"name": str, "weight": float} dicts."""
    if not isinstance(config, list):
        raise ValueError("Config must be a list of dicts.")
    if len(config) > MAX_VARIABLES:
        raise ValueError(f"At most {MAX_VARIABLES} variables are supported.")
    variables: list[Variable] = []
    seen: set[str] = set()
    for item in config:
        if not isinstance(item, dict):
            raise ValueError("Each config entry must be a dict.")
        raw_name = item.get("name", "")
        if not isinstance(raw_name, str):
            raise ValueError("Variable name must be a string.")
        name = raw_name.strip()
        if not name:
            raise ValueError("Variable name must not be empty.")
        if name in seen:
            raise ValueError(f"Duplicate variable name: {name!r}.")
        raw_weight = item.get("weight")
        if isinstance(raw_weight, bool):
            raise ValueError(f"Invalid weight for {name!r}.")
        try:
            weight = float(raw_weight)
        except (TypeError, ValueError, OverflowError):
            raise ValueError(f"Invalid weight for {name!r}.")
        if not math.isfinite(weight) or weight < 0:
            raise ValueError(f"Weight for {name!r} must be a non-negative finite number.")
        raw_value = item.get("value")
        value = None
        if raw_value is not None:
            if isinstance(raw_value, bool):
                raise ValueError(f"Invalid value for {name!r}.")
            try:
                value = float(raw_value)
            except (TypeError, ValueError, OverflowError):
                raise ValueError(f"Invalid value for {name!r}.")
            if not math.isfinite(value):
                raise ValueError(f"Value for {name!r} must be finite.")
        seen.add(name)
        variables.append(Variable(name=name, weight=weight, value=value))
    return variables


def validate_n(n: object) -> int:
    """Return n as a valid spin count or raise ValueError."""
    if isinstance(n, bool) or not isinstance(n, int):
        raise ValueError("N must be a whole number.")
    if n < 1:
        raise ValueError("N must be at least 1.")
    if n > MAX_N:
        raise ValueError(f"N must not exceed {MAX_N:,}.")
    return n


def validate_variables(variables: list[Variable]) -> float:
    """Validate variables for simulation and return the total weight."""
    if not variables:
        raise ValueError("No variables to simulate.")
    total = 0.0
    for v in variables:
        w = v.weight
        if isinstance(w, bool) or not isinstance(w, (int, float)) or not math.isfinite(w) or w < 0:
            raise ValueError(f"Weight for {v.name!r} must be a non-negative finite number.")
        total += w
    if not math.isfinite(total):
        raise ValueError("Total weight is too large.")
    if total <= 0:
        raise ValueError("Total weight is zero; give at least one variable a positive weight.")
    return total


def calculate_probabilities(variables: list[Variable]) -> dict[str, float]:
    """Return theoretical probability (0..1) of each variable, keyed by name."""
    if not variables:
        return {}
    weights = [
        float(v.weight)
        if not isinstance(v.weight, bool) and isinstance(v.weight, (int, float)) and math.isfinite(v.weight) and v.weight > 0
        else 0.0
        for v in variables
    ]
    total = sum(weights)
    if not math.isfinite(total) or total <= 0:
        return {v.name: 0.0 for v in variables}
    return {v.name: w / total for v, w in zip(variables, weights)}


def calculate_experimental(variables: list[Variable]) -> dict[str, float]:
    """Return experimental fraction (0..1) of each variable, keyed by name."""
    if not variables:
        return {}
    total = sum(v.count for v in variables)
    if total <= 0:
        return {v.name: 0.0 for v in variables}
    return {v.name: v.count / total for v in variables}


_VALUE_LIMIT = 1_000_000.0  # same clamp as VALUE_LIMIT / inferValue() in static/js/state.js
_DIE_GLYPHS = "⚀⚁⚂⚃⚄⚅"


def infer_value(name: str, index: int) -> float:
    """Default numeric value for a variable without an explicit value.

    Mirrors inferValue() in static/js/state.js so the CLI charts and the web app use
    the same sample-mean scale: Heads 1 / Tails 0, Face N / Die N -> N, die glyphs
    1..6, a numeric name its own number (clamped to +/-1e6), otherwise its 1-based position.
    """
    s = (name if isinstance(name, str) else "").strip()
    low = s.lower()
    if low == "heads":
        return 1.0
    if low == "tails":
        return 0.0
    match = re.fullmatch(r"(?:face|die)\s*([1-6])", low)
    if match:
        return float(match.group(1))
    if len(s) == 1:
        glyph = _DIE_GLYPHS.find(s)
        if glyph >= 0:
            return float(glyph + 1)
    if re.fullmatch(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)", s):
        x = float(s)
        if math.isfinite(x):
            return min(max(x, -_VALUE_LIMIT), _VALUE_LIMIT)
    pos = index if isinstance(index, int) and not isinstance(index, bool) else 0
    return float(pos + 1)


def calculate_slices(variables: list[Variable]) -> list[Slice]:
    """Return wheel slices (angles in degrees) sized by variable weight. Empty if invalid."""
    try:
        total = validate_variables(variables)
    except ValueError:
        return []
    slices: list[Slice] = []
    running = 0.0
    last = len(variables) - 1
    for i, v in enumerate(variables):
        start = running / total * 360.0
        running += v.weight
        end = 360.0 if i == last else running / total * 360.0
        slices.append(Slice(index=i, name=v.name, weight=v.weight, start=start, end=end))
    return slices


def slice_at_angle(slices: list[Slice], angle: float) -> Slice | None:
    """Return the slice containing the given angle (degrees), or None if there are none."""
    if not slices or not math.isfinite(angle):
        return None
    a = angle % 360.0
    fallback: Slice | None = None
    for s in slices:
        if s.end > s.start:
            fallback = s
            if s.start <= a < s.end:
                return s
    return fallback


def plan_simulation(
    variables: list[Variable],
    n: int,
    seed: int | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> SpinPlan:
    """
    Compute N-1 outcomes in memory, then choose the Nth outcome and the angle
    where the final visible spin lands. Does not modify the variables.
    """
    n = validate_n(n)
    validate_variables(variables)
    slices = calculate_slices(variables)
    if not slices or any(v.weight > 0 and (s.end - s.start) <= 0 for v, s in zip(variables, slices)):
        raise ValueError("Weights are too extreme to draw the wheel.")

    rng = random.Random(seed)
    k = len(variables)
    cum = list(accumulate(float(v.weight) for v in variables))
    indices = range(k)

    base_counts = tuple(v.count for v in variables)
    running = list(base_counts)
    spins_done = sum(base_counts)
    added = [0] * k
    checkpoints: list[list[float]] = []
    checkpoint_spins: list[int] = []

    pre = n - 1
    stride = max(1, -(-pre // MAX_HISTORY_POINTS))  # ceil: at most MAX_HISTORY_POINTS checkpoints per plan
    processed = 0
    while processed < pre:
        chunk = min(CHUNK_SIZE, pre - processed)
        outcomes = rng.choices(indices, cum_weights=cum, k=chunk)
        for idx in outcomes:
            running[idx] += 1
            added[idx] += 1
            spins_done += 1
            processed += 1
            if processed % stride == 0:
                checkpoints.append([c / spins_done for c in running])
                checkpoint_spins.append(spins_done)
        if on_progress is not None:
            on_progress(processed, pre)

    final_index = rng.choices(indices, cum_weights=cum, k=1)[0]
    target = slices[final_index]
    width = target.end - target.start
    if width <= 0:
        raise ValueError("Weights are too extreme to draw the wheel.")
    final_angle = target.start + width * (0.05 + 0.9 * rng.random())

    return SpinPlan(
        n=n,
        names=tuple(v.name for v in variables),
        base_counts=base_counts,
        added_counts=added,
        final_index=final_index,
        final_angle=final_angle,
        checkpoints=checkpoints,
        checkpoint_spins=checkpoint_spins,
    )


def plan_from_outcomes(
    variables: list[Variable],
    outcomes: list[int],
    final_angle: float | None = None,
) -> SpinPlan:
    """
    Build a plan from a client-supplied ordered list of outcome indices (for example
    a seeded spin precomputed in the browser). The outcomes are replayed in order, so
    the plan records the same history checkpoints as plan_simulation: one checkpoint
    every stride spins, plus the final point added by apply_plan. No outcome is drawn
    and the variables are not modified.
    """
    validate_variables(variables)
    if not isinstance(outcomes, (list, tuple)):
        raise ValueError("outcomes must be a list of variable indices.")
    n = validate_n(len(outcomes))
    k = len(variables)
    for idx in outcomes:
        if isinstance(idx, bool) or not isinstance(idx, int):
            raise ValueError("outcomes must contain integers.")
        if not 0 <= idx < k:
            raise ValueError("Outcome index is out of range.")
        if variables[idx].weight <= 0:
            raise ValueError("Outcome index must refer to a positive-weight variable.")
    slices = calculate_slices(variables)
    if not slices or any(v.weight > 0 and (s.end - s.start) <= 0 for v, s in zip(variables, slices)):
        raise ValueError("Weights are too extreme to draw the wheel.")

    base_counts = tuple(v.count for v in variables)
    running = list(base_counts)
    spins_done = sum(base_counts)
    added = [0] * k
    checkpoints: list[list[float]] = []
    checkpoint_spins: list[int] = []

    pre = n - 1
    stride = max(1, -(-pre // MAX_HISTORY_POINTS))
    for processed, idx in enumerate(outcomes[:pre], start=1):
        running[idx] += 1
        added[idx] += 1
        spins_done += 1
        if processed % stride == 0:
            checkpoints.append([c / spins_done for c in running])
            checkpoint_spins.append(spins_done)

    final_index = outcomes[-1]
    target = slices[final_index]
    width = target.end - target.start
    if width <= 0:
        raise ValueError("Weights are too extreme to draw the wheel.")
    if final_angle is None:
        final_angle = target.start + width * (0.05 + 0.9 * random.random())
    elif isinstance(final_angle, bool) or not isinstance(final_angle, (int, float)) or not math.isfinite(final_angle):
        raise ValueError("final_angle must be a finite number.")

    return SpinPlan(
        n=n,
        names=tuple(v.name for v in variables),
        base_counts=base_counts,
        added_counts=added,
        final_index=final_index,
        final_angle=float(final_angle),
        checkpoints=checkpoints,
        checkpoint_spins=checkpoint_spins,
    )


def apply_plan(variables: list[Variable], plan: SpinPlan) -> list[Variable]:
    """Apply a finished plan to the variables: counts and history update here, once."""
    if (
        len(variables) != len(plan.names)
        or tuple(v.name for v in variables) != plan.names
        or tuple(v.count for v in variables) != plan.base_counts
    ):
        raise ValueError("Variables changed since the spin was planned.")
    if (
        len(plan.checkpoints) != len(plan.checkpoint_spins)
        or len(plan.added_counts) != len(variables)
        or any(isinstance(c, bool) or not isinstance(c, int) or c < 0 for c in plan.added_counts)
        or sum(plan.added_counts) + 1 != plan.n
        or isinstance(plan.final_index, bool)
        or not isinstance(plan.final_index, int)
        or not 0 <= plan.final_index < len(variables)
        or any(len(checkpoint) != len(variables) for checkpoint in plan.checkpoints)
    ):
        raise ValueError("Spin plan is inconsistent.")

    for checkpoint, spins in zip(plan.checkpoints, plan.checkpoint_spins):
        for v, fraction in zip(variables, checkpoint):
            v.history.append(fraction)
            v.history_x.append(spins)

    for i, v in enumerate(variables):
        v.count += plan.added_counts[i] + (1 if i == plan.final_index else 0)

    total = sum(v.count for v in variables)
    for v in variables:
        v.history.append(v.count / total if total > 0 else 0.0)
        v.history_x.append(total)
    return variables


def run_simulation(
    variables: list[Variable],
    n: int,
    seed: int | None = None,
) -> list[Variable]:
    """Plan and immediately apply n spins (no animation). Returns the same variables."""
    plan = plan_simulation(variables, n, seed)
    return apply_plan(variables, plan)


def spin_angles(
    final_angle: float,
    frames: int = 60,
    rotations: int = 4,
) -> list[float]:
    """
    Pointer angles (degrees, 0..360) for an ease-out spin. The last angle
    is exactly final_angle.
    """
    frames = max(2, int(frames))
    rotations = max(0, int(rotations))
    total = 360.0 * rotations + final_angle
    angles: list[float] = []
    for i in range(1, frames + 1):
        t = i / frames
        eased = 1.0 - (1.0 - t) ** 3
        angles.append((total * eased) % 360.0)
    angles[-1] = final_angle
    return angles


def reset_variables(variables: list[Variable]) -> None:
    """Clear counts and history for every variable."""
    for v in variables:
        v.count = 0
        v.history.clear()
        v.history_x.clear()


def calculate_confidence_band(
    probability: float,
    n: int,
) -> tuple[float, float]:
    """
    95% sampling band for the observed fraction after n trials, around the KNOWN
    theoretical probability p (a forward interval for where p-hat should land;
    not a confidence interval built from observed data). Returns (low, high) in 0..1.

    If n * min(p, 1 - p) < 25: exact two-sided binomial band (k_lo / n, k_hi / n), where
    k_lo / k_hi are the smallest k with CDF(k) >= 0.025 / >= 0.975 (mirrored from the
    small tail when p > 0.5). Otherwise: p +/- 1.96 * sqrt(p * (1 - p) / n), clamped to
    [0, 1]. n <= 0 gives (0, 1); p <= 0 gives (0, 0); p >= 1 gives (1, 1).
    Must stay identical to bandBounds() in static/js/stats.js.
    """
    if n <= 0:
        return (0.0, 1.0)
    p = probability if math.isfinite(probability) else 0.0
    p = min(max(p, 0.0), 1.0)
    if p <= 0.0:
        return (0.0, 0.0)
    if p >= 1.0:
        return (1.0, 1.0)
    q = min(p, 1.0 - p)
    if n * q < 25.0:
        flip = p > 0.5
        w = 1.0 - q
        if not (q > 0.0 and w > 0.0):
            return (1.0, 1.0) if flip else (0.0, 0.0)
        pmf = math.exp(n * math.log1p(-q))  # P(X = 0); exponent >= -34.7 here, so no underflow
        ratio = q / w
        cdf = 0.0
        k_lo = -1
        k_hi = n
        for k in range(n + 1):  # stops at k_hi (a few dozen steps) however large n is
            cdf += pmf
            if k_lo < 0 and cdf >= 0.025:
                k_lo = k
            if cdf >= 0.975:
                k_hi = k
                break
            pmf *= (n - k) / (k + 1) * ratio
        k_hi = min(k_hi, n)
        k_lo = min(max(k_lo, 0), k_hi)
        if flip:
            return ((n - k_hi) / n, (n - k_lo) / n)
        return (k_lo / n, k_hi / n)
    margin = 1.96 * math.sqrt(p * (1.0 - p) / n)
    return (max(0.0, p - margin), min(1.0, p + margin))


def downsample_indices(length: int, max_points: int = 200) -> list[int]:
    """Return at most max_points evenly spaced indices into a sequence, keeping first and last."""
    if max_points < 1:
        raise ValueError("max_points must be at least 1.")
    if length <= 0:
        return []
    if length <= max_points:
        return list(range(length))
    if max_points == 1:
        return [length - 1]
    step = (length - 1) / (max_points - 1)
    return [round(i * step) for i in range(max_points)]


def downsample_history(
    history: list[float],
    max_points: int = 200,
) -> list[float]:
    """Reduce history to at most max_points evenly spaced points, keeping first and last."""
    return [history[i] for i in downsample_indices(len(history), max_points)]


def build_convergence(
    variables: list[Variable],
    max_points: int = MAX_PLOT_POINTS,
) -> tuple[list[int], dict[str, list[float]]]:
    """
    Return (spin_numbers, {name: cumulative experimental % per sample}).
    Samples are evenly spaced and capped at MAX_PLOT_POINTS (200), whatever N is.
    """
    if not variables:
        return [], {}
    limit = max(1, min(int(max_points), MAX_PLOT_POINTS))
    length = min(min(len(v.history), len(v.history_x)) for v in variables)
    if length == 0:
        return [], {v.name: [] for v in variables}
    idx = downsample_indices(length, limit)
    x = [variables[0].history_x[i] for i in idx]
    series = {v.name: [v.history[i] * 100.0 for i in idx] for v in variables}
    return x, series
