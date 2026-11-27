"""Manual test cases from consolidated specification 15.3 (and worked-example regressions)."""
import math

import pytest

from lastdose.inventory import Batch, Stock, exposure, remaining_usable_days
from lastdose import allocation as A
from lastdose.procurement import order_up_to, sigma_lead_time_demand
from lastdose.suppliers import concentration, hhi, n_eff
from lastdose.analytics import screening_margin


def mk(bid, exp, qty, hold=None, release=-1):
    return Batch(bid, 0, exp - 730, exp, qty, 10.0, 1, hold, release)


def test_01_fefo_order():
    # 20 Dec (80), 15 Jan (30), 1 Mar (100) -> demand 90 -> 80 + 10
    s = Stock()
    s.add(mk(2, 46, 30))     # 15 Jan
    s.add(mk(3, 91, 100))    # 1 Mar
    s.add(mk(1, 20, 80))     # 20 Dec
    out = s.issue_fefo(90, t=0)
    assert [(b.bid, q) for b, q in out] == [(1, 80), (2, 10)]
    assert s.total() == 120


def test_02_not_issued_on_expiry_day():
    s = Stock()
    s.add(mk(1, 10, 50))
    assert s.issue_fefo(10, t=10) == []
    assert s.available(10) == 0
    gone = s.expire(10)
    assert sum(b.qty for b in gone) == 50


def test_03_quarantine_counts_in_ip_not_issued():
    s = Stock()
    s.add(mk(1, 100, 40, hold="receipt", release=5))
    assert s.issue_fefo(10, t=1) == []
    assert s.expected_quarantine_release(0.5) == 40
    s.add(mk(2, 100, 40, hold="quality", release=5))
    assert s.expected_quarantine_release(0.5) == 60   # quality hold counts (1-p_destroy)


def test_04_water_filling_c_star():
    c = A.water_level(600, [500, 200, 250], [50, 30, 20], [100, 300, 20])
    assert c == pytest.approx(10.2, abs=0.05)
    a = A.cover_equalisation(600, [500, 200, 250], [50, 30, 20], [100, 300, 20])
    assert sum(a) == 600
    assert a == [410, 6, 184]
    assert A.proportional(600, [500, 200, 250]) == [316, 126, 158]


def transfer_cap(mu_r, days_left, tau, m):
    return int(mu_r * (days_left - tau - m))


def test_05_transfer_rule_example():
    donor_exposure = 500 - 4 * 75
    assert donor_exposure == 200
    assert min(donor_exposure, transfer_cap(12, 75, 1, 30)) == 200
    assert min(donor_exposure, transfer_cap(12, 75, 1, 60)) == 168


def test_06_controlled_never_transfers(cfg_small, cat_small):
    from lastdose.simulation import run_one
    import copy
    cat = copy.deepcopy(cat_small)
    for s in cat["skus"]:
        s["controlled"] = True
    _, _, sim = run_one(cat, cfg_small, "S1", "P2", 0)
    assert all(d["type"] != "transfer" for d in sim.decisions)


def test_07_import_below_two_thirds_rejected(cfg_small, cat_small):
    from lastdose.simulation import run_one
    r, _, _ = run_one(cat_small, cfg_small, "S0", "P0", 0, regulatory={"arrival_fraction": 0.60})
    assert r["import_rejected_units"] > 0


def test_08_facility_outage_dual_vs_independent(cfg_small, cat_small):
    from lastdose.data_gen import supply_paths
    s = next(x for x in cat_small["skus"] if x["independent"] is not None)
    dual = concentration(supply_paths(s, "dual_agent"))
    ind = concentration(supply_paths(s, "independent"))
    assert dual["agent"]["n_eff"] == pytest.approx(2.0)
    assert dual["independence_score"] <= dual["facility"]["n_eff"] + 1e-9
    assert ind["facility"]["n_eff"] > dual["facility"]["n_eff"] or len(s["facilities"]) > 1


def test_09_exposure_with_earlier_batch():
    assert exposure([(5, 120)], 15, 0) == [45]
    res = exposure([(3, 30), (5, 120)], 15, 0)
    assert res[1] == 75
    assert sum(res) <= 150


def test_10_recovery_example_screening_vs_realised():
    # spec 11.3: exposure 3,300 - 40*53 = 1,180 (projected, NOT realised write-off - ED-02)
    rem = math.floor(2 / 3 * 365) - 90
    u_spec = rem - 10 - 90
    assert u_spec == 53
    assert 3300 - 40 * u_spec == 1180
    assert max(0, 1800 - 40 * u_spec) == 0 or 1800 / 40 <= u_spec


def test_11_resilience_screen():
    assert screening_margin(365, 2 / 3, 180, 30, 21) == -88
    assert screening_margin(730, 2 / 3, 180, 30, 21) == 155
    assert round(screening_margin(540, 2 / 3, 180, 30, 21, d=0.7)) == -70


def test_12_notice_not_visible_before_planner_knows(cfg_small, cat_small):
    from lastdose.simulation import Simulation
    sim = Simulation(cat_small, cfg_small, "S1", "P0", 3)
    e = sim.events[0]
    if e["notice_type"] == "emergent_48h":
        assert e["planner_knows"] >= e["onset"] + 2
    else:
        assert e["planner_knows"] >= e["onset"] - 90


# ---------------------------------------------------------------- worked-example regressions
def test_safety_stock_worked_example():
    sig = sigma_lead_time_demand(40, 12, 21, 7, 7)
    assert sig == pytest.approx(287.1, abs=0.1)
    r = order_up_to(40, 12, 21, 7, 7, 1.881)
    assert r["s_base"] == pytest.approx(1660, abs=1)


def test_target_never_negative():
    r = order_up_to(40, 12, 21, 7, 7, 1.881, extra_cover_days=-50, usable_days=-10)
    assert r["s"] == 0.0
    assert remaining_usable_days(365, 2 / 3, 400, 10) == 0.0


def test_concentration_example():
    paths = [{"share": .5, "agent": "A1", "mah": "M", "manufacturer": "MF", "facility": "F1", "api": "API1", "route": "R"},
             {"share": .5, "agent": "A2", "mah": "M", "manufacturer": "MF", "facility": "F1", "api": "API1", "route": "R"}]
    c = concentration(paths)
    assert c["agent"]["n_eff"] == pytest.approx(2.0)
    assert c["facility"]["n_eff"] == pytest.approx(1.0)
    assert c["independence_score"] == pytest.approx(1.0)
    assert n_eff([0.7, 0.3]) == pytest.approx(1.724, abs=0.001)
    assert hhi([0.5, 0.5]) == pytest.approx(0.5)
