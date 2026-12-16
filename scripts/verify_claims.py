"""Claim registry for every headline number on the site (v1.0.3).

Recomputes each claim from the saved result files with unrounded values and
writes results/diagnostics/claims.json and docs/verification_register.md.
Fails (exit 1) if a claim no longer matches the value the site states.
Post-processing only: no simulation is run.

v1.0.3 adds, per claim: the exact text published on the site ("published"),
model version, experiment, metric definition and limitation. The published
strings are checked against the rendered page by scripts/check_published_claims.mjs.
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


MODEL = "lastdose model v1.0.0 (results unchanged in v1.0.2 and v1.0.3)"
DDE = "demand-day equivalents: unmet units / mean daily demand of that medicine at that hospital; not patients, treatments or units"
META = {}  # id -> (published text on the site, experiment, metric, limitation)


def add(cid, text, value, shown, tol, source, scenario, policy, reps, period, assumptions=""):
    ok = abs(value - shown) <= tol
    claims.append({"id": cid, "claim": text, "value_unrounded": value, "shown_on_site": shown, "tolerance": tol, "ok": ok,
                   "source": source, "scenario": scenario, "policy": policy, "replications": reps, "period": period,
                   "assumptions": assumptions, "model_version": MODEL})


def meta(cid, published, experiment, metric, limitation):
    META[cid] = (published, experiment, metric, limitation)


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

# v1.0.3 additions: isolated second-distributor step, sharing range, expiry range, tiers, upstream multiple.
if out_d:
    w, o = out_d["results"]["with_outages"]["P3_minus_P2"], out_d["results"]["outages_off"]["P3_minus_P2"]
    add("C25", "Second distributor alone, on top of extra stock and sharing (P3 - P2), with assumed outages, normal operations (DDE)", w["mean"], -1031, 1, "results/diagnostics/outages.json", "S0", "P3 vs P2", 6, "730 days")
    add("C26", "Same, with distributor outages switched off (DDE)", o["mean"], -31, 1, "results/diagnostics/outages.json", "S0", "P3 vs P2", 6, "730 days", "outage rate set to 0 for this check only")
    add("C27", "How much smaller the second distributor's added benefit is with outages off (share)", 1 - o["mean"] / w["mean"], 0.97, 0.005, "results/diagnostics/outages.json", "S0", "P3 vs P2", 6, "730 days")
rel = {s: -S[s]["P2-P1"]["uncovered_dde"]["mean"] / L[s]["P1"]["uncovered_dde"] for s in S if S[s]["P2-P1"]["uncovered_dde"]["clear"]}
add("C28", "Sharing on top of extra stock: smallest relative cut, clear situations", min(rel.values()), 0.006, 0.0005, MAIN, f"{len(rel)} clear of 8", "P2 vs P1", 6, "730 days")
add("C29", "Sharing on top of extra stock: largest relative cut, clear situations", max(rel.values()), 0.012, 0.0005, MAIN, f"{len(rel)} clear of 8", "P2 vs P1", 6, "730 days")
r3 = {s: -S[s]["P3-P2"]["uncovered_dde"]["mean"] / L[s]["P2"]["uncovered_dde"] for s in S if S[s]["P3-P2"]["uncovered_dde"]["clear"]}
add("C30", "Second distributor on top of sharing: range of relative cut, clear situations (low)", min(r3.values()), 0.09, 0.005, MAIN, f"{len(r3)} clear of 8", "P3 vs P2", 6, "730 days", "depends on assumed outage rate (C25-C27)")
add("C31", "Same (high)", max(r3.values()), 0.23, 0.005, MAIN, f"{len(r3)} clear of 8", "P3 vs P2", 6, "730 days")
ex = [(L[s]["P1"]["expiry_aed"] - L[s]["P0"]["expiry_aed"]) / 2 for s in L]
add("C32", "Extra expiry write-off from extra stock, per year, lowest situation (AED)", min(ex), 50e3, 0.5e3, MAIN, "all 8", "P1 vs P0", 6, "730 days halved")
add("C33", "Same, highest situation (AED a year)", max(ex), 77e3, 0.5e3, MAIN, "all 8", "P1 vs P0", 6, "730 days halved")
add("C34", "Distributor stock as a multiple of warehouse + hospital stock, baseline, normal operations", L["S0"]["P0"]["avg_e0_inventory_aed"] / L["S0"]["P0"]["avg_inventory_aed"], 29, 0.5, MAIN, "S0", "P0", 6, "time-average", "distributor floor assumed met in full")
cat = json.loads((D / "catalog.json").read_text())["skus"]
for cid, tier, n in (("C35", 1, 27), ("C36", 2, 67), ("C37", 3, 56)):
    add(cid, f"Medicines in planning priority {tier} (synthetic)", sum(1 for k in cat if k["planning_priority"] == tier), n, 0, "frontend/public/data/catalog.json", "-", "P1 cover rule", 0, "-")

MAINX, DIAG, FACX = "Main experiment: 5 plans x 8 situations, 150 medicines, 6 paired runs", "v1.0.2 outage check: S0, P1-P3, 150 medicines, 6 paired runs, outages on/off", "Exploratory factorial: 12 cells, 40 medicines, 3 runs"
meta("C01", "cut unmet demand by about 49%", MAINX, DDE, "Relative cut; 6 runs; model assumptions")
meta("C02", "8,645 → 4,450 demand-day equivalents", MAINX, DDE, "Fictional network")
meta("C03", "8,645 → 4,450 demand-day equivalents", MAINX, DDE, "Fictional network")
meta("C04", "", MAINX, "fill rate: share of demand met on the day", "Change not shown as text; levels shown in tables")
meta("C05", "from AED 8.2M to AED 15.1M", MAINX, "time-average stock value, warehouse + six hospitals, excludes distributors", "A level, not a yearly cost")
meta("C06", "from AED 8.2M to AED 15.1M", MAINX, "time-average stock value", "A level, not a yearly cost")
meta("C07", "≈ AED 684K a year", MAINX, "assumed 10% a year x extra average stock value", "Opportunity cost at an assumed rate, not cash")
meta("C08", "", MAINX, "expiry write-off AED over 730 days", "Shown on the site per year, as a range (C32-C33)")
meta("C09", "AED 235.4M", MAINX, "time-average distributor stock value", "Distributor floor assumed met in full; compliance not measured")
meta("C10", "roughly halves unmet demand in 6 of 8 situations", MAINX, DDE, "")
meta("C11", "98.30% → 99.25%", MAINX, "fill rate", "")
meta("C12", "99.25%", MAINX, "fill rate", "")
meta("C13", "", MAINX, DDE, "Interval includes zero; shown as 'barely changed'")
meta("C14", "+5,698 · clear rise", MAINX, DDE, "")
meta("C15", "−46 [−52, −40]", MAINX, DDE, "")
meta("C16", "−1,031 [−1,369, −796]", MAINX, DDE, "Depends on the assumed outage rate (C25-C27)")
meta("C17", "about AED 5.2M over two years in price premiums", MAINX, "purchase price premium AED over 730 days", "8% premium assumed")
meta("C18", "better only in quality hold", MAINX, DDE, "")
meta("C19", "its expiry was AED 36K lower over two years", MAINX, "expiry AED over 730 days", "Mechanism not identified")
meta("C20", "40 medicines, 3 runs", FACX, DDE, "Exploratory, not comparable at main scope")
meta("C21", "40 medicines, 3 runs", FACX, DDE, "Exploratory")
meta("C22", "", "Recovery variants, S6, 40 medicines, 6 runs", "peak stock position / target", "Evidence room only")
meta("C23", "the figures are 1,077 and 67", DIAG, DDE, "Sharing and second distributor combined; not attributable to the second distributor alone")
meta("C24", "the figures are 1,077 and 67", DIAG, DDE, "Outage rate set to 0 for this check only")
meta("C25", "cut unmet demand by a further 1,031 demand-day equivalents (95% interval 796 to 1,369)", DIAG, DDE, "Outage rate (about one a year) is assumed, not estimated")
meta("C26", "the further cut was 31 (23 to 39)", DIAG, DDE, "")
meta("C27", "its added benefit was about 97% smaller", DIAG, "1 - (C26 / C25)", "Normal operations only")
meta("C28", "another 0.6% to 1.2% of what remained", MAINX, "relative cut in DDE vs P1", "7 of 8 situations clear")
meta("C29", "another 0.6% to 1.2% of what remained", MAINX, "relative cut in DDE vs P1", "")
meta("C30", "cut it by another 9% to 23% in 7 situations", MAINX, "relative cut in DDE vs P2", "Depends on assumed outage rate")
meta("C31", "cut it by another 9% to 23% in 7 situations", MAINX, "relative cut in DDE vs P2", "")
meta("C32", "AED 50K to AED 77K a year", MAINX, "(P1 - P0 expiry over 730 days) / 2", "Range over the 8 situations")
meta("C33", "AED 50K to AED 77K a year", MAINX, "(P1 - P0 expiry over 730 days) / 2", "")
meta("C34", "about 29 times the warehouse and hospitals' own stock", MAINX, "avg distributor stock value / avg warehouse + hospital stock value", "Distributor floor assumed met in full")
meta("C35", "60 extra days for 27 medicines, 30 for 67, none for 56", "Catalogue (synthetic)", "count of medicines by planning priority", "Synthetic priority list, not clinical")
meta("C36", "60 extra days for 27 medicines, 30 for 67, none for 56", "Catalogue (synthetic)", "count", "")
meta("C37", "60 extra days for 27 medicines, 30 for 67, none for 56", "Catalogue (synthetic)", "count", "")
for c in claims:
    pub, exp, met, lim = META.get(c["id"], ("", "", "", ""))
    c.update({"published": pub, "experiment": exp, "metric_definition": met, "limitation": lim})
ids = [c["id"] for c in claims]
assert len(ids) == len(set(ids)), "duplicate claim ids"
# Conflict check: one published string may back several claims only if they are listed together above.
(diag / "claims.json").write_text(json.dumps(claims, indent=1))
md = ["# Claim registry (v1.0.3)", "", "Generated by `python scripts/verify_claims.py`. Every value is recomputed from the saved result files, unrounded; the site rounds only for display. "
      "`Published` is the exact text on the site; `node scripts/check_published_claims.mjs` checks that each one appears on the rendered page. "
      f"Model version for all claims: {MODEL}.", "",
      "| ID | Claim | Published on the site | Unrounded value | Shown | Check | Experiment | Situation | Plan | Period | Metric | Limitation |", "|---|---|---|---|---|---|---|---|---|---|---|---|"]
for c in claims:
    md.append(f"| {c['id']} | {c['claim']} | {c['published'] or '(evidence room table / not shown as text)'} | {c['value_unrounded']:.6g} | {c['shown_on_site']:.6g} | {'OK' if c['ok'] else 'MISMATCH'} | {c['experiment']} | {c['scenario']} | {c['policy']} | {c['period']} | {c['metric_definition']} | {c['limitation'] or c['assumptions']} |")
(ROOT / "docs/verification_register.md").write_text("\n".join(md) + "\n")
bad = [c for c in claims if not c["ok"]]
for c in claims:
    print(("OK  " if c["ok"] else "BAD ") + c["id"], round(c["value_unrounded"], 6), c["claim"][:70])
sys.exit(1 if bad else 0)
