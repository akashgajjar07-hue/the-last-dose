"""Experiment orchestration: main policy comparison, factorial ablation, recovery variants,
Resilience Paradox grid, sensitivity, budget-matched comparison and replay traces.

Results are cached per run under results/replications/<hash>.json (deterministic config
hash) so execution is resumable. Exogenous randomness is keyed (CRN) - see simulation.py.
"""
from __future__ import annotations
import copy
import json
import math
import os
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from .config import ROOT, config_hash, override
from .data_gen import build_catalog
from .simulation import run_one
from .analytics import paired_bootstrap, adaptive_stop, pareto_front, screening_margin

RES = ROOT / "results"
METRICS = ["fill_rate", "worst_site_fill", "worst_site_pp1_fill", "stockout_site_sku_days", "uncovered_dde",
           "expiry_aed", "e0_expiry_aed", "avg_inventory_aed", "avg_e0_inventory_aed", "holding_cost_aed",
           "procurement_aed", "premium_aed", "transfer_aed", "fees_aed", "operating_cost_aed",
           "near_expiry_receipt_rate", "mean_remaining_shelf_at_issue", "otif", "aff_fill_rate",
           "service_recovery_days", "inventory_recovery_days", "peak_ip_over_s", "excess_cover_days",
           "transfers", "transfers_needing_approval", "transfers_blocked_reserve", "destroyed_aed",
           "cancelled_units", "deferrals", "writedowns", "spot_orders", "no_feasible_orders"]


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def _task(args):
    catalog, cfg, scn, pol, rep, kw, path = args
    if path and Path(path).exists():
        with open(path) as fh:
            return json.load(fh)
    summary, trace, _ = run_one(catalog, cfg, scn, pol, rep, **kw)
    if path:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w") as fh:
            json.dump(summary, fh)
    return summary


def _workers(cfg):
    w = cfg["profile"].get("workers", 0)
    return w if w and w > 0 else max(1, (os.cpu_count() or 2))


def run_many(catalog, cfg, specs, tag):
    """specs: list of (scenario, policy, rep, kw). Parallel, cached."""
    tasks = []
    for scn, pol, rep, kw in specs:
        h = config_hash(cfg["assumptions"], cfg["profile"]["warmup_days"], cfg["profile"]["eval_days"],
                        cfg["policies"].get(pol), cfg["scenarios"][scn], catalog["skus"][0]["code"],
                        len(catalog["skus"]), len(catalog["sites"]), scn, pol, rep,
                        {k: v for k, v in kw.items() if k != "check"})
        tasks.append((catalog, cfg, scn, pol, rep, kw, str(RES / "replications" / tag / f"{h}.json")))
    n = _workers(cfg)
    t0 = time.time()
    if n == 1 or len(tasks) == 1:
        out = [_task(t) for t in tasks]
    else:
        with ProcessPoolExecutor(max_workers=n) as ex:
            out = list(ex.map(_task, tasks, chunksize=1))
    log(f"{tag}: {len(tasks)} runs in {time.time() - t0:.1f}s ({n} workers)")
    return out


def aggregate(rows, keys=("scenario", "policy")):
    groups = {}
    for r in rows:
        groups.setdefault(tuple(r[k] for k in keys), []).append(r)
    out = []
    for g, rs in sorted(groups.items()):
        rec = dict(zip(keys, g))
        rec["n_reps"] = len(rs)
        for mname in METRICS:
            vals = [r.get(mname) for r in rs if r.get(mname) is not None]
            if vals:
                a = np.asarray(vals, dtype=float)
                rec[mname] = float(a.mean())
                rec[mname + "_sd"] = float(a.std(ddof=1)) if len(a) > 1 else None
            else:
                rec[mname] = None
        rec["service_recovered_share"] = (np.mean([1.0 if r.get("service_recovered") else 0.0 for r in rs
                                                   if r.get("service_recovered") is not None])
                                          if any(r.get("service_recovered") is not None for r in rs) else None)
        rec["inventory_recovered_share"] = (np.mean([1.0 if r.get("inventory_recovered") else 0.0 for r in rs
                                                     if r.get("inventory_recovered") is not None])
                                            if any(r.get("inventory_recovered") is not None for r in rs) else None)
        out.append(rec)
    return out


def paired_effects(rows, baseline="P0", metrics=("uncovered_dde", "expiry_aed", "avg_inventory_aed",
                                                  "worst_site_fill", "fill_rate", "operating_cost_aed")):
    by = {}
    for r in rows:
        by[(r["scenario"], r["policy"], r["rep"])] = r
    scns = sorted({r["scenario"] for r in rows})
    pols = sorted({r["policy"] for r in rows})
    out = []
    for s in scns:
        for p in pols:
            if p == baseline:
                continue
            for mt in metrics:
                diffs = []
                for (ss, pp, rep), r in by.items():
                    if ss == s and pp == p and (s, baseline, rep) in by:
                        a, b = r.get(mt), by[(s, baseline, rep)].get(mt)
                        if a is not None and b is not None:
                            diffs.append(a - b)
                ci = paired_bootstrap(diffs)
                out.append({"scenario": s, "policy": p, "metric": mt, **ci})
    return out


def main_comparison(catalog, cfg):
    p = cfg["profile"]
    scns, pols = p["scenarios"], p["policies"]
    rows = []
    if "adaptive" in p:
        ad = p["adaptive"]
        for s in scns:
            reps_done = 0
            while True:
                batch = range(reps_done, reps_done + ad["batch"])
                rows += run_many(catalog, cfg, [(s, q, r, {}) for q in pols for r in batch], f"main_{s}")
                reps_done += ad["batch"]
                diffs = [x["uncovered_dde"] - y["uncovered_dde"] for x in rows for y in rows
                         if x["scenario"] == s and y["scenario"] == s and x["rep"] == y["rep"]
                         and x["policy"] == "P2" and y["policy"] == "P0"]
                if reps_done >= ad["min_reps"] and adaptive_stop(diffs, ad["rel_halfwidth"], ad["abs_tolerance"], ad["max_reps"]):
                    break
    else:
        specs = [(s, q, r, {}) for s in scns for q in pols for r in range(p["replications"])]
        rows = run_many(catalog, cfg, specs, "main")
    return rows


def factorial(catalog, cfg, sku_ids):
    p = cfg["profile"]["factorial"]
    c = copy.deepcopy(cfg)
    cells = []
    for b in (False, True):
        for rd in (False, True):
            for so in ("single", "dual_agent", "independent"):
                pid = f"F-B{int(b)}-R{int(rd)}-{so}"
                c["policies"][pid] = {"name": pid, "buffer": b, "redistribution": rd, "sourcing": so,
                                      "allocation": "cover_equalisation" if rd else "proportional"}
                cells.append(pid)
    specs = [(s, pid, r, {"sku_ids": sku_ids}) for s in cfg["profile"]["scenarios"] for pid in cells for r in range(p["reps"])]
    return run_many(catalog, c, specs, "factorial")


def recovery_variants(catalog, cfg, sku_ids):
    reps = cfg["profile"]["recovery"]["reps"]
    specs = []
    for wd in (True, False):
        for cn in (False, True):
            for df in (False, True):
                v = {"writedown": wd, "cancel": cn, "defer": df}
                vid = f"WD{int(wd)}-C{int(cn)}-D{int(df)}"
                for r in range(reps):
                    specs.append(("S6", "P0", r, {"sku_ids": sku_ids, "variant": v, "_vid": vid}))
    rows = run_many(catalog, cfg, [(a, b, c, {k: v for k, v in d.items() if k != "_vid"}) for a, b, c, d in specs], "recovery")
    for row, sp in zip(rows, specs):
        row["variant"] = sp[3]["_vid"]
    return rows


def _paradox_catalog(cfg, sl):
    cat = build_catalog(8, cfg["profile"]["n_hospitals"], cfg["assumptions"], seed=4242)
    s = copy.deepcopy(cat["skus"][0])
    s.update({"shelf_life_days": sl, "storage_class": "CRT", "controlled": False, "pack_size": 1, "moq": 1,
              "planning_priority": 1, "facilities": [dict(cat["skus"][0]["facilities"][0], share=1.0)]})
    mu = [8.0 * (1.5 if k < 2 else 1.0) for k in range(cfg["profile"]["n_hospitals"])]
    s["mu"] = mu
    s["mu_network"] = sum(mu)
    s["mu_market"] = sum(mu) / cfg["assumptions"]["network"]["share_of_abu_dhabi_market"]
    s["sku"] = 0
    s["independent"] = None
    cat["skus"] = [s]
    cat["largest_facility"] = s["facilities"][0]["facility"]
    return cat


def paradox(cfg):
    p = cfg["profile"]["paradox"]
    if p.get("grid") == "small":
        grid = {"sl": [365, 730], "f": [0.6667], "e0": [0, 180], "e1": [False], "hmin": [False], "d": [1.0], "scn": ["S0", "S1"]}
    else:
        grid = {"sl": [365, 540, 730, 1095], "f": [0.6667, 0.8, 0.9], "e0": [0, 90, 180], "e1": [False, True],
                "hmin": [False, True], "d": [0.7, 1.0, 1.3], "scn": ["S0", "S1"]}
    rows = []
    for sl in grid["sl"]:
        cat = _paradox_catalog(cfg, sl)
        specs, meta = [], []
        for f in grid["f"]:
            for e0 in grid["e0"]:
                for e1 in grid["e1"]:
                    for hm in grid["hmin"]:
                        for d in grid["d"]:
                            for scn in grid["scn"]:
                                reg = {"e0_floor_days": e0, "e1_floor": e1, "hmin": hm, "arrival_fraction": f, "demand_shift": d}
                                for r in range(p["reps"]):
                                    specs.append((scn, "P0", r, {"regulatory": reg}))
                                    meta.append({"sl": sl, "f": f, "e0": e0, "e1": e1, "hmin": hm, "d": d, "scenario": scn, "rep": r})
        out = run_many(cat, cfg, specs, f"paradox_sl{sl}")
        for m, o in zip(meta, out):
            c_e1 = 30 + (180 if m["e1"] else 0)
            c_e2 = 21 if not m["hmin"] else 90
            m.update({k: o.get(k) for k in ("fill_rate", "expiry_aed", "e0_expiry_aed", "near_expiry_receipt_rate",
                                             "mean_remaining_shelf_at_issue", "avg_inventory_aed", "avg_e0_inventory_aed",
                                             "aff_fill_rate", "expired_units", "e0_expired_units")})
            m["screening_margin"] = screening_margin(m["sl"], m["f"], m["e0"], c_e1, c_e2, m["d"])
            m["e0_label"] = "compliant approximation (180 d)" if m["e0"] == 180 else "analytical counterfactual"
            rows.append(m)
    # aggregate over reps
    agg = {}
    for r in rows:
        k = tuple(r[x] for x in ("sl", "f", "e0", "e1", "hmin", "d", "scenario"))
        agg.setdefault(k, []).append(r)
    cells = []
    for k, rs in agg.items():
        c = {x: rs[0][x] for x in ("sl", "f", "e0", "e1", "hmin", "d", "scenario", "screening_margin", "e0_label")}
        for mt in ("fill_rate", "expiry_aed", "e0_expiry_aed", "near_expiry_receipt_rate", "mean_remaining_shelf_at_issue",
                   "avg_inventory_aed", "avg_e0_inventory_aed", "expired_units", "e0_expired_units"):
            vals = [r[mt] for r in rs if r.get(mt) is not None]
            c[mt] = float(np.mean(vals)) if vals else None
        c["n_reps"] = len(rs)
        cells.append(c)
    # availability gain of the floor under disruption vs expiry cost under normal ops
    gains = []
    for c in cells:
        if c["scenario"] != "S1" or c["e0"] == 0:
            continue
        base = next((x for x in cells if x["scenario"] == "S1" and x["e0"] == 0 and
                     all(x[k] == c[k] for k in ("sl", "f", "e1", "hmin", "d"))), None)
        norm = next((x for x in cells if x["scenario"] == "S0" and x["e0"] == c["e0"] and
                     all(x[k] == c[k] for k in ("sl", "f", "e1", "hmin", "d"))), None)
        norm0 = next((x for x in cells if x["scenario"] == "S0" and x["e0"] == 0 and
                      all(x[k] == c[k] for k in ("sl", "f", "e1", "hmin", "d"))), None)
        if base and norm and norm0 and None not in (c["fill_rate"], base["fill_rate"]):
            gains.append({k: c[k] for k in ("sl", "f", "e0", "e1", "hmin", "d")} | {
                "availability_gain_pp": 100 * (c["fill_rate"] - base["fill_rate"]),
                "normal_ops_extra_expiry_aed_total": (norm["expiry_aed"] or 0) + (norm["e0_expiry_aed"] or 0)
                - (norm0["expiry_aed"] or 0) - (norm0["e0_expiry_aed"] or 0),
                "screening_margin": c["screening_margin"]})
    return {"cells": cells, "gains": gains, "grid": grid}


SENS_PARAMS = [
    ("network.share_of_abu_dhabi_market", 0.10, 0.60),
    ("lead_time.agent_to_w_median_days", 7, 30),
    ("transfers.fixed_cost_aed", 50, 500),
    ("transfers.margin_days", 14, 60),
    ("notice.foreseeable_share", 0.0, 0.7),
    ("notice.internal_lag_days", 0, 14),
    ("finance.spot_premium", 0.10, 2.0),
    ("upstream.e0_floor_days", 90, 180),
]


def sensitivity(catalog, cfg, sku_ids):
    sp = cfg["profile"]["sensitivity"]
    rows = []
    for path, lo, hi in SENS_PARAMS:
        for lab, val in (("low", lo), ("high", hi)):
            c = override(cfg, path, val)
            specs = [("S1", pol, r, {"sku_ids": sku_ids}) for pol in ("P0", "P2") for r in range(sp["reps"])]
            out = run_many(catalog, c, specs, f"sens_{path}_{lab}")
            d_dde = [b["uncovered_dde"] - a["uncovered_dde"] for a, b in zip(out[:sp["reps"]], out[sp["reps"]:])]
            d_exp = [b["expiry_aed"] - a["expiry_aed"] for a, b in zip(out[:sp["reps"]], out[sp["reps"]:])]
            rows.append({"param": path, "level": lab, "value": val,
                         "p2_minus_p0_dde": float(np.mean(d_dde)), "p2_minus_p0_expiry_aed": float(np.mean(d_exp)),
                         "p0_dde": float(np.mean([a["uncovered_dde"] for a in out[:sp["reps"]]]))})
    # demand forecast bias (+30%) as a separate failure/sensitivity test
    specs = [("S1", pol, r, {"sku_ids": sku_ids, "demand_bias": 1.3}) for pol in ("P0", "P2") for r in range(sp["reps"])]
    out = run_many(catalog, cfg, specs, "sens_demand_bias")
    rows.append({"param": "forecast_bias", "level": "high", "value": 1.3,
                 "p2_minus_p0_dde": float(np.mean([b["uncovered_dde"] - a["uncovered_dde"] for a, b in zip(out[:sp["reps"]], out[sp["reps"]:])])),
                 "p2_minus_p0_expiry_aed": float(np.mean([b["expiry_aed"] - a["expiry_aed"] for a, b in zip(out[:sp["reps"]], out[sp["reps"]:])])),
                 "p0_dde": float(np.mean([a["uncovered_dde"] for a in out[:sp["reps"]]]))})
    lhs = []
    if sp.get("lhs_samples"):
        lhs = latin_hypercube(catalog, cfg, sku_ids, sp["lhs_samples"])
    return {"oat": rows, "lhs": lhs}


def latin_hypercube(catalog, cfg, sku_ids, n):
    from scipy.stats import qmc, spearmanr
    sampler = qmc.LatinHypercube(d=len(SENS_PARAMS), seed=11)
    U = sampler.random(n)
    rows = []
    for j in range(n):
        c = cfg
        vals = {}
        for k, (path, lo, hi) in enumerate(SENS_PARAMS):
            v = lo + U[j, k] * (hi - lo)
            if isinstance(lo, int) and isinstance(hi, int):
                v = int(round(v))
            vals[path] = v
            c = override(c, path, v)
        out = run_many(catalog, c, [("S1", "P0", 0, {"sku_ids": sku_ids}), ("S1", "P2", 0, {"sku_ids": sku_ids})], f"lhs_{j}")
        rows.append(vals | {"effect": out[1]["uncovered_dde"] - out[0]["uncovered_dde"]})
    ranks = []
    for path, _, _ in SENS_PARAMS:
        rho, _ = spearmanr([r[path] for r in rows], [r["effect"] for r in rows])
        ranks.append({"param": path, "spearman_rho": None if rho != rho else float(rho)})
    return {"samples": rows, "rank_correlation": ranks}


def budget_matched(catalog, cfg, sku_ids):
    reps = cfg["profile"]["budget_matched"]["reps"]
    p4 = run_many(catalog, cfg, [("S1", "P4", r, {"sku_ids": sku_ids}) for r in range(reps)], "budget_p4")
    budget = float(np.mean([r["premium_aed"] for r in p4]))
    c = copy.deepcopy(cfg)
    c["policies"]["P1B"] = dict(cfg["policies"]["P1"], name="P1 budget-matched")
    c["policies"]["p1_budget_aed"] = max(budget, 1.0)
    p1 = run_many(catalog, c, [("S1", "P1B", r, {"sku_ids": sku_ids}) for r in range(reps)], "budget_p1")
    return {"budget_aed": budget, "interpretation": "P1 extra-stock value at target capped at P4's mean premium spend (ED-09)",
            "P4": aggregate(p4)[0], "P1_budget": aggregate(p1)[0]}


def traces(catalog, cfg, trace_sku):
    out = {}
    scns = [s for s in ("S0", "S1", "S3", "S6", "S7", "S2") if s in cfg["profile"]["scenarios"]]
    for s in scns:
        for p in cfg["profile"]["policies"]:
            summ, tr, sim = run_one(catalog, cfg, s, p, 0, sku_ids=[trace_sku], trace_sku=trace_sku)
            tr["events"] = summ["events"]
            tr["summary"] = {k: summ.get(k) for k in ("fill_rate", "expiry_aed", "avg_inventory_aed", "uncovered_dde")}
            out[f"{s}|{p}"] = tr
        log(f"trace {s} done")
    return out


def choose_trace_sku(catalog, cfg):
    fac = catalog["largest_facility"]
    cands = [s for s in catalog["skus"] if any(f["facility"] == fac for f in s["facilities"])
             and not s["controlled"] and sum(1 for m in s["mu"] if m > 0) >= 2]
    cands.sort(key=lambda s: (s["planning_priority"], -s["mu_network"]))
    return (cands or catalog["skus"])[0]["sku"]


def subset(catalog, n, seed=5):
    if n >= len(catalog["skus"]):
        return None
    fac = catalog["largest_facility"]
    aff = [s["sku"] for s in catalog["skus"] if any(f["facility"] == fac for f in s["facilities"])]
    rest = [s["sku"] for s in catalog["skus"] if s["sku"] not in aff]
    rng = np.random.default_rng(seed)
    take = aff[: max(1, n // 2)]
    take += list(rng.choice(rest, size=min(len(rest), n - len(take)), replace=False))
    return sorted(int(x) for x in take)


def pareto(main_agg, fact_agg):
    out = []
    scns = sorted({r["scenario"] for r in main_agg})
    for s in scns:
        pts = [dict(r, source="main") for r in main_agg if r["scenario"] == s] + \
              [dict(r, source="factorial") for r in fact_agg if r["scenario"] == s]
        pts = [p for p in pts if None not in (p.get("uncovered_dde"), p.get("expiry_aed"), p.get("avg_inventory_aed"))]
        # separate fronts per source (different SKU sets are not comparable)
        for src in ("main", "factorial"):
            sub = [p for p in pts if p["source"] == src]
            eff = pareto_front(sub)
            for p, e in zip(sub, eff):
                out.append({"scenario": s, "policy": p["policy"], "source": src, "non_dominated": e,
                            "uncovered_dde": p["uncovered_dde"], "expiry_aed": p["expiry_aed"],
                            "avg_inventory_aed": p["avg_inventory_aed"], "fill_rate": p.get("fill_rate"),
                            "worst_site_fill": p.get("worst_site_fill")})
    return out
