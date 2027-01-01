# web_app.py
"""
FastAPI dashboard for the probability simulator (wraps engine.py and, when
matplotlib is installed, reuses viz.py helpers for the convergence rules).

Install:  pip install fastapi uvicorn
Run:      python web_app.py        (then open http://127.0.0.1:8001)
"""

import base64
import bisect
from functools import wraps
import hashlib
import math
import os
import random
import re
import sys
import threading
import time
import uuid
from collections import OrderedDict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("MPLBACKEND", "Agg")

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, field_validator

import engine
from engine import Variable

try:
    import numpy as np
except Exception:
    np = None

try:
    import viz
except Exception:
    viz = None


def _fallback_band_bounds(p: float, n: int) -> tuple[float, float]:
    """Used only when viz.py (matplotlib) is unavailable: same 95% sampling band as engine.calculate_confidence_band()."""
    return engine.calculate_confidence_band(p, n)


def _fallback_resolve_selected(variables: list[Variable], selected: str | None) -> int:
    if selected is not None:
        for i, v in enumerate(variables):
            if v.name == selected:
                return i
    return 0


band_bounds = getattr(viz, "band_bounds", _fallback_band_bounds)
resolve_selected = getattr(viz, "resolve_selected", _fallback_resolve_selected)
LABEL_LIMIT: int = getattr(viz, "LABEL_LIMIT", 12)
MULTI_COLOR_MAX: int = getattr(viz, "MULTI_COLOR_MAX", 5)
MUTED_MAX: int = getattr(viz, "MUTED_MAX", 9)

SPIN_FRAMES = 240
SPIN_ROTATIONS = 5
MAX_WEB_N = 100_000
SIMULATION_SEMAPHORE = threading.Semaphore(4)


def simulation_slot(func):
    @wraps(func)
    def wrapped(*args, **kwargs):
        with SIMULATION_SEMAPHORE:
            return func(*args, **kwargs)
    return wrapped

PRESETS: dict[str, list[dict]] = {
    "Fair coin": [
        {"name": "Heads", "weight": 1},
        {"name": "Tails", "weight": 1},
    ],
    "Biased Coin": [
        {"name": "Heads", "weight": 80},
        {"name": "Tails", "weight": 20},
    ],
    "Loaded die": [{"name": f"Face {i}", "weight": 1} for i in range(1, 6)]
    + [{"name": "Face 6", "weight": 5}],
    "Fair die": [{"name": f"Face {i}", "weight": 1} for i in range(1, 7)],
    "Traffic light": [
        {"name": "Red", "weight": 45},
        {"name": "Amber", "weight": 10},
        {"name": "Green", "weight": 45},
    ],
    "Long shot": [
        {"name": "Miss", "weight": 99},
        {"name": "Hit", "weight": 1},
    ],
}


class VariableIn(BaseModel):
    name: str
    weight: float
    value: float | None = None

    @field_validator("weight", mode="before")
    @classmethod
    def _reject_bool_weight(cls, value):
        if isinstance(value, bool):
            raise ValueError("Weight must be a number, not a boolean.")
        return value

    @field_validator("value", mode="before")
    @classmethod
    def _validate_value(cls, value):
        if value is not None:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise ValueError("value must be a finite number")
            try:
                val = float(value)
            except OverflowError:
                raise ValueError("value must be a finite number")
            if not math.isfinite(val):
                raise ValueError("value must be finite")
        return value


class WeightIn(BaseModel):
    weight: float

    @field_validator("weight", mode="before")
    @classmethod
    def _reject_bool_weight(cls, value):
        if isinstance(value, bool):
            raise ValueError("Weight must be a number, not a boolean.")
        return value


class ValueIn(BaseModel):
    value: float

    @field_validator("value", mode="before")
    @classmethod
    def _validate_value(cls, value):
        if value is None or isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError("value must be a finite number")
        try:
            val = float(value)
        except OverflowError:
            raise ValueError("value must be a finite number")
        if not math.isfinite(val):
            raise ValueError("value must be finite")
        return value


class VariablesIn(BaseModel):
    variables: list[VariableIn]
    preset: str | None = None


class GenerateIn(BaseModel):
    k: int

    @field_validator("k", mode="before")
    @classmethod
    def _reject_bool_k(cls, value):
        if isinstance(value, bool):
            raise ValueError("k must be an integer, not a boolean.")
        return value


class PresetIn(BaseModel):
    name: str


class SelectIn(BaseModel):
    name: str | None = None


class SpinIn(BaseModel):
    n: int
    seed: int | None = None
    outcomes: list[int] | None = None
    added_counts: list[int] | None = None
    winner_index: int | None = None

    @field_validator("n", "seed", "winner_index", mode="before")
    @classmethod
    def _reject_bool_integers(cls, value, info):
        if isinstance(value, bool):
            raise ValueError(f"{info.field_name} must be an integer, not a boolean.")
        return value

    @field_validator("outcomes", mode="before")
    @classmethod
    def _validate_outcomes(cls, value):
        if value is not None and (
            not isinstance(value, list)
            or any(isinstance(idx, bool) or not isinstance(idx, int) for idx in value)
        ):
            raise ValueError("outcomes must contain integers.")
        return value

    @field_validator("added_counts", mode="before")
    @classmethod
    def _validate_added_counts(cls, value):
        if value is not None and (
            not isinstance(value, list)
            or any(isinstance(count, bool) or not isinstance(count, int) for count in value)
        ):
            raise ValueError("added_counts must contain integers.")
        return value


class CommitIn(BaseModel):
    token: str


class BatchIn(BaseModel):
    trials: int
    spins_per_trial: int
    variables: list[VariableIn] | None = None

    @field_validator("trials", "spins_per_trial", mode="before")
    @classmethod
    def _reject_bool_counts(cls, value, info):
        if isinstance(value, bool):
            raise ValueError(f"{info.field_name} must be an integer, not a boolean.")
        return value


class AppState:
    def __init__(self, session: str | None = None) -> None:
        self.lock = threading.RLock()
        self.session: str = session or uuid.uuid4().hex
        self.last_seen: float = time.monotonic()
        self.revision: int = 0
        self.variables: list[Variable] = []
        self.selected: str | None = None
        self.preset: str | None = None
        self.pending: tuple[str, engine.SpinPlan] | None = None


SESSION_COOKIE = "lln_session"
SESSION_HEADER = "X-Session-Id"
MAX_SESSIONS = 256
SESSION_TTL_SECONDS = 3600.0  # idle time before a session is dropped
_SESSION_ID_RE = re.compile(r"[A-Za-z0-9_-]{1,64}")
SESSIONS: "OrderedDict[str, AppState]" = OrderedDict()  # least recently used first
SESSIONS_LOCK = threading.Lock()


def _valid_session_id(raw: str | None) -> str | None:
    raw = (raw or "").strip()
    return raw if _SESSION_ID_RE.fullmatch(raw) else None


def _evict_sessions_locked(now: float) -> None:
    """Drop idle sessions, then the least recently used ones beyond MAX_SESSIONS. Caller holds SESSIONS_LOCK."""
    while SESSIONS and now - next(iter(SESSIONS.values())).last_seen > SESSION_TTL_SECONDS:
        SESSIONS.popitem(last=False)
    while len(SESSIONS) > MAX_SESSIONS:
        SESSIONS.popitem(last=False)


def get_session(request: Request) -> AppState:
    """Resolve this request's AppState from the X-Session-Id header, else the lln_session cookie, else a new session (its cookie is set by no_store)."""
    sid = _valid_session_id(request.headers.get(SESSION_HEADER)) or _valid_session_id(request.cookies.get(SESSION_COOKIE))
    now = time.monotonic()
    with SESSIONS_LOCK:
        _evict_sessions_locked(now)
        if sid is None:
            sid = uuid.uuid4().hex
            request.state.new_session_id = sid
        state = SESSIONS.get(sid)
        if state is None:
            state = SESSIONS[sid] = AppState(sid)
        state.last_seen = now
        SESSIONS.move_to_end(sid)
        _evict_sessions_locked(now)
    return state


app = FastAPI(title="Probability Simulator")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")

# _html_file() injects this inline flag into served HTML. The CSP allows that exact
# script by SHA-256 hash, so local runs keep `script-src 'self'` like _headers.
_INLINE_FLAG_SCRIPT = "window.__LLN_BACKEND__=true;"
BACKEND_FLAG = "<script>" + _INLINE_FLAG_SCRIPT + "</script>"
_BACKEND_FLAG_HASH = base64.b64encode(hashlib.sha256(_INLINE_FLAG_SCRIPT.encode("utf-8")).digest()).decode("ascii")
# Mirror the security headers in _headers so local uvicorn runs match the deployed site.
SECURITY_HEADERS = {
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": (
        "default-src 'self'; "
        "script-src 'self' 'sha256-" + _BACKEND_FLAG_HASH + "'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data:;"
    ),
}


@app.middleware("http")
async def no_store(request: Request, call_next):
    """Never let the browser cache HTML views or API responses, so the UI cannot show stale state."""
    response = await call_next(request)
    for name, value in SECURITY_HEADERS.items():
        response.headers[name] = value
    new_sid = getattr(request.state, "new_session_id", None)
    if new_sid:
        response.set_cookie(SESSION_COOKIE, new_sid, httponly=True, samesite="lax", secure=request.url.scheme == "https")
    path = request.url.path
    if path in ("/", "/index.html", "/lln", "/lln.html", "/explain", "/explain.html", "/playground", "/playground.html", "/questions", "/questions.html", "/montecarlo", "/montecarlo.html", "/montecarlo-guide", "/montecarlo-guide.html", "/privacy", "/privacy.html", "/terms", "/terms.html", "/contact", "/contact.html", "/download", "/download.html") or path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    parts: list[str] = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err.get("loc", []) if p != "body")
        msg = err.get("msg", "invalid value")
        parts.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(status_code=400, content={"detail": "Invalid request: " + "; ".join(parts)})


def slices_payload(variables: list[Variable]) -> list[dict]:
    return [
        {"index": s.index, "name": s.name, "weight": s.weight, "start": s.start, "end": s.end}
        for s in engine.calculate_slices(variables)
    ]


def table_rows(variables: list[Variable]) -> list[dict]:
    probs = engine.calculate_probabilities(variables)
    exp = engine.calculate_experimental(variables)
    total = sum(v.count for v in variables)
    rows: list[dict] = []
    for i, v in enumerate(variables):
        fraction = exp[v.name]
        band = None
        if total > 0:
            low, high = engine.calculate_confidence_band(probs[v.name], total)
            band = [low * 100.0, high * 100.0]
        rows.append(
            {
                "index": i,
                "name": v.name,
                "weight": v.weight,
                "value": v.value,
                "count": v.count,
                "exp_fraction": fraction,
                "exp_pct": fraction * 100.0,
                "theory_pct": probs[v.name] * 100.0,
                "band": band,
            }
        )
    return rows


def build_convergence_payload(variables: list[Variable], selected: str | None) -> dict:
    """
    Convergence data, capped at engine.MAX_PLOT_POINTS samples.
    1-5 variables: all series. 6-9: all series plus a highlighted one.
    More than 9: only the selected series with its 95% band.
    """
    if not variables:
        return {"mode": "none", "message": "No variables yet."}
    x, series = engine.build_convergence(variables, engine.MAX_PLOT_POINTS)
    if not x or not any(n > 0 for n in x):
        return {"mode": "none", "message": "No history yet. Run some spins."}
    probs = engine.calculate_probabilities(variables)
    count = len(variables)
    sel = resolve_selected(variables, selected)
    chosen = variables[sel]
    if count <= MUTED_MAX:
        return {
            "mode": "standard" if count <= MULTI_COLOR_MAX else "muted",
            "x": x,
            "selected": chosen.name,
            "selected_index": sel,
            "series": [
                {"index": i, "name": v.name, "y": series[v.name], "p": probs[v.name] * 100.0}
                for i, v in enumerate(variables)
            ],
        }
    p = probs[chosen.name]
    keep = [i for i, n in enumerate(x) if n > 0]
    xs = [x[i] for i in keep]
    ys = [series[chosen.name][i] for i in keep]
    lows: list[float] = []
    highs: list[float] = []
    for n in xs:
        low, high = band_bounds(p, n)
        lows.append(low * 100.0)
        highs.append(high * 100.0)
    return {
        "mode": "band",
        "selected": chosen.name,
        "selected_index": sel,
        "x": xs,
        "y": ys,
        "low": lows,
        "high": highs,
        "p": p * 100.0,
    }


def build_state(state: AppState) -> dict:
    """Single source of truth sent to the browser after every change."""
    variables = state.variables
    count = len(variables)
    spin_error: str | None = None
    try:
        engine.validate_variables(variables)
    except ValueError as exc:
        spin_error = str(exc)
    if count <= MULTI_COLOR_MAX:
        selector_mode = "none"
    elif count <= MUTED_MAX:
        selector_mode = "highlight"
    else:
        selector_mode = "band"
    selected_name = variables[resolve_selected(variables, state.selected)].name if variables else None
    total_weight: float | None = sum(v.weight for v in variables)
    if total_weight is not None and not math.isfinite(total_weight):
        total_weight = None
    return {
        "session": state.session,
        "revision": state.revision,
        "variables": table_rows(variables),
        "total_spins": sum(v.count for v in variables),
        "total_weight": total_weight,
        "active_preset": state.preset,
        "slices": slices_payload(variables),
        "show_labels": count <= LABEL_LIMIT,
        "can_spin": spin_error is None,
        "spin_error": spin_error,
        "selected": selected_name,
        "selector_mode": selector_mode,
        "convergence": build_convergence_payload(variables, state.selected),
        "limits": {
            "max_n": MAX_WEB_N,
            "max_variables": engine.MAX_VARIABLES,
            "label_limit": LABEL_LIMIT,
            "multi_color_max": MULTI_COLOR_MAX,
            "muted_max": MUTED_MAX,
            "max_plot_points": engine.MAX_PLOT_POINTS,
        },
    }


def replace_variables(state: AppState, config: list[dict], preset: str | None = None) -> dict:
    """Swap in a brand-new variable set (fresh counts and history) and return the new state."""
    with state.lock:
        try:
            new_variables = engine.create_variables(config)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        state.variables = new_variables
        state.selected = None
        state.preset = preset
        state.pending = None
        state.revision += 1
        return build_state(state)


def _html_file(filename: str) -> HTMLResponse:
    path = BASE_DIR / filename
    if not path.is_file():
        raise HTTPException(status_code=500, detail=f"{filename} not found next to web_app.py.")
    html = path.read_text(encoding="utf-8")
    # Mark backend-served pages so the client only calls /api/* when FastAPI is present.
    html = re.sub(r"(<head(?:\s[^>]*)?>)", r"\1" + BACKEND_FLAG, html, count=1, flags=re.IGNORECASE)
    return HTMLResponse(content=html)


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
def index() -> FileResponse:
    return _html_file("index.html")


@app.get("/lln", include_in_schema=False)
@app.get("/lln.html", include_in_schema=False)
def lln() -> FileResponse:
    return _html_file("lln.html")


@app.get("/explain", include_in_schema=False)
@app.get("/explain.html", include_in_schema=False)
def explain() -> FileResponse:
    return _html_file("lln.html")


@app.get("/playground", include_in_schema=False)
@app.get("/playground.html", include_in_schema=False)
def playground() -> FileResponse:
    return _html_file("playground.html")


@app.get("/questions", include_in_schema=False)
@app.get("/questions.html", include_in_schema=False)
def questions() -> FileResponse:
    return _html_file("questions.html")


@app.get("/montecarlo", include_in_schema=False)
@app.get("/montecarlo.html", include_in_schema=False)
def montecarlo() -> FileResponse:
    return _html_file("montecarlo.html")


@app.get("/montecarlo-guide", include_in_schema=False)
@app.get("/montecarlo-guide.html", include_in_schema=False)
def montecarlo_guide() -> FileResponse:
    return _html_file("montecarlo-guide.html")


@app.get("/privacy", include_in_schema=False)
@app.get("/privacy.html", include_in_schema=False)
def privacy() -> FileResponse:
    return _html_file("privacy.html")


@app.get("/terms", include_in_schema=False)
@app.get("/terms.html", include_in_schema=False)
def terms() -> FileResponse:
    return _html_file("terms.html")


@app.get("/contact", include_in_schema=False)
@app.get("/contact.html", include_in_schema=False)
def contact() -> FileResponse:
    return _html_file("contact.html")


@app.get("/download", include_in_schema=False)
@app.get("/download.html", include_in_schema=False)
def download() -> FileResponse:
    return _html_file("download.html")


@app.get("/favicon.ico", include_in_schema=False)
def favicon() -> Response:
    return Response(status_code=204)


@app.get("/api/presets")
def get_presets() -> dict:
    return {"presets": [{"name": name, "variables": config} for name, config in PRESETS.items()]}


@app.get("/api/state")
def get_state(state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        return build_state(state)


@app.get("/api/variables")
def get_variables(state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        return {"variables": table_rows(state.variables)}


@app.post("/api/variables")
def set_variables(req: VariablesIn, state: AppState = Depends(get_session)) -> dict:
    return replace_variables(state, [{"name": v.name, "weight": v.weight, "value": v.value} for v in req.variables], preset=req.preset)


@app.post("/api/variables/add")
def add_variable(req: VariableIn, state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        config = [{"name": v.name, "weight": v.weight, "value": v.value} for v in state.variables]
        config.append({"name": req.name, "weight": req.weight, "value": req.value})
        try:
            new_variables = engine.create_variables(config)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        state.variables = new_variables
        state.preset = None
        state.pending = None
        state.revision += 1
        return build_state(state)


@app.post("/api/variables/clear")
def clear_variables(state: AppState = Depends(get_session)) -> dict:
    return replace_variables(state, [])


@app.put("/api/variables/{name:path}/value")
def update_variable_value(name: str, req: ValueIn, state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        variable = next((v for v in state.variables if v.name == name), None)
        if variable is None:
            raise HTTPException(status_code=404, detail=f"No variable named {name!r}.")
        variable.value = req.value
        state.revision += 1
        return build_state(state)


@app.put("/api/variables/{name:path}")
def update_variable(name: str, req: WeightIn, state: AppState = Depends(get_session)) -> dict:
    """Change one variable's weight. Counts reset because the distribution changed."""
    with state.lock:
        if not any(v.name == name for v in state.variables):
            raise HTTPException(status_code=404, detail=f"No variable named {name!r}.")
        config = [
            {"name": v.name, "weight": req.weight if v.name == name else v.weight, "value": v.value}
            for v in state.variables
        ]
        try:
            new_variables = engine.create_variables(config)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        state.variables = new_variables
        state.preset = None
        state.pending = None
        state.revision += 1
        return build_state(state)


@app.delete("/api/variables/{name:path}")
def remove_variable(name: str, state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        remaining = [v for v in state.variables if v.name != name]
        if len(remaining) == len(state.variables):
            raise HTTPException(status_code=404, detail=f"No variable named {name!r}.")
        engine.reset_variables(remaining)
        state.variables = remaining
        if state.selected == name:
            state.selected = None
        state.preset = None
        state.pending = None
        state.revision += 1
        return build_state(state)


@app.post("/api/generate")
def generate(req: GenerateIn, state: AppState = Depends(get_session)) -> dict:
    if req.k < 1:
        raise HTTPException(status_code=400, detail="K must be at least 1.")
    if req.k > engine.MAX_VARIABLES:
        raise HTTPException(status_code=400, detail=f"K must not exceed {engine.MAX_VARIABLES}.")
    return replace_variables(state, [{"name": f"Var {i}", "weight": 1} for i in range(1, req.k + 1)])


@app.post("/api/preset")
def load_preset(req: PresetIn, state: AppState = Depends(get_session)) -> dict:
    config = PRESETS.get(req.name)
    if config is None:
        raise HTTPException(status_code=404, detail=f"Unknown preset {req.name!r}.")
    return replace_variables(state, config, preset=req.name)


@app.post("/api/selected")
def set_selected(req: SelectIn, state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        if req.name is not None and not any(v.name == req.name for v in state.variables):
            raise HTTPException(status_code=400, detail=f"No variable named {req.name!r}.")
        state.selected = req.name
        state.revision += 1
        return build_state(state)


@app.post("/api/spin")
@simulation_slot
def spin(req: SpinIn, state: AppState = Depends(get_session)) -> dict:
    """Draw N outcomes, or replay client outcomes (ordered `outcomes` list), in memory. Stats are NOT updated until /api/spin/commit."""
    if req.n > MAX_WEB_N:
        raise HTTPException(status_code=400, detail=f"N must not exceed {MAX_WEB_N:,}.")
    with state.lock:
        try:
            n = engine.validate_n(req.n)
            engine.validate_variables(state.variables)
            has_legacy = req.added_counts is not None or req.winner_index is not None
            if req.outcomes is not None:
                if has_legacy:
                    raise ValueError("Provide either outcomes or added_counts and winner_index, not both.")
                if len(req.outcomes) != n:
                    raise ValueError("outcomes must contain N entries.")
                plan = engine.plan_from_outcomes(state.variables, req.outcomes)
            elif has_legacy:
                if req.added_counts is None or req.winner_index is None:
                    raise ValueError("Both added_counts and winner_index must be provided.")
                if len(req.added_counts) != len(state.variables):
                    raise ValueError("added_counts must match the number of variables.")
                if any(isinstance(count, bool) or not isinstance(count, int) or count < 0 for count in req.added_counts):
                    raise ValueError("added_counts must contain non-negative integers.")
                if sum(req.added_counts) + 1 != n:
                    raise ValueError("added_counts must sum to N - 1.")
                if isinstance(req.winner_index, bool) or not isinstance(req.winner_index, int) or not 0 <= req.winner_index < len(state.variables):
                    raise ValueError("winner_index is out of range.")
                if state.variables[req.winner_index].weight <= 0:
                    raise ValueError("winner_index must refer to a positive-weight variable.")
                if any(count > 0 and variable.weight <= 0 for count, variable in zip(req.added_counts, state.variables)):
                    raise ValueError("added_counts cannot include zero-weight variables.")
                slices = engine.calculate_slices(state.variables)
                target = slices[req.winner_index]
                width = target.end - target.start
                if width <= 0:
                    raise HTTPException(status_code=400, detail="Weights are too extreme to draw the wheel.")
                final_angle = target.start + width * (0.05 + 0.9 * random.random())
                plan = engine.SpinPlan(
                    n=n,
                    names=tuple(v.name for v in state.variables),
                    base_counts=tuple(v.count for v in state.variables),
                    added_counts=list(req.added_counts),
                    final_index=req.winner_index,
                    final_angle=final_angle,
                    checkpoints=[],
                    checkpoint_spins=[],
                )
            else:
                plan = engine.plan_simulation(state.variables, n, req.seed)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        token = uuid.uuid4().hex
        state.pending = (token, plan)
        return {
            "token": token,
            "n": n,
            "precomputed": n - 1,
            "final_angle": plan.final_angle,
            "angles": engine.spin_angles(plan.final_angle, frames=SPIN_FRAMES, rotations=SPIN_ROTATIONS),
            "winner": state.variables[plan.final_index].name,
            "winner_index": plan.final_index,
            "added_counts": plan.added_counts,
            "slices": slices_payload(state.variables),
            "show_labels": len(state.variables) <= LABEL_LIMIT,
        }


@app.post("/api/spin/commit")
def commit_spin(req: CommitIn, state: AppState = Depends(get_session)) -> dict:
    """Apply the pending plan once the client's final spin animation has finished."""
    with state.lock:
        pending = state.pending
        if pending is None or pending[0] != req.token:
            raise HTTPException(status_code=409, detail="No matching spin is pending.")
        state.pending = None
        try:
            engine.apply_plan(state.variables, pending[1])
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc))
        state.revision += 1
        return build_state(state)


@app.post("/api/spin/cancel")
def cancel_spin(state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        state.pending = None
        return build_state(state)


@app.post("/api/reset")
def reset(state: AppState = Depends(get_session)) -> dict:
    with state.lock:
        engine.reset_variables(state.variables)
        state.pending = None
        state.revision += 1
        return build_state(state)


@app.post("/api/batch")
@simulation_slot
def batch(req: BatchIn, state: AppState = Depends(get_session)) -> dict:
    """M independent N-spin simulations on the active weights. Session state is untouched.

    Fast path: one vectorized multinomial draw per trial (numpy) — statistically identical
    to spinning the weighted wheel N times. Fallback: a single bisect pass over the
    cumulative probabilities. Both preserve exact trial counts, spin counts and the
    engine's theoretical p values, without rebuilding variables/history per trial.
    """
    if not 1 <= req.trials <= 50:
        raise HTTPException(status_code=400, detail="Trials must be between 1 and 50.")
    if not 1 <= req.spins_per_trial <= 100000:
        raise HTTPException(status_code=400, detail="Spins per trial must be between 1 and 100000.")
    with state.lock:
        variables = state.variables
        if req.variables is not None:
            try:
                variables = engine.create_variables([{"name": v.name, "weight": v.weight, "value": v.value} for v in req.variables])
                engine.validate_variables(variables)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))
        else:
            try:
                engine.validate_variables(variables)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc))
        config = [{"name": v.name, "weight": v.weight} for v in variables]
        probs = engine.calculate_probabilities(variables)
    if not config:
        raise HTTPException(status_code=400, detail="Add at least one variable before running a batch.")
    names = [c["name"] for c in config]
    p = [probs[n] for n in names]
    n, k = req.spins_per_trial, len(names)

    if np is not None:
        p_arr = np.asarray(p, dtype=np.float64)
        total = float(p_arr.sum())
        if not (math.isfinite(total) and total > 0):
            raise HTTPException(status_code=400, detail="Total probability is zero — check the variable weights.")
        p_arr = p_arr / total
        if p_arr.size > 1 and (float(p_arr[:-1].sum()) > 1.0 or float(p_arr.sum()) > 1.0):
            p_arr = p_arr / np.nextafter(max(float(p_arr[:-1].sum()), float(p_arr.sum())), np.inf)
        trial_counts = np.random.default_rng().multinomial(n, p_arr, size=req.trials).tolist()
    else:
        cum: list[float] = []
        acc = 0.0
        for x in p:
            acc += x
            cum.append(acc)
        if not acc > 0:
            raise HTTPException(status_code=400, detail="Total probability is zero — check the variable weights.")
        trial_counts = []
        for _ in range(req.trials):
            counts = [0] * k
            for _ in range(n):
                j = bisect.bisect_right(cum, random.random() * acc)
                counts[j if j < k else k - 1] += 1
            trial_counts.append(counts)

    trials = [
        {
            "index": i,
            "counts": counts,
            "frequencies": [c / (sum(counts) or 1) for c in counts],
        }
        for i, counts in enumerate(trial_counts)
    ]
    return {
        "names": names,
        "p": p,
        "trials": trials,
        "trial_count": req.trials,
        "spins_per_trial": n,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8001)

    
