"""Conditional depletion forecasts for The Last Dose Countdown.

Uses only information available at the forecast date: usable stock (released, unexpired),
known pipeline (orders counted in IP with promised dates, delayed past the planner's
estimated disruption end when the planner knows of a disruption), and the rolling demand
forecast. Never uses realised future trajectories (ED-11).
"""
from __future__ import annotations
import numpy as np


def depletion_forecast(usable: int, mu: float, sigma: float, arrivals: list[tuple[int, int]],
                       horizon: int = 90, paths: int = 300, seed: int = 0,
                       checkpoints=(7, 14, 30, 60)) -> dict:
    if mu <= 0:
        return {"available": False, "reason": "no demand forecast"}
    rng = np.random.default_rng(seed)
    var = max(sigma ** 2, mu + 1e-9)
    # negative binomial moment match (var > mean); fall back to Poisson
    if var > mu * 1.0001:
        p = mu / var
        n = mu * p / (1 - p)
        dem = rng.negative_binomial(n, p, size=(paths, horizon))
    else:
        dem = rng.poisson(mu, size=(paths, horizon))
    inflow = np.zeros(horizon)
    for day, q in arrivals:
        if 0 <= day < horizon:
            inflow[day] += q
    stock = np.full(paths, float(usable))
    depleted_day = np.full(paths, -1)
    for d in range(horizon):
        stock = stock + inflow[d] - dem[:, d]
        newly = (stock < 0) & (depleted_day < 0)
        depleted_day[newly] = d + 1
        stock = np.maximum(stock, 0)
    probs = {int(c): float(np.mean((depleted_day > 0) & (depleted_day <= c))) for c in checkpoints}
    dd = depleted_day[depleted_day > 0]
    q = {k: (int(np.percentile(dd, v)) if len(dd) >= max(10, paths * 0.1) else None)
         for k, v in (("p10", 10), ("p50", 50), ("p90", 90))}
    return {"available": True, "usable": int(usable), "mu": round(mu, 3),
            "p_deplete": probs, "depletion_day_quantiles": q,
            "share_depleting_within_horizon": float(np.mean(depleted_day > 0)),
            "arrivals": [[int(a), int(b)] for a, b in arrivals if 0 <= a < horizon]}
