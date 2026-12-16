"""v1.0.2 checks: the rounding fix stays off by default, and the published claims match their sources."""
import json
import subprocess
import sys
from pathlib import Path

from lastdose.simulation import Simulation, run_one

ROOT = Path(__file__).resolve().parents[2]


def test_ceil_flag_is_off_by_default(cfg_small, cat_small):
    s = Simulation(cat_small, cfg_small, "S0", "P0", 0)
    assert not s.reg.get("ceil_fixed_fraction")


def test_default_results_unchanged_by_flag_absence(cfg_small, cat_small):
    a, _, _ = run_one(cat_small, cfg_small, "S1", "P1", 3)
    b, _, _ = run_one(cat_small, cfg_small, "S1", "P1", 3, regulatory={"ceil_fixed_fraction": False})
    assert a["uncovered_dde"] == b["uncovered_dde"] and a["expiry_aed"] == b["expiry_aed"]


def test_ceil_fix_lets_arrivals_at_the_import_rule_pass(cfg_small, cat_small):
    f = cfg_small["assumptions"]["shelf_life"]["import_min_fraction"]   # the grid's "two-thirds" level is this value
    off, _, _ = run_one(cat_small, cfg_small, "S0", "P0", 0, regulatory={"arrival_fraction": f})
    on, _, _ = run_one(cat_small, cfg_small, "S0", "P0", 0, regulatory={"arrival_fraction": f, "ceil_fixed_fraction": True}, check=True)
    assert off["import_rejected_units"] > 0          # the defect: batches exactly at the rule were rejected
    assert on["import_rejected_units"] == 0 and on["fill_rate"] > off["fill_rate"]


def test_verify_claims_passes():
    out = subprocess.run([sys.executable, "scripts/verify_claims.py"], cwd=ROOT, capture_output=True, text=True)
    assert out.returncode == 0, out.stdout[-2000:]


def test_diagnostics_consistent_with_main_results():
    d = json.loads((ROOT / "frontend/public/data/diagnostics.json").read_text())
    rows = json.loads((ROOT / "results/summaries/main_rows.json").read_text())
    p3 = [r["uncovered_dde"] for r in rows if r["scenario"] == "S0" and r["policy"] == "P3"]
    assert abs(sum(p3) / len(p3) - d["outages"]["results"]["with_outages"]["dde"]["P3"]) < 1e-6
    w, o = d["outages"]["results"]["with_outages"]["P3_minus_P1"], d["outages"]["results"]["outages_off"]["P3_minus_P1"]
    assert w["lo"] <= w["mean"] <= w["hi"] and o["lo"] <= o["mean"] <= o["hi"]
    assert round(-w["per_rep"][0]) == 947 and round(-o["per_rep"][0]) == 74   # earlier one-run check reproduced


def test_factorial_cells_for_main_policies_exist():
    f = json.loads((ROOT / "frontend/public/data/factorial.json").read_text())
    have = {(c["scenario"], c["policy"]) for c in f["cells"]}
    for s in [f"S{i}" for i in range(8)]:
        for k in ["F-B0-R0-single", "F-B1-R0-single", "F-B1-R1-single", "F-B1-R1-dual_agent", "F-B1-R1-independent"]:
            assert (s, k) in have
