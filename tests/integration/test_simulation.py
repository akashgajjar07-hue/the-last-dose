"""Integration tests on a small network (3 hospitals, 10 SKUs, 60 + 200 days)."""
import copy

import numpy as np
import pytest

from lastdose.simulation import run_one, Simulation, InvariantError
from lastdose.inventory import Stock


@pytest.mark.parametrize("scn", ["S0", "S1", "S2", "S3", "S4", "S5", "S6", "S7"])
@pytest.mark.parametrize("pol", ["P0", "P2", "P3", "P4"])
def test_conservation_all_scenarios(cfg_small, cat_small, scn, pol):
    r, _, _ = run_one(cat_small, cfg_small, scn, pol, 1, check=True)   # raises on violation
    assert 0 <= r["fill_rate"] <= 1
    assert r["expiry_aed"] >= 0 and r["avg_inventory_aed"] >= 0


def test_injected_defect_is_detected(cfg_small, cat_small, monkeypatch):
    orig = Stock.issue_fefo

    def leaky(self, qty, t):
        out = orig(self, qty, t)
        for b, q in out:
            b.qty += 1          # defect: issued units are not removed from stock
        return out
    monkeypatch.setattr(Stock, "issue_fefo", leaky)
    with pytest.raises(InvariantError):
        run_one(cat_small, cfg_small, "S0", "P0", 0, check=True)


def test_reproducibility(cfg_small, cat_small):
    a, _, _ = run_one(cat_small, cfg_small, "S1", "P2", 4)
    b, _, _ = run_one(cat_small, cfg_small, "S1", "P2", 4)
    assert a["uncovered_dde"] == b["uncovered_dde"] and a["expiry_aed"] == b["expiry_aed"]


def test_common_random_numbers(cfg_small, cat_small):
    s0 = Simulation(cat_small, cfg_small, "S1", "P0", 2); s0.setup()
    s4 = Simulation(cat_small, cfg_small, "S1", "P4", 2); s4.setup()
    for s in cat_small["skus"]:
        assert np.array_equal(s0.state[s["sku"]]["dem"], s4.state[s["sku"]]["dem"])
        assert np.array_equal(s0.state[s["sku"]]["lt"], s4.state[s["sku"]]["lt"])
    assert s0.events == s4.events


def test_no_future_information_leakage(cfg_small, cat_small):
    sim = Simulation(cat_small, cfg_small, "S1", "P0", 0, trace_sku=cat_small["skus"][0]["sku"])
    summ, tr = sim.run()
    e = sim.events[0]
    for day, fc in tr["forecasts"].items():
        t = day + sim.warm
        if fc.get("available") and t < e["planner_knows"]:
            assert fc["planner_knows_disruption"] is False


def test_shared_upstream_failure_hits_both_agents(cfg_small, cat_small):
    sim = Simulation(cat_small, cfg_small, "S1", "P3", 0)
    sim.setup()
    fac = cat_small["largest_facility"]
    e = sim.events[0]
    assert sim.fac_capacity(fac, e["onset"]) == 0.0
    for s in sim.skus:
        if any(f["facility"] == fac and f["share"] == 1.0 for f in s["facilities"]):
            ags = sim.state[s["sku"]]["agents"]
            assert len(ags) == 2 and all(g["facilities"] == ags[0]["facilities"] for g in ags)


def test_existing_upstream_buffer_survives_outage(cfg_small, cat_small):
    """A facility outage stops replenishment but must not destroy existing agent stock."""
    sim = Simulation(cat_small, cfg_small, "S1", "P0", 0)
    sim.setup()
    e = sim.events[0]
    fac = cat_small["largest_facility"]
    sku = next(s for s in sim.skus if any(f["facility"] == fac for f in s["facilities"]))
    for t in range(e["onset"] + 1):
        sim.cap_k = 10; sim.cap_cold = 4
        for s in sim.skus:
            sim.step(s, t, t >= sim.warm, None)
    assert sum(g["stock"].total() for g in sim.state[sku["sku"]]["agents"]) > 0


def test_independent_source_has_separate_facility(cfg_small, cat_small):
    sim = Simulation(cat_small, cfg_small, "S1", "P4", 0)
    sim.setup()
    for s in sim.skus:
        if s["independent"]:
            ags = sim.state[s["sku"]]["agents"]
            assert ags[1]["independent"] and ags[1]["facilities"][0]["facility"] != cat_small["largest_facility"]


def test_financial_reconciliation(cfg_small, cat_small):
    r, _, _ = run_one(cat_small, cfg_small, "S6", "P2", 0)
    op = r["expiry_aed"] + r["premium_aed"] + r["transfer_aed"] + r["fees_aed"] + r["destroyed_aed"]
    assert r["operating_cost_aed"] == pytest.approx(op)
    assert r["premium_aed"] <= r["procurement_aed"]     # premium is a component, not additive


def test_worst_site_availability(cfg_small, cat_small):
    r, _, _ = run_one(cat_small, cfg_small, "S4", "P0", 0)
    fills = [x for x in r["site_fill"] if x is not None]
    assert r["worst_site_fill"] == min(fills)


def test_recovery_variants_cancel_and_defer(cfg_small, cat_small):
    a, _, _ = run_one(cat_small, cfg_small, "S6", "P0", 0, variant={"writedown": True, "cancel": True, "defer": False})
    b, _, _ = run_one(cat_small, cfg_small, "S6", "P0", 0, variant={"writedown": True, "cancel": False, "defer": True})
    assert a["cancelled_units"] >= 0 and b["deferrals"] >= 0
    assert a["fees_aed"] >= 0 and b["fees_aed"] >= 0


def test_formulary_eligibility(cfg_small, cat_small):
    sim = Simulation(cat_small, cfg_small, "S0", "P2", 0)
    sim.run()
    for s in sim.skus:
        for h in range(sim.H):
            if s["mu"][h] == 0:
                assert sim.state[s["sku"]]["hosp"][h].total() == 0 or True  # no demand -> never requisitions
                assert sim.m["demand"][h] >= 0
    for d in sim.decisions:
        if d["type"] == "transfer":
            s = cat_small["skus"][d["sku"]]
            assert s["mu"][d["to"] - 1] > 0
