import pytest

from lastdose import allocation as A
from lastdose.inventory import Batch, Stock, exposure
from lastdose.procurement import round_order, PurchaseOrder
from lastdose.analytics import pareto_front, recovery_time, adaptive_stop, paired_bootstrap


@pytest.mark.parametrize("fn", [A.fcfs, A.proportional])
def test_allocation_integer_conserving(fn):
    for avail in (0, 1, 7, 50, 1000):
        req = [3, 0, 17, 9]
        out = fn(avail, req)
        assert all(isinstance(x, int) and x >= 0 for x in out)
        assert sum(out) == min(avail, sum(req))
        assert all(o <= r for o, r in zip(out, req))


def test_cover_equalisation_edge_cases():
    assert A.cover_equalisation(0, [5, 5], [1, 1], [0, 0]) == [0, 0]
    assert A.cover_equalisation(10, [0, 0], [1, 1], [0, 0]) == [0, 0]
    assert A.cover_equalisation(100, [5, 5], [1, 1], [0, 0]) == [5, 5]   # request caps
    out = A.cover_equalisation(7, [5, 5, 5], [1, 0, 2], [0, 0, 0])
    assert sum(out) == 7 and all(o <= 5 for o in out)


def test_constrained_priority_reserves_first():
    out = A.constrained_priority(10, [10, 10], [1, 1], [0, 0], [8, 0])
    assert out[0] >= 8 and sum(out) == 10


def test_zero_demand_and_empty_stock():
    s = Stock()
    assert s.issue_fefo(5, 0) == []
    s.add(Batch(1, 0, 0, 100, 10, 1.0))
    assert s.issue_fefo(0, 0) == []
    assert s.total() == 10


def test_near_expiry_is_not_expiry():
    s = Stock()
    s.add(Batch(1, 0, 0, 50, 10, 1.0))   # 50 days left: near-expiry (<90) but usable
    assert s.available(0) == 10
    assert s.expire(0) == []
    assert exposure([(50, 10)], 1.0, 0, near=True)[0] == 10
    assert exposure([(50, 10)], 1.0, 0)[0] == 0


def test_round_order_respects_hard_limits():
    q, exc = round_order(13, 10, 10, cap_units=15, free_capacity=1e9)
    assert q == 10 and exc == "rounded_down_to_hard_limit"
    q, exc = round_order(3, 10, 10, cap_units=5, free_capacity=1e9)
    assert q == 0 and exc == "no_feasible_order"
    assert round_order(-5, 10, 10, 1e9, 1e9) == (0, None)


def test_order_status_history():
    po = PurchaseOrder(1, 0, 0, 100, 0, 14)
    po.mark(15, "past_due")
    po.mark(45, "written_down")
    assert po.status == "written_down" and po.outstanding == 100   # written down != cancelled
    po.cancelled_qty = 100
    po.mark(45, "cancelled")
    assert po.outstanding == 0
    assert [h[1] for h in po.history] == ["past_due", "written_down", "cancelled"]


def test_pareto_dominance():
    pts = [{"uncovered_dde": 1, "expiry_aed": 1, "avg_inventory_aed": 1},
           {"uncovered_dde": 2, "expiry_aed": 2, "avg_inventory_aed": 2},
           {"uncovered_dde": 0, "expiry_aed": 5, "avg_inventory_aed": 1}]
    assert pareto_front(pts) == [True, False, True]


def test_recovery_censoring():
    days, ok = recovery_time([0.5] * 30, 0, 0.9)
    assert ok is False and days == 30          # censored at horizon, not dropped
    days, ok = recovery_time([0.5] * 5 + [1.0] * 10, 0, 0.9)
    assert ok and days == 5


def test_adaptive_stop_handles_zero_effect():
    assert adaptive_stop([0.0, 0.0, 0.0, 0.0], 0.10, 0.25, 400) is True     # absolute tolerance
    assert adaptive_stop([1.0] * 5, 0.10, 0.25, 5) is True                   # max reps cap
    ci = paired_bootstrap([1, 2, 3, 4])
    assert ci["lo"] <= ci["mean"] <= ci["hi"]
