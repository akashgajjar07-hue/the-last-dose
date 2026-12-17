"""Copy the v1.0.2 diagnostics into the site's data folder (post-processing only, no simulation).

Reads results/diagnostics/*.json and the original frontend data, and writes
frontend/public/data/diagnostics.json. The original paradox.json and sensitivity.json
are left unchanged, so the site can show the original run next to the corrected one.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DG = ROOT / "results" / "diagnostics"
DATA = ROOT / "frontend" / "public" / "data"


def load(p):
    p = Path(p)
    return json.loads(p.read_text()) if p.exists() else None


out = {"version": "1.0.4", "status": {}}
rep = load(DG / "repro.json")
if rep:
    rows = rep["rows"]
    out["repro"] = {"rows": rows, "generated_at": rep["generated_at"],
                    "max_abs_diff": max(abs(r[f"{k}_rerun"] - r[f"{k}_saved"]) for r in rows for k in ("fill_rate", "uncovered_dde", "avg_inventory_aed", "expiry_aed"))}

o = load(DG / "outages.json")
if o:
    out["outages"] = o
    out["status"]["outage_check"] = "replicated (6 runs, paired); the earlier one-run 947 to 74 check is reproduced exactly as run 1 of 6"

par = load(DG / "paradox23.json")
orig = load(DATA / "paradox.json")
if par and orig:
    f23 = lambda c: abs(c["f"] - 0.6667) < 1e-3
    out["paradox"] = {
        "fix": par["fix"], "reps": par["reps"], "generated_at": par["generated_at"],
        "cells_corrected": par["cells"], "gains_corrected": par["gains"],
        "original_invalid_cells": sum(1 for c in orig["cells"] if f23(c)),
        "original_zero_fill_cells": sum(1 for c in orig["cells"] if f23(c) and c["fill_rate"] == 0),
        "scope": "One synthetic medicine, 2 runs per cell. Exploratory; not part of the main experiment.",
    }
    out["status"]["paradox_two_thirds"] = "original cells invalid (rounding defect); corrected rerun of those cells only"

ms = load(DG / "marketshare.json")
if ms:
    sens = load(DATA / "sensitivity.json")
    base = None
    if sens:
        from collections import Counter
        # the unchanged-setting value: the result shared by the rows whose setting did not move the run
        base = Counter(round(r["p2_minus_p0_dde"], 6) for r in sens["oat"]).most_common(1)[0][0]
    out["marketshare"] = {**ms, "baseline_p2_minus_p0_dde": base, "baseline_share": 0.30}
    out["status"]["marketshare"] = "original rows inactive (setting never reached the model); corrected rerun of that setting only"

cl = load(DG / "claims.json")
if cl:
    out["claims"] = cl

# Results that are recorded as found, with no correction: copied from the saved data so the site reads one file.
rec = load(DATA / "recovery.json") or []
if rec:
    out["recovery_null"] = {"peak_ip_over_s_max": max(r["peak_ip_over_s"] for r in rec), "peak_ip_over_s_min": min(r["peak_ip_over_s"] for r in rec),
                            "excess_cover_days_max": max(r["excess_cover_days"] for r in rec), "excess_cover_days_min": min(r["excess_cover_days"] for r in rec),
                            "variants": len(rec)}
(DATA / "diagnostics.json").write_text(json.dumps(out, indent=1, default=float))
print("wrote", DATA / "diagnostics.json", "keys:", list(out))

# Mechanism checks read straight from the saved runs (means over the 6 replications), so the site states them from data.
rows = load(ROOT / "results" / "summaries" / "main_rows.json") or []
def mean(s, p, k):
    xs = [r[k] for r in rows if r["scenario"] == s and r["policy"] == p]
    return sum(xs) / len(xs) if xs else None
if rows:
    out["checks"] = {
        "compound_vs_shutdown": {k: {s: mean(s, "P0", k) for s in ("S0", "S1", "S7")} for k in ("spot_orders", "avg_inventory_aed", "premium_aed", "uncovered_dde")},
        "p3_vs_p2_expiry_S0": {k: {p: mean("S0", p, k) for p in ("P2", "P3")} for k in ("expiry_aed", "mean_remaining_shelf_at_issue", "near_expiry_receipt_rate", "otif", "transfers_expiry", "transfers_blocked_reserve")},
    }
    # Remaining shelf life at the moment of issue to a patient, in 90-day bins, units summed over the 6 runs.
    out["issue_shelf_hist"] = {"bin_days": 90, "units": {s: {p: [sum(r["issue_shelf_hist"][i] for r in rows if r["scenario"] == s and r["policy"] == p) for i in range(12)]
                                                         for p in ("P0", "P1", "P2", "P3", "P4")} for s in sorted({r["scenario"] for r in rows})}}
    (DATA / "diagnostics.json").write_text(json.dumps(out, indent=1, default=float))
    print("added checks")
