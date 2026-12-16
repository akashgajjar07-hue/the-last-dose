"""Derive the figures used by the story pages (homepage, Planning Laboratory, findings).

Post-processing only: reads the existing per-replication results in
results/summaries/main_rows.json and writes frontend/public/data/story.json.
No simulation is run. Intervals use the project's own paired bootstrap
(src/lastdose/analytics.py), over the 6 common-random-number replications.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from lastdose.analytics import paired_bootstrap  # noqa: E402

rows = json.loads((ROOT / "results/summaries/main_rows.json").read_text())
cfg = json.loads((ROOT / "frontend/public/data/config.json").read_text())
HOLD = cfg["assumptions"]["finance"]["holding_rate_per_year"]
EVAL_YEARS = 730 / 365

by = {(r["scenario"], r["policy"], r["rep"]): r for r in rows}
scns = sorted({r["scenario"] for r in rows})
METRICS = ["uncovered_dde", "fill_rate", "worst_site_fill", "avg_inventory_aed", "expiry_aed", "premium_aed"]
STEPS = [("P1", "P0"), ("P2", "P1"), ("P3", "P2"), ("P4", "P2"), ("P4", "P3"), ("P3", "P1")]


def mean(xs):
    return sum(xs) / len(xs)


out = {"method": {
    "source": "results/summaries/main_rows.json (portfolio profile, 6 replications per scenario and policy)",
    "interval": "paired percentile bootstrap, 2000 resamples, seed 7 (analytics.paired_bootstrap); approximate with 6 runs",
    "holding_rate_per_year": HOLD,
    "eval_days": 730,
    "notes": [
        "expiry_aed and premium_aed are totals over the 730 evaluated days; *_per_year divides by 2.",
        "annual_carrying_cost_aed = avg_inventory_aed x holding_rate_per_year (an assumed opportunity cost).",
        "premium_aed includes the notice-driven emergency (spot) order, which every policy places identically, "
        "plus the independent-source price premium for P4.",
    ]}, "levels": {}, "steps": {}}

for s in scns:
    out["levels"][s] = {}
    for p in ["P0", "P1", "P2", "P3", "P4"]:
        rs = [r for (ss, pp, _), r in by.items() if ss == s and pp == p]
        if not rs:
            continue
        lv = {m: mean([r[m] for r in rs]) for m in METRICS}
        lv["n"] = len(rs)
        lv["annual_carrying_cost_aed"] = lv["avg_inventory_aed"] * HOLD
        lv["expiry_per_year_aed"] = lv["expiry_aed"] / EVAL_YEARS
        lv["premium_per_year_aed"] = lv["premium_aed"] / EVAL_YEARS
        out["levels"][s][p] = lv
    out["steps"][s] = {}
    for a, b in STEPS:
        st = {}
        for m in METRICS:
            diffs = [by[(s, a, k)][m] - by[(s, b, k)][m] for (ss, pp, k) in by if ss == s and pp == a and (s, b, k) in by]
            ci = paired_bootstrap(diffs)
            ci["clear"] = ci["lo"] is not None and (ci["lo"] > 0 or ci["hi"] < 0)
            st[m] = ci
        out["steps"][s][f"{a}-{b}"] = st

(ROOT / "frontend/public/data/story.json").write_text(json.dumps(out, indent=1))
print("wrote story.json for", scns)
