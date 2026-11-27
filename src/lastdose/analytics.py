"""Analytical helpers: screening formula, Pareto dominance, paired bootstrap, recovery
censoring, adaptive replication rule."""
from __future__ import annotations
import math
import numpy as np


def screening_margin(shelf_life: int, f: float, c_e0: float, c_e1: float, c_e2: float,
                     d: float = 1.0, tau_in: float = 10, near: int = 90) -> float:
    """Spec 7.2: M = floor(f*SL) - tau_in - (C_E0 + C_E1 + C_E2)/d - NE. Screening only:
    a positive margin is not proof of zero expiry risk under uncertainty."""
    return math.floor(f * shelf_life) - tau_in - (c_e0 + c_e1 + c_e2) / d - near


def pareto_front(points: list[dict], keys=("uncovered_dde", "expiry_aed", "avg_inventory_aed")) -> list[bool]:
    """Non-dominance on minimisation of all keys. Ties do not dominate."""
    n = len(points)
    eff = [True] * n
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            le = all(points[j][k] <= points[i][k] for k in keys)
            lt = any(points[j][k] < points[i][k] for k in keys)
            if le and lt:
                eff[i] = False
                break
    return eff


def paired_bootstrap(diffs: list[float], n_boot: int = 2000, seed: int = 7) -> dict:
    a = np.asarray([x for x in diffs if x == x], dtype=float)
    if len(a) == 0:
        return {"mean": None, "lo": None, "hi": None, "n": 0}
    if len(a) == 1:
        return {"mean": float(a[0]), "lo": None, "hi": None, "n": 1}
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(a), size=(n_boot, len(a)))
    means = a[idx].mean(axis=1)
    return {"mean": float(a.mean()), "lo": float(np.percentile(means, 2.5)),
            "hi": float(np.percentile(means, 97.5)), "n": int(len(a))}


def adaptive_stop(diffs: list[float], rel: float, abs_tol: float, max_reps: int) -> bool:
    """Stop when 95% half-width <= max(rel*|mean|, abs_tol), or at max_reps (ED-06)."""
    n = len(diffs)
    if n >= max_reps:
        return True
    if n < 3:
        return False
    a = np.asarray(diffs, dtype=float)
    hw = 1.96 * a.std(ddof=1) / math.sqrt(n)
    return bool(hw <= max(rel * abs(a.mean()), abs_tol))


def recovery_time(series: list[float], start: int, threshold: float, run: int = 7) -> tuple[int, bool]:
    """First day >= start from which series stays >= threshold for `run` consecutive days.
    Returns (days_from_start, recovered). If never, returns (len-start, False) - censored,
    never silently dropped (ED-05)."""
    count = 0
    for t in range(start, len(series)):
        if series[t] >= threshold:
            count += 1
            if count >= run:
                return t - run + 1 - start, True
        else:
            count = 0
    return len(series) - start, False
