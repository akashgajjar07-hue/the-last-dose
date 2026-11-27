"""Integer-conserving scarce-stock allocation rules (spec 9.10).

All functions return a list of non-negative integers a_h with sum(a) == min(A, sum(r))
and a_h <= r_h. They never decide for individual patients.
"""
from __future__ import annotations
import math


def _largest_remainder(shares: list[float], total: int, caps: list[int]) -> list[int]:
    base = [min(caps[i], int(math.floor(s))) for i, s in enumerate(shares)]
    left = total - sum(base)
    order = sorted(range(len(shares)), key=lambda i: (-(shares[i] - math.floor(shares[i])), i))
    while left > 0:
        progressed = False
        for i in order:
            if left == 0:
                break
            if base[i] < caps[i]:
                base[i] += 1
                left -= 1
                progressed = True
        if not progressed:
            break
    return base


def fcfs(available: int, requests: list[int]) -> list[int]:
    out, left = [], max(0, available)
    for r in requests:
        g = min(max(0, r), left)
        out.append(g)
        left -= g
    return out


def proportional(available: int, requests: list[int]) -> list[int]:
    req = [max(0, r) for r in requests]
    tot = sum(req)
    give = min(max(0, available), tot)
    if tot == 0 or give == 0:
        return [0] * len(req)
    if give == tot:
        return req[:]
    shares = [give * r / tot for r in req]
    return _largest_remainder(shares, give, req)


def cover_equalisation(available: int, requests: list[int], mu: list[float],
                       on_hand: list[int]) -> list[int]:
    """Water-filling: find c* with sum_h min(r_h, max(0, c* mu_h - I_h)) = A."""
    req = [max(0, r) for r in requests]
    tot = sum(req)
    give = min(max(0, available), tot)
    if give == 0:
        return [0] * len(req)
    if give == tot:
        return req[:]

    def alloc(c):
        return [min(req[i], max(0.0, c * mu[i] - on_hand[i])) if mu[i] > 0 else 0.0
                for i in range(len(req))]

    lo, hi = 0.0, 1.0
    while sum(alloc(hi)) < give and hi < 1e7:
        hi *= 2
    for _ in range(80):
        mid = (lo + hi) / 2
        if sum(alloc(mid)) > give:
            hi = mid
        else:
            lo = mid
    shares = alloc(hi)
    s = sum(shares)
    if s > 0:
        shares = [x * give / s for x in shares]
    out = _largest_remainder(shares, give, req)
    # sites with mu=0 but positive request get leftovers only if any remain
    left = give - sum(out)
    if left > 0:
        extra = proportional(left, [req[i] - out[i] for i in range(len(req))])
        out = [out[i] + extra[i] for i in range(len(req))]
    return out


def water_level(available: int, requests: list[int], mu: list[float], on_hand: list[int]) -> float:
    """Return c* (days of cover) for reporting/tests."""
    req = [max(0, r) for r in requests]

    def tot(c):
        return sum(min(req[i], max(0.0, c * mu[i] - on_hand[i])) for i in range(len(req)))

    lo, hi = 0.0, 1.0
    while tot(hi) < available and hi < 1e7:
        hi *= 2
    for _ in range(100):
        mid = (lo + hi) / 2
        if tot(mid) > available:
            hi = mid
        else:
            lo = mid
    return lo


def constrained_priority(available: int, requests: list[int], mu: list[float],
                         on_hand: list[int], reserves: list[int]) -> list[int]:
    """Minimum reserves first (e.g. PP-1 cover floors), then cover equalisation."""
    req = [max(0, r) for r in requests]
    first = fcfs(available, [min(req[i], max(0, reserves[i] - on_hand[i])) for i in range(len(req))])
    left = available - sum(first)
    rest = cover_equalisation(left, [req[i] - first[i] for i in range(len(req))], mu,
                              [on_hand[i] + first[i] for i in range(len(req))])
    return [first[i] + rest[i] for i in range(len(req))]


RULES = {"fcfs": fcfs, "proportional": proportional}
