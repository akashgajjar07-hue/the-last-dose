"""Replenishment mathematics and purchase-order lifecycle (spec 9.5, 11.3).

Order status transitions (each with timestamp):
  open -> (partially_shipped) -> received
  open/partially_shipped -> past_due (promised date passed, not complete)
  past_due -> written_down (removed from inventory position; NOT cancelled; agent may still ship)
  written_down/past_due -> cancelled (only if cancellation allowed; fee charged on unshipped value)
  any open -> deferred (shipment pushed out; fee) -> back to open on new date
"""
from __future__ import annotations
import math
from dataclasses import dataclass, field


def sigma_lead_time_demand(mu_d: float, sigma_d: float, mean_lt: float, sigma_lt: float,
                           review: float) -> float:
    """sqrt((L+R) sigma_D^2 + mu_D^2 sigma_L^2): assumes independent daily demand and demand
    independent of lead time (declared; ED-01)."""
    return math.sqrt((mean_lt + review) * sigma_d ** 2 + (mu_d ** 2) * sigma_lt ** 2)


def order_up_to(mu_d: float, sigma_d: float, mean_lt: float, sigma_lt: float, review: float,
                z: float, extra_cover_days: float = 0.0, usable_days: float | None = None,
                floor_units: float = 0.0) -> dict:
    """Returns base target, cap and final target. Final target is never negative (ED-03).
    z sets a cycle-service *target*; it does not guarantee a realised fill rate (ED-01)."""
    sig = sigma_lead_time_demand(mu_d, sigma_d, mean_lt, sigma_lt, review)
    s_base = mu_d * (mean_lt + review) + z * sig
    s_raw = s_base + max(0.0, extra_cover_days) * mu_d
    s_raw = max(s_raw, floor_units)
    cap = float("inf") if usable_days is None else max(0.0, mu_d * usable_days)
    s = max(0.0, min(s_raw, cap))
    return {"sigma": sig, "s_base": s_base, "s_cap": cap, "s": s, "cap_binding": s_raw > cap}


def round_order(q_raw: float, pack: int, moq: int, cap_units: float, free_capacity: float) -> tuple[int, str | None]:
    """Pack rounding and MOQ without silently violating hard limits (shelf cap, storage).
    Returns (quantity, exception or None)."""
    if q_raw <= 0:
        return 0, None
    hard = min(cap_units, free_capacity)
    q = int(math.ceil(q_raw / pack) * pack)
    q = max(q, moq)
    if q > hard:
        q = int(math.floor(hard / pack) * pack)
        if q < moq or q <= 0:
            return 0, "no_feasible_order"     # explicit exception recorded by caller
        return q, "rounded_down_to_hard_limit"
    return q, None


@dataclass
class PurchaseOrder:
    po_id: int
    sku: int
    agent: int
    qty: int
    placed: int
    promised: int
    kind: str = "routine"          # routine | expedite | spot | independent
    unit_price: float = 0.0
    contract_price: float = 0.0
    shipped: int = 0
    received: int = 0
    status: str = "open"
    counted_in_ip: bool = True
    deferrals: int = 0
    defer_until: int = -1
    cancelled_qty: int = 0
    fees: float = 0.0
    history: list = field(default_factory=list)

    @property
    def outstanding(self) -> int:
        return self.qty - self.shipped - self.cancelled_qty

    def mark(self, t: int, status: str):
        if status != self.status:
            self.history.append((t, status))
            self.status = status
