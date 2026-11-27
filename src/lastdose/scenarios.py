"""Realise scenario events with deterministically keyed randomness (CRN, ED-07).

Events are exogenous: they depend only on (seed, replication, scenario), never on policy.
"""
from __future__ import annotations
import numpy as np


def _r(seed, *key):
    return np.random.default_rng([seed, *key])


def realise_events(scn_id: str, scn: dict, catalog: dict, a: dict, warm: int, eval_days: int,
                   rep: int, seed: int = 2026) -> list[dict]:
    rng = _r(seed, 77, rep, int(scn_id[1:]))
    events = []
    lo = warm + min(120, max(10, eval_days // 4))
    hi = warm + max(lo - warm + 1, min(420, eval_days - 90))
    base_onset = int(rng.integers(lo, hi))
    for k, ev in enumerate(scn.get("events", [])):
        d0, d1 = ev.get("duration", [60, 60])
        dur = int(rng.integers(d0, d1 + 1))
        onset = base_onset
        if "offset" in ev:
            onset += int(rng.integers(ev["offset"][0], ev["offset"][1] + 1))
        e = {"id": f"{scn_id}-{k}", "type": ev["type"], "onset": onset, "duration": dur,
             "end": onset + dur}
        if ev["type"] in ("facility", "quality"):
            e["facility"] = catalog["largest_facility"]
            e["capacity"] = ev.get("capacity", 0.0)
            e["lookback"] = ev.get("lookback_days", 0)
            e["surge"] = ev.get("surge", 1.0)
        elif ev["type"] == "route":
            e["route"] = ev["target"]
            e["lt_mult"] = float(rng.uniform(*ev["lead_time_mult"]))
            e["cold_capacity"] = float(rng.uniform(*ev["cold_capacity"]))
        elif ev["type"] == "demand":
            e["klass"] = ev["target"].replace("class_", "")
            e["multiplier"] = ev["multiplier"]
            e["hospitals"] = ev.get("hospitals", [0])
        elif ev["type"] == "freshness":
            e["onset"] = warm  # applies across the evaluation window
            e["end"] = warm + eval_days
            e["duration"] = eval_days
            e["fraction"] = ev["arrival_fraction"]
        n = a["notice"]
        foreseeable = rng.random() < n["foreseeable_share"]
        if ev["type"] in ("freshness",):
            notice = e["onset"]
            foreseeable = False
        elif foreseeable:
            notice = max(0, e["onset"] - n["foreseeable_lead_days"])
        else:
            notice = e["onset"] + n["emergent_delay_days"]
        e["notice_type"] = "foreseeable_90d" if foreseeable else ("none" if ev["type"] == "freshness" else "emergent_48h")
        e["notice_to_doh"] = notice
        e["planner_knows"] = notice + n["internal_lag_days"]
        e["est_duration"] = int(round(dur * rng.uniform(*n["duration_estimate_error"])))
        e["recovery_known"] = e["end"] + n["internal_lag_days"]
        events.append(e)
    return events


def background_agent_outages(agent_ids: list[int], a: dict, T: int, rep: int, seed: int = 2026) -> dict:
    """Agent logistics outages (all scenarios, all policies). Rate is ASSUMED, not estimated."""
    u = a["upstream"]
    out = {}
    for ag in agent_ids:
        rng = _r(seed, 91, rep, ag)
        n = rng.poisson(u["background_agent_outage_rate_per_year"] * T / 365)
        spans = []
        for _ in range(n):
            s = int(rng.integers(0, T))
            d = int(rng.integers(u["background_agent_outage_days"][0], u["background_agent_outage_days"][1] + 1))
            spans.append((s, s + d, s + a["notice"]["emergent_delay_days"] + a["notice"]["internal_lag_days"]))
        out[ag] = spans
    return out


def affected_skus(events: list[dict], catalog: dict) -> set[int]:
    aff = set()
    for e in events:
        for s in catalog["skus"]:
            if e["type"] in ("facility", "quality") and any(f["facility"] == e["facility"] for f in s["facilities"]):
                aff.add(s["sku"])
            elif e["type"] == "route" and any(f["route"] == e["route"] for f in s["facilities"]):
                aff.add(s["sku"])
            elif e["type"] == "demand" and s["therapeutic_class"] == e["klass"]:
                aff.add(s["sku"])
            elif e["type"] == "freshness":
                aff.add(s["sku"])
    return aff
