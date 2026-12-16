"""Narrow diagnostics for The Last Dose v1.0.2 (Dec 2026 review).

Each sub-command re-runs only the stage named, with the portfolio profile's own
settings, and writes a JSON file to results/diagnostics/. Nothing here changes
the main experiment's saved results.

  repro      re-run S0 P0 and S1 P0, replication 0, and compare with main_rows.json
  outages    S0, plans P1/P2/P3, 6 replications, with and without background
             distributor outages (tests the earlier one-run 947 -> 74 claim)
  paradox23  re-run the arrival-at-two-thirds cells of the resilience-paradox grid
             with the threshold rounding fixed (ceil instead of floor)
  marketshare re-run the market-share sensitivity with the catalogue rebuilt at
             each market-share level (the original run never applied it)
"""
import json, sys, time, copy
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from lastdose.config import load_all, override  # noqa: E402
from lastdose.data_gen import build_catalog  # noqa: E402
from lastdose import experiments as X  # noqa: E402

OUT = ROOT / "results" / "diagnostics"
OUT.mkdir(parents=True, exist_ok=True)


def base():
    cfg = load_all("portfolio")
    p = cfg["profile"]
    cat = build_catalog(p["n_skus"], p["n_hospitals"], cfg["assumptions"])
    return cfg, cat


def save(name, obj):
    obj["generated_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    obj["script"] = "scripts/diagnostics_v102.py " + name
    (OUT / f"{name}.json").write_text(json.dumps(obj, indent=1, default=float))
    print("wrote", OUT / f"{name}.json")


def repro():
    cfg, cat = base()
    saved = json.loads((ROOT / "results" / "summaries" / "main_rows.json").read_text())
    out = []
    for scn in ("S0", "S1"):
        t0 = time.time()
        r = X.run_many(cat, cfg, [(scn, "P0", 0, {})], "diag_repro")[0]
        s = next(x for x in saved if x["scenario"] == scn and x["policy"] == "P0" and x["rep"] == 0)
        out.append({"scenario": scn, "policy": "P0", "rep": 0, "seconds": round(time.time() - t0, 1),
                    **{f"{k}_rerun": r[k] for k in ("fill_rate", "uncovered_dde", "avg_inventory_aed", "expiry_aed")},
                    **{f"{k}_saved": s[k] for k in ("fill_rate", "uncovered_dde", "avg_inventory_aed", "expiry_aed")}})
        print(out[-1])
    save("repro", {"rows": out})


def outages():
    cfg, cat = base()
    reps = cfg["profile"]["replications"]
    res = {}
    for lab, rate in (("with_outages", None), ("outages_off", 0.0)):
        c = cfg if rate is None else override(cfg, "upstream.background_agent_outage_rate_per_year", rate)
        specs = [("S0", pol, r, {}) for pol in ("P1", "P2", "P3") for r in range(reps)]
        rows = X.run_many(cat, c, specs, f"diag_outages_{lab}")
        by = {pol: [x for x in rows if x["policy"] == pol] for pol in ("P1", "P2", "P3")}
        for pol in by:
            by[pol].sort(key=lambda x: x["rep"])
        def diff(a, b, k="uncovered_dde"):
            d = np.array([y[k] - x[k] for x, y in zip(by[a], by[b])])
            boot = np.random.default_rng(7).choice(d, (2000, len(d))).mean(1)
            return {"mean": float(d.mean()), "lo": float(np.percentile(boot, 2.5)), "hi": float(np.percentile(boot, 97.5)), "per_rep": d.tolist()}
        res[lab] = {"dde": {pol: float(np.mean([x["uncovered_dde"] for x in by[pol]])) for pol in by},
                    "expiry_aed": {pol: float(np.mean([x["expiry_aed"] for x in by[pol]])) for pol in by},
                    "P3_minus_P1": diff("P1", "P3"), "P2_minus_P1": diff("P1", "P2"), "P3_minus_P2": diff("P2", "P3")}
        print(lab, res[lab]["dde"], res[lab]["P3_minus_P1"]["mean"])
    save("outages", {"scenario": "S0", "replications": reps, "n_skus": cfg["profile"]["n_skus"],
                     "note": "Common random numbers: the same replication index gives the same demand and lead times in every plan.",
                     "results": res})


def paradox23():
    import lastdose.simulation as SIM
    src = Path(SIM.__file__).read_text()
    assert "ceil_fixed_fraction" in src
    cfg = load_all("portfolio")
    g = {"sl": [365, 540, 730, 1095], "f": [0.6667], "e0": [0, 90, 180], "e1": [False, True],
         "hmin": [False, True], "d": [0.7, 1.0, 1.3], "scn": ["S0", "S1"]}
    res = paradox_grid(cfg, g)
    save("paradox23", res)


def paradox_grid(cfg, grid):
    # copy of experiments.paradox restricted to a given grid
    p = cfg["profile"]["paradox"]
    rows = []
    for sl in grid["sl"]:
        cat = X._paradox_catalog(cfg, sl)
        specs, meta = [], []
        for f in grid["f"]:
            for e0 in grid["e0"]:
                for e1 in grid["e1"]:
                    for hm in grid["hmin"]:
                        for d in grid["d"]:
                            for scn in grid["scn"]:
                                reg = {"e0_floor_days": e0, "e1_floor": e1, "hmin": hm, "arrival_fraction": f,
                                       "demand_shift": d, "ceil_fixed_fraction": True}
                                for r in range(p["reps"]):
                                    specs.append((scn, "P0", r, {"regulatory": reg}))
                                    meta.append({"sl": sl, "f": f, "e0": e0, "e1": e1, "hmin": hm, "d": d, "scenario": scn, "rep": r})
        out = X.run_many(cat, cfg, specs, f"diag_paradox23_sl{sl}")
        for m, o in zip(meta, out):
            c_e1 = 30 + (180 if m["e1"] else 0)
            c_e2 = 21 if not m["hmin"] else 90
            m.update({k: o.get(k) for k in ("fill_rate", "expiry_aed", "e0_expiry_aed", "near_expiry_receipt_rate",
                                             "mean_remaining_shelf_at_issue", "import_rejected_units")})
            m["screening_margin"] = X.screening_margin(m["sl"], m["f"], m["e0"], c_e1, c_e2, m["d"])
            rows.append(m)
    agg = {}
    for r in rows:
        agg.setdefault(tuple(r[x] for x in ("sl", "f", "e0", "e1", "hmin", "d", "scenario")), []).append(r)
    cells = []
    for k, rs in agg.items():
        c = {x: rs[0][x] for x in ("sl", "f", "e0", "e1", "hmin", "d", "scenario", "screening_margin")}
        for mt in ("fill_rate", "expiry_aed", "e0_expiry_aed", "near_expiry_receipt_rate", "mean_remaining_shelf_at_issue", "import_rejected_units"):
            vals = [r[mt] for r in rs if r.get(mt) is not None]
            c[mt] = float(np.mean(vals)) if vals else None
        c["n_reps"] = len(rs)
        cells.append(c)
    gains = []
    for c in cells:
        if c["scenario"] != "S1" or c["e0"] == 0:
            continue
        key = ("sl", "f", "e1", "hmin", "d")
        b = next(x for x in cells if x["scenario"] == "S1" and x["e0"] == 0 and all(x[k] == c[k] for k in key))
        n = next(x for x in cells if x["scenario"] == "S0" and x["e0"] == c["e0"] and all(x[k] == c[k] for k in key))
        n0 = next(x for x in cells if x["scenario"] == "S0" and x["e0"] == 0 and all(x[k] == c[k] for k in key))
        gains.append({k: c[k] for k in ("sl", "f", "e0", "e1", "hmin", "d")} | {
            "availability_gain_pp": 100 * (c["fill_rate"] - b["fill_rate"]),
            "normal_ops_extra_expiry_aed_total": (n["expiry_aed"] or 0) + (n["e0_expiry_aed"] or 0) - (n0["expiry_aed"] or 0) - (n0["e0_expiry_aed"] or 0),
            "screening_margin": c["screening_margin"]})
    return {"fix": "Batches given a fixed arrival fraction now carry ceil(f x shelf life) days, so a batch arriving exactly at the two-thirds rule passes it. Previously floor() put most of them a fraction of a day under the rule, so every import was rejected and fill fell to 0.",
            "grid": grid, "reps": p["reps"], "cells": cells, "gains": gains}


def marketshare():
    cfg, cat = base()
    sp = cfg["profile"]["sensitivity"]
    sub = X.subset(cat, sp["n_skus"])
    rows = []
    for lab, val in (("low", 0.10), ("high", 0.60)):
        c = override(cfg, "network.share_of_abu_dhabi_market", val)
        cat2 = build_catalog(cfg["profile"]["n_skus"], cfg["profile"]["n_hospitals"], c["assumptions"])
        same = all(a["mu"] == b["mu"] for a, b in zip(cat["skus"], cat2["skus"]))
        specs = [("S1", pol, r, {"sku_ids": sub}) for pol in ("P0", "P2") for r in range(sp["reps"])]
        out = X.run_many(cat2, c, specs, f"diag_ms_{lab}")
        n = sp["reps"]
        rows.append({"param": "network.share_of_abu_dhabi_market", "level": lab, "value": val,
                     "hospital_demand_unchanged": same,
                     "p2_minus_p0_dde": float(np.mean([b["uncovered_dde"] - a["uncovered_dde"] for a, b in zip(out[:n], out[n:])])),
                     "p2_minus_p0_expiry_aed": float(np.mean([b["expiry_aed"] - a["expiry_aed"] for a, b in zip(out[:n], out[n:])])),
                     "p0_dde": float(np.mean([a["uncovered_dde"] for a in out[:n]]))})
        print(rows[-1])
    save("marketshare", {"reps": sp["reps"], "n_skus": sp["n_skus"], "scenario": "S1", "rows": rows,
                         "fix": "Catalogue rebuilt at each market-share level so the setting reaches the model."})


if __name__ == "__main__":
    globals()[sys.argv[1]]()
