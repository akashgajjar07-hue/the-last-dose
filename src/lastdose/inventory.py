"""Batch ledger primitives: batches, FEFO issuing, expiry, quarantine and exposure.

Conventions (consolidated spec 9.2):
* A batch is issuable on day t only while t < expiry (DoH 3.4.1: expired *on* the date).
* Near-expiry (expiry - t <= 90) is a flag, never treated as expired.
* FEFO tie-break: (expiry, batch_id) ascending -> deterministic.
"""
from __future__ import annotations
from bisect import insort
from dataclasses import dataclass, field

NEAR_EXPIRY_DAYS = 90


@dataclass(slots=True)
class Batch:
    bid: int
    sku: int
    mfg: int          # manufacture day (simulation day index, may be negative)
    exp: int          # expiry day (expired on this day)
    qty: int
    cost: float       # acquisition cost per unit (AED)
    src: int = -1     # source facility id (for quality holds)
    hold: str | None = None   # None=available, 'receipt', 'quality'
    release: int = -1          # day hold ends
    destroy: bool = False      # quality-hold outcome decided at hold start (keyed RNG)

    def key(self):
        return (self.exp, self.bid)

    def __lt__(self, other):
        return (self.exp, self.bid) < (other.exp, other.bid)


class Stock:
    """Batches of one SKU at one location, kept sorted FEFO."""
    __slots__ = ("batches",)

    def __init__(self):
        self.batches: list[Batch] = []

    def add(self, b: Batch):
        if b.qty <= 0:
            return
        insort(self.batches, b)

    def total(self) -> int:
        return sum(b.qty for b in self.batches)

    def available(self, t: int) -> int:
        return sum(b.qty for b in self.batches if b.hold is None and b.exp > t)

    def quarantined(self) -> int:
        return sum(b.qty for b in self.batches if b.hold is not None)

    def expected_quarantine_release(self, p_destroy: float = 0.5) -> float:
        """Quarantine counts in inventory position only with an expected-release factor:
        receipt quarantine releases fully (1.0); quality holds release with (1 - p_destroy).
        The planner never sees the hidden per-batch outcome."""
        s = 0.0
        for b in self.batches:
            if b.hold == "receipt":
                s += b.qty
            elif b.hold == "quality":
                s += (1.0 - p_destroy) * b.qty
        return s

    def value(self) -> float:
        return sum(b.qty * b.cost for b in self.batches)

    def issue_fefo(self, qty: int, t: int) -> list[tuple[Batch, int]]:
        """Remove up to qty units from available, unexpired batches in FEFO order.
        Returns list of (batch, units) actually issued (batch objects are the originals)."""
        out = []
        if qty <= 0:
            return out
        remaining = qty
        for b in self.batches:
            if remaining == 0:
                break
            if b.hold is not None or b.exp <= t or b.qty == 0:
                continue
            take = b.qty if b.qty <= remaining else remaining
            b.qty -= take
            remaining -= take
            out.append((b, take))
        if out:
            self.batches = [b for b in self.batches if b.qty > 0]
        return out

    def take_batch(self, bid: int, qty: int) -> int:
        for b in self.batches:
            if b.bid == bid:
                take = min(qty, b.qty)
                b.qty -= take
                if b.qty == 0:
                    self.batches.remove(b)
                return take
        return 0

    def expire(self, t: int) -> list[Batch]:
        """Remove batches with exp <= t (any hold state). Returns removed batches."""
        gone = [b for b in self.batches if b.exp <= t]
        if gone:
            self.batches = [b for b in self.batches if b.exp > t]
        return gone

    def release_holds(self, t: int) -> tuple[int, int]:
        """Release holds whose release day has come. Quality-hold batches flagged destroy are
        removed. Returns (units_released, units_destroyed_value_aed*1000 int-safe? no) ->
        (released_units, destroyed_units)."""
        rel = des = 0
        keep = []
        for b in self.batches:
            if b.hold is not None and b.release <= t:
                if b.hold == "quality" and b.destroy:
                    des += b.qty
                    continue
                b.hold = None
                rel += b.qty
            keep.append(b)
        if des:
            self.batches = keep
        return rel, des

    def destroyed_value(self, t: int) -> float:
        return sum(b.qty * b.cost for b in self.batches
                   if b.hold == "quality" and b.destroy and b.release <= t)


def exposure(batches: list[tuple[int, int]], mu: float, t: int, near: bool = False,
             near_days: int = NEAR_EXPIRY_DAYS) -> list[float]:
    """Deterministic expiry exposure per batch (spec 9.6), FEFO-consistent.

    batches: list of (expiry_day, qty) for released stock, any order.
    Returns exposure per batch in the input order. Earlier-expiring batches consume first,
    so exposure is never double counted: sum(exposure) <= total qty.
    near=True uses (expiry - near_days) as the usable end (projected near-expiry exposure).
    """
    order = sorted(range(len(batches)), key=lambda k: (batches[k][0], k))
    res = [0.0] * len(batches)
    consumed_before = 0.0
    for k in order:
        e, q = batches[k]
        end = e - near_days if near else e
        horizon = max(0, end - t)
        capacity = mu * horizon - consumed_before   # demand available to this batch
        usable = min(q, max(0.0, capacity))
        res[k] = q - usable
        consumed_before += usable
    return res


def remaining_usable_days(shelf_life: int, arrival_fraction: float, age_at_dispatch: float,
                          inbound_days: float, near_days: int = NEAR_EXPIRY_DAYS) -> float:
    """U in spec 9.5: usable days on arrival at W, floored at zero (correction ED-03)."""
    import math
    u = math.floor(arrival_fraction * shelf_life) - age_at_dispatch - inbound_days - near_days
    return max(0.0, u)
