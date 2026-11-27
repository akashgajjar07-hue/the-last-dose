"""Supplier dependency graph metrics (spec 9.7). HHI and N_eff per level, never blended."""
from __future__ import annotations
from collections import defaultdict

LEVELS = ["agent", "mah", "manufacturer", "facility", "api", "route"]


def hhi(shares: list[float]) -> float:
    s = sum(shares)
    if s <= 0:
        return float("nan")
    return sum((x / s) ** 2 for x in shares)


def n_eff(shares: list[float]) -> float:
    h = hhi(shares)
    return 1.0 / h if h == h and h > 0 else 0.0


def level_shares(paths: list[dict]) -> dict[str, list[float]]:
    """paths: list of supply paths, each {'share': w, 'agent':..., 'facility':..., ...}.
    Returns per-level aggregated shares by node."""
    out = {}
    for lvl in LEVELS:
        agg = defaultdict(float)
        for p in paths:
            agg[p[lvl]] += p["share"]
        out[lvl] = list(agg.values())
    return out


def concentration(paths: list[dict]) -> dict:
    shares = level_shares(paths)
    res = {lvl: {"hhi": round(hhi(v), 4), "n_eff": round(n_eff(v), 3)} for lvl, v in shares.items()}
    limiting = min(LEVELS, key=lambda l: res[l]["n_eff"])
    res["independence_score"] = res[limiting]["n_eff"]
    res["limiting_level"] = limiting
    return res


def independence_class(score: float) -> int:
    """Map independence score to PP points band: <1.5 -> 1, <2.5 -> 2, else 3."""
    if score < 1.5:
        return 1
    if score < 2.5:
        return 2
    return 3
