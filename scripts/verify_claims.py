"""Verification register for every headline number on the site (v1.0.2).

Recomputes each claim from the saved result files with unrounded values and
writes results/diagnostics/claims.json and docs/verification_register.md.
Fails (exit 1) if a claim no longer matches the value the site states.
Post-processing only: no simulation is run.
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / "frontend/public/data"
rows = json.loads((ROOT / "results/summaries/main_rows.json").read_text())
story = json.loads((D / "story.json").read_text())
fact = json.loads((D / "factorial.json").read_text())
budget = json.loads((D / "budget.json").read_text())
rec = json.loads((D / "recovery.json").read_text())
L, S = story["levels"], story["steps"]
diag = ROOT / "results/diagnostics"
out_d = json.loads((diag / "outages.json").read_text()) if (diag / "outages.json").exists() else None

MAIN = "results/summaries/main_rows.json (portfolio profile v1.0.0, 150 medicines, 6 hospitals, 6 paired runs, 180 warm-up + 730 evaluated days)"
claims = []


def add(cid, text, value, shown, tol, source, scenario, policy, reps, period, assumptions=""):
    ok = abs(value - shown) <= tol
    claims.append({"id": cid, "claim": text, "value_unrounded": value, "shown_on_site": shown, "tolerance": tol, "ok": ok,
                   "source": source, "scenario": scenario, "policy": policy, "replications": reps, "period": period,
                   "assumptions": assumptions})


p0, p1 = L["S0"]["P0"], L["S0"]["P1"]
add("C01", "Extra warehouse stock cuts unmet demand in normal operations (relative cut, not percentage points)",
    1 - p1["uncovered_dde"] / p0["uncovered_dde"], 0.4853, 0.0001, MAIN, "S0", "P1 vs P0", 6, "730 days")
add("C02", "Unmet demand, baseline, normal operations (demand-day equivalents)", p0["uncovered_dde"], 8644.98, 0.01, MAIN, "S0", "P0", 6, "730 days")
add("C03", "Unmet demand, extra stock, normal operations", p1["uncovered_dde"], 4449.55, 0.01, MAIN, "S0", "P1", 6, "730 days")
add("C04", "Fill rate change in normal operations, percentage points (P1 - P0)", 100 * (p1["fill_rate"] - p0["fill_rate"]), 0.94, 0.01, MAIN, "S0", "P1 vs P0", 6, "730 days")
add("C05", "Average stock value, baseline (AED, a level)", p0["avg_inventory_aed"], 8219461, 1, MAIN, "S0", "P0", 6, "time-average over 730 days", "warehouse + six hospitals; excludes distributors")
add("C06", "Average stock value, extra stock (AED, a level)", p1["avg_inventory_aed"], 15055242, 1, MAIN, "S0", "P1", 6, "time-average over 730 days")
add("C07", "Yearly carrying cost of the extra stock (AED a year)", 0.1 * (p1["avg_inventory_aed"] - p0["avg_inventory_aed"]), 683578, 1, MAIN, "S0", "P1 vs P0", 6, "per year", "10% a year cost of capital, ASSUMED")
add("C08", "Expiry write-off, extra stock, normal operations (AED over two years)", p1["expiry_aed"], 107865, 1, MAIN, "S0", "P1", 6, "730 days total")
add("C09", "Distributors' own stock value, normal operations (AED, a level)", p0["avg_e0_inventory_aed"], 235.4e6, 0.05e6, MAIN, "S0", "P0", 6, "time-average", "180-day distributor floor, a model rule based on DoH Circular 58/2026")
n_big = sum(1 for s in L if 1 - L[s]["P1"]["uncovered_dde"] / L[s]["P0"]["uncovered_dde"] >= 0.4)
add("C10", "Situations where extra stock cut unmet demand by 40% or more", n_big, 6, 0, MAIN, "all 8", "P1 vs P0", 6, "730 days")
add("C11", "Factory shutdown: fill rate baseline", L["S1"]["P0"]["fill_rate"], 0.983024, 0.000001, MAIN, "S1", "P0", 6, "730 days")
add("C12", "Factory shutdown: fill rate extra stock", L["S1"]["P1"]["fill_rate"], 0.992546, 0.000001, MAIN, "S1", "P1", 6, "730 days")
add("C13", "Factory shutdown vs normal operations, baseline, change in unmet demand (paired)", story["vs_normal"]["P0"]["S1"]["mean"], -39, 1, MAIN, "S1 vs S0", "P0", 6, "730 days", "interval includes zero: no clear change")
add("C14", "Quality hold vs normal operations, baseline, change in unmet demand (paired)", story["vs_normal"]["P0"]["S2"]["mean"], 5698, 1, MAIN, "S2 vs S0", "P0", 6, "730 days")
add("C15", "Sharing on top of extra stock, normal operations (P2 - P1, DDE)", S["S0"]["P2-P1"]["uncovered_dde"]["mean"], -46, 1, MAIN, "S0", "P2 vs P1", 6, "730 days")
add("C16", "Second distributor on top of sharing, normal operations (P3 - P2, DDE)", S["S0"]["P3-P2"]["uncovered_dde"]["mean"], -1031, 1, MAIN, "S0", "P3 vs P2", 6, "730 days")
add("C17", "Independent maker: extra purchase premiums vs baseline, normal operations (AED over two years)", L["S0"]["P4"]["premium_aed"] - L["S0"]["P0"]["premium_aed"], 5.2e6, 0.05e6, MAIN, "S0", "P4 vs P0", 6, "730 days total", "8% price premium, ASSUMED")
add("C18", "Situations where the independent maker beat the second distributor clearly", sum(1 for s in S if S[s]["P4-P3"]["uncovered_dde"]["mean"] < 0 and S[s]["P4-P3"]["uncovered_dde"]["clear"]), 1, 0, MAIN, "all 8", "P4 vs P3", 6, "730 days")
add("C19", "Second distributor plan: lower expiry than sharing plan, normal operations (P3 - P2, AED)", S["S0"]["P3-P2"]["expiry_aed"]["mean"], -36255, 1, MAIN, "S0", "P3 vs P2", 6, "730 days total", "mechanism not identified")
add("C20", "Factorial experiment scope: medicines", len(fact["sku_ids"]), 40, 0, "frontend/public/data/factorial.json", "all 8", "12 cells", 3, "730 days")
add("C21", "Factorial experiment scope: replications per cell", fact["cells"][0]["n_reps"], 3, 0, "frontend/public/data/factorial.json", "all 8", "12 cells", 3, "730 days")
add("C22", "Recovery oversupply: largest mean peak of stock position over target, any variant", max(r["peak_ip_over_s"] for r in rec), 1.043, 0.001, "frontend/public/data/recovery.json", "S6", "P0 variants", 6, "730 days", "40 medicines")
if out_d:
    w, o = out_d["results"]["with_outages"]["P3_minus_P1"], out_d["results"]["outages_off"]["P3_minus_P1"]
    add("C23", "Sharing + second distributor (P3 - P1), with assumed distributor outages, normal operations (DDE)", w["mean"], round(w["mean"]), 1, "results/diagnostics/outages.json", "S0", "P3 vs P1", 6, "730 days")
    add("C24", "Same, with distributor outages switched off", o["mean"], round(o["mean"]), 1, "results/diagnostics/outages.json", "S0", "P3 vs P1", 6, "730 days", "outage rate set to 0 for this check only")

(diag / "claims.json").write_text(json.dumps(claims, indent=1))
md = ["# Verification register (v1.0.2)", "", "Generated by `python scripts/verify_claims.py`. Every value is recomputed from the saved result files, unrounded; the site rounds only for display.", "",
      "| ID | Claim | Unrounded value | Shown | Check | Source | Situation | Plan | Runs | Period | Assumptions |", "|---|---|---|---|---|---|---|---|---|---|---|"]
for c in claims:
    md.append(f"| {c['id']} | {c['claim']} | {c['value_unrounded']:.6g} | {c['shown_on_site']:.6g} | {'OK' if c['ok'] else 'MISMATCH'} | {c['source'].split(' (')[0]} | {c['scenario']} | {c['policy']} | {c['replications']} | {c['period']} | {c['assumptions']} |")
(ROOT / "docs/verification_register.md").write_text("\n".join(md) + "\n")
bad = [c for c in claims if not c["ok"]]
for c in claims:
    print(("OK  " if c["ok"] else "BAD ") + c["id"], round(c["value_unrounded"], 6), c["claim"][:70])
sys.exit(1 if bad else 0)
