"""Three-echelon, batch-level, daily pharmaceutical supply simulation (spec 9).

Echelons: E0 authorised agents (agent-owned, batch-level, regulatory floor, external market
demand), E1 central warehouse (network-owned), E2 hospitals (network-owned).

Daily event order (identical for all policies; spec 9.3, refined in ED-08):
  1 expire  2 near-expiry flag (implicit)  3 arrivals (import rule at E0; receipt quarantine
  at W)  4 quarantine releases + quality events starting today  5 hospital demand (FEFO)
  6 information update (notices visible to planner)  7 hospital review  8 W allocation
  9 lateral transfers (P2+)  10 W replenishment / past-due / cancellation  11 upstream:
  agents ship POs (deferral check), serve external market, order and receive production
  12 metrics.
Physical disruptions act from onset; planner knowledge only from planner_knows.
"""
from __future__ import annotations
import math
from collections import deque
import numpy as np

from .inventory import Batch, Stock, exposure
from . import allocation as alloc
from .procurement import PurchaseOrder, order_up_to, round_order
from .scenarios import realise_events, background_agent_outages, affected_skus
from .forecast import depletion_forecast


class InvariantError(AssertionError):
    pass


def _keyed(seed, *key):
    return np.random.default_rng([seed, *key])


class Simulation:
    def __init__(self, catalog, cfg, scenario_id, policy_id, rep, sku_ids=None, variant=None,
                 trace_sku=None, check=False, seed=2026, regulatory=None, demand_bias=1.0):
        self.cat = catalog
        self.a = cfg["assumptions"]
        self.prof = cfg["profile"]
        self.pol = dict(cfg["policies"][policy_id])
        self.pol_id = policy_id
        self.p1_budget = cfg["policies"].get("p1_budget_aed")
        self.scn_id = scenario_id
        self.scn = cfg["scenarios"][scenario_id]
        self.rep = rep
        self.seed = seed
        self.check = check
        self.trace_sku = trace_sku
        self.variant = dict(variant or {})
        self.reg = {"e0_floor_days": self.a["upstream"]["e0_floor_days"], "e1_floor": False, "hmin": False,
                    "arrival_fraction": None, "demand_shift": 1.0}
        self.reg.update(regulatory or {})
        self.demand_bias = demand_bias
        self.warm = self.prof["warmup_days"]
        self.eval = self.prof["eval_days"]
        self.T = self.warm + self.eval
        self.H = len(catalog["sites"]) - 1
        self.skus = [catalog["skus"][i] for i in (sku_ids if sku_ids is not None else range(len(catalog["skus"])))]
        beh = self.scn.get("behaviour", {})
        self.writedown = self.variant.get("writedown", beh.get("writedown", False))
        self.cancel_ok = self.variant.get("cancel", False)
        self.defer_ok = self.variant.get("defer", False)
        self.inflate = beh.get("hospital_inflation", False) and self.variant.get("inflation", True)
        self.events = realise_events(scenario_id, self.scn, catalog, self.a, self.warm, self.eval, rep, seed)
        self.affected = affected_skus(self.events, catalog) & {s["sku"] for s in self.skus}
        self._bid = 0
        self._po = 0
        self.decisions = []
        self.exceptions = []
        self._init_metrics()

    # ------------------------------------------------------------------ helpers
    def new_bid(self):
        self._bid += 1
        return self._bid

    def season(self, t):
        return 1.0 + self.a["demand"]["seasonal_amplitude"] * math.sin(2 * math.pi * t / 365)

    def fac_capacity(self, fac, t):
        cap = 1.0
        ramp = self.a["upstream"]["recovery_ramp_days"]
        for e in self.events:
            if e["type"] in ("facility", "quality") and e["facility"] == fac:
                if e["onset"] <= t < e["end"]:
                    cap = min(cap, e["capacity"])
                elif e["end"] <= t < e["end"] + ramp:
                    cap = min(cap, (t - e["end"] + 1) / ramp)
        return cap

    def route_state(self, route, t):
        mult, cold = 1.0, 1.0
        for e in self.events:
            if e["type"] == "route" and e["route"] == route and e["onset"] <= t < e["end"]:
                mult, cold = e["lt_mult"], e["cold_capacity"]
        return mult, cold

    def agent_up(self, ag, t):
        for s, e, _ in self.agent_outages.get(ag, []):
            if s <= t < e:
                return False
        return True

    def agent_known_down(self, ag, t):
        for s, e, k in self.agent_outages.get(ag, []):
            if k <= t < e + self.a["notice"]["internal_lag_days"]:
                return True
        return False

    def demand_mult(self, sku, h, t):
        m = 1.0
        for e in self.events:
            if not (e["onset"] <= t < e["end"]):
                continue
            if e["type"] == "demand" and sku["therapeutic_class"] == e["klass"] and h in e["hospitals"]:
                m *= e["multiplier"]
            if e["type"] in ("facility",) and e.get("surge", 1.0) != 1.0 and sku["sku"] in self.affected:
                m *= e["surge"]
        return m

    # ------------------------------------------------------------------ setup
    def _init_metrics(self):
        H = len(self.cat["sites"]) - 1
        self.m = {
            "demand": [0] * H, "issued": [0] * H, "unmet": [0] * H,
            "demand_pp1": [0] * H, "issued_pp1": [0] * H,
            "stockout_site_sku_days": 0, "uncovered_dde": 0.0, "unmet_low_mu_units": 0,
            "expired_units_net": 0, "expiry_aed_net": 0.0, "expired_units_e0": 0, "expiry_aed_e0": 0.0,
            "destroyed_units": 0, "destroyed_aed": 0.0,
            "inv_value_sum": 0.0, "inv_value_e0_sum": 0.0, "days": 0,
            "procurement_aed": 0.0, "premium_aed": 0.0, "transfer_aed": 0.0, "fees_aed": 0.0,
            "transfers": 0, "transfers_expiry": 0, "transfers_stockout": 0, "transfer_units": 0,
            "transfers_needing_approval": 0, "transfers_blocked_reserve": 0,
            "receipts_units": 0, "near_expiry_receipts_units": 0,
            "issue_shelf_sum": 0.0, "issue_shelf_units": 0, "issue_shelf_hist": [0] * 12,
            "po_due": 0, "po_otif": 0, "import_rejected_units": 0, "no_feasible_orders": 0,
            "external_lost_units": 0, "cancelled_units": 0, "deferrals": 0, "writedowns": 0,
            "spot_orders": 0,
        }
        T = self.warm + self.eval
        self.aff_demand = np.zeros(T)
        self.aff_issued = np.zeros(T)
        self.aff_ip = np.zeros(T)
        self.aff_s = np.zeros(T)
        self.aff_mu = np.zeros(T)

    def setup(self):
        a, T = self.a, self.T
        self.state = {}
        agent_ids = set()
        for s in self.skus:
            agent_ids.update([s["agent_primary"], s["agent_secondary"]])
            if s["independent"]:
                agent_ids.add(s["independent"]["agent"])
        self.agent_outages = background_agent_outages(sorted(agent_ids), a, T, self.rep, self.seed)
        k = a["demand"]["dispersion_k"]
        for s in self.skus:
            i = s["sku"]
            # ---- exogenous streams keyed by (seed, rep, scenario, sku, stream): CRN across policies
            rd = _keyed(self.seed, 1, self.rep, int(self.scn_id[1:]), i)
            dem = np.zeros((self.H, T), dtype=np.int64)
            for h in range(self.H):
                mu = s["mu"][h] * self.reg["demand_shift"]
                if mu <= 0:
                    continue
                means = np.array([mu * self.season(t) * self.demand_mult(s, h, t) for t in range(T)])
                p = k / (k + means)
                dem[h] = rd.negative_binomial(k, p)
            rl = _keyed(self.seed, 2, self.rep, i)
            lt_med = a["lead_time"]["agent_to_w_median_days"]
            lt = np.maximum(a["lead_time"]["agent_to_w_min_days"],
                            np.round(lt_med * np.exp(rl.normal(0, a["lead_time"]["agent_to_w_sigma_log"], T)))).astype(int)
            imp = np.maximum(5, np.round(a["lead_time"]["import_median_days"] *
                                         np.exp(rl.normal(0, a["lead_time"]["import_sigma_log"], T)))).astype(int)
            qd = rl.integers(a["quarantine"]["receipt_days_range"][0], a["quarantine"]["receipt_days_range"][1] + 1, T)
            fr = rl.uniform(*a["shelf_life"]["arrival_fraction_range"], T)
            if self.reg["arrival_fraction"] is not None:
                fr = np.full(T, float(self.reg["arrival_fraction"]))
            for e in self.events:
                if e["type"] == "freshness":
                    sub = rl.uniform(*e["fraction"], T)
                    fr[e["onset"]:e["end"]] = sub[e["onset"]:e["end"]]
            ext = {}
            for role, ag in (("A", s["agent_primary"]), ("B", s["agent_secondary"])):
                ext[role] = _keyed(self.seed, 3, self.rep, i, ag).poisson(1.0, T)  # unit-rate base, scaled later
            if s["independent"]:
                ext["I"] = _keyed(self.seed, 3, self.rep, i, s["independent"]["agent"]).poisson(1.0, T)
            self.state[i] = self._init_sku(s, dem, lt, imp, qd, fr, ext)

    def _agents_for(self, s):
        """Agent records under the policy's sourcing mode."""
        mode = self.pol["sourcing"]
        mk = s["mu_market"]
        floor = self.reg["e0_floor_days"]
        ags = []
        if mode == "dual_agent":
            for role, ag in (("A", s["agent_primary"]), ("B", s["agent_secondary"])):
                ags.append({"role": role, "agent": ag, "mu_market": mk * 0.5, "net_share": 0.5,
                            "facilities": s["facilities"], "independent": False})
        else:
            ags.append({"role": "A", "agent": s["agent_primary"], "mu_market": mk, "net_share": 1.0,
                        "facilities": s["facilities"], "independent": False})
        if mode == "independent" and s["independent"]:
            ags[0]["net_share"] = 1.0 - self.a["policy"]["independent_share"]
            d = s["independent"]
            ags.append({"role": "I", "agent": d["agent"], "mu_market": mk * self.a["policy"]["independent_share"],
                        "net_share": self.a["policy"]["independent_share"],
                        "facilities": [{"facility": d["facility"], "share": 1.0, "route": d["route"],
                                        "manufacturer": d["manufacturer"], "api": d["api"]}],
                        "independent": True})
        for g in ags:
            g["floor_units"] = floor * g["mu_market"]
            g["stock"] = Stock()
            g["pipeline"] = []      # (arrive_day, Batch)
            g["backlog"] = 0.0
            g["ext_rate"] = g["mu_market"] - s["mu_network"] * g["net_share"]
        return ags

    def _init_sku(self, s, dem, lt, imp, qd, fr, ext):
        a = self.a
        SL = s["shelf_life_days"]
        st = {"dem": dem, "lt": lt, "imp": imp, "qd": qd, "fr": fr, "ext": ext,
              "W": Stock(), "Wtransit": [], "hosp": [Stock() for _ in range(self.H)],
              "htransit": [], "pos": [], "hist": [deque(maxlen=a["demand"]["forecast_window_days"]) for _ in range(self.H)],
              "nethist": deque(maxlen=a["demand"]["forecast_window_days"]), "S": 0.0, "known_events": set(),
              "spot_done": set(), "recv_remaining": deque(maxlen=10)}
        st["agents"] = self._agents_for(s)
        mu_net = s["mu_network"]
        # FEFO-consistent initial stock with ages
        for g in st["agents"]:
            q = int(g["floor_units"] + 14 * g["mu_market"])
            self._seed_batches(g["stock"], s, q, max_age=self.reg["e0_floor_days"], f=0.8)
        self._seed_batches(st["W"], s, int(mu_net * 30), max_age=30, f=0.8, extra_age=self.reg["e0_floor_days"] / 2)
        for h in range(self.H):
            if s["mu"][h] > 0:
                self._seed_batches(st["hosp"][h], s, int(s["mu"][h] * 14), max_age=14, f=0.8,
                                   extra_age=self.reg["e0_floor_days"] / 2 + 15)
                for _ in range(a["demand"]["forecast_window_days"]):
                    st["hist"][h].append(s["mu"][h])
        for _ in range(a["demand"]["forecast_window_days"]):
            st["nethist"].append(mu_net)
        # P1 extra cover (budget-scaled later)
        st["extra_cover"] = 0.0
        if self.pol["buffer"]:
            pp = s["planning_priority"]
            st["extra_cover"] = a["policy"]["extra_cover_days"][pp] * a["policy"]["independence_scaling"][s["independence_class"]]
        return st

    def _seed_batches(self, stock, s, qty, max_age, f, extra_age=0.0):
        if qty <= 0:
            return
        SL = s["shelf_life_days"]
        n = 4
        for j in range(n):
            age = extra_age + max_age * (j + 0.5) / n
            rem = int(f * SL - age)
            if rem <= 5:
                rem = 5
            exp = rem
            stock.add(Batch(self.new_bid(), s["sku"], exp - SL, exp, qty // n + (1 if j < qty % n else 0),
                            s["unit_cost_aed"], s["facilities"][0]["facility"]))

    def apply_budget(self):
        """Scale P1 extra cover so total extra stock value <= budget (if set)."""
        if not self.pol["buffer"] or self.p1_budget in (None, 0):
            return
        tot = sum(self.state[s["sku"]]["extra_cover"] * s["mu_network"] * s["unit_cost_aed"] for s in self.skus)
        if tot > self.p1_budget > 0:
            f = self.p1_budget / tot
            for s in self.skus:
                self.state[s["sku"]]["extra_cover"] *= f

    # ------------------------------------------------------------------ totals (invariant)
    def system_units(self, i):
        st = self.state[i]
        tot = st["W"].total() + sum(b.qty for _, b in st["Wtransit"])
        tot += sum(h.total() for h in st["hosp"]) + sum(b.qty for _, b, _ in st["htransit"])
        for g in st["agents"]:
            tot += g["stock"].total() + sum(b.qty for _, b in g["pipeline"])
        return tot

    # ------------------------------------------------------------------ run
    def run(self):
        self.setup()
        self.apply_budget()
        T = self.T
        trace = {} if self.trace_sku is not None else None
        if trace is not None:
            self._init_trace(trace)
        for t in range(T):
            self.cap_k = self.a["transfers"]["daily_capacity"]
            self.cap_cold = self.a["transfers"]["daily_cold_capacity"]
            ev_today = t >= self.warm
            for s in self.skus:
                self.step(s, t, ev_today, trace)
        return self.summary(), trace

    def step(self, s, t, ev_today, trace):
        a = self.a
        i = s["sku"]
        st = self.state[i]
        flows = {"produced": 0, "issued": 0, "external": 0, "expired": 0, "destroyed": 0, "rejected": 0}
        if self.check:
            before = self.system_units(i)
        cost = s["unit_cost_aed"]
        SL = s["shelf_life_days"]
        near = a["shelf_life"]["near_expiry_days"]
        # 1 expire
        for g in st["agents"]:
            for b in g["stock"].expire(t):
                flows["expired"] += b.qty
                if ev_today:
                    self.m["expired_units_e0"] += b.qty
                    self.m["expiry_aed_e0"] += b.qty * b.cost
        for stock in [st["W"]] + st["hosp"]:
            for b in stock.expire(t):
                flows["expired"] += b.qty
                if ev_today:
                    self.m["expired_units_net"] += b.qty
                    self.m["expiry_aed_net"] += b.qty * b.cost
        # 3 arrivals: production at agents (import rule), agent->W, W/H->H
        for g in st["agents"]:
            keep = []
            for arr, b in g["pipeline"]:
                if arr <= t:
                    if (b.exp - t) < a["shelf_life"]["import_min_fraction"] * SL - 1e-9:
                        flows["rejected"] += b.qty
                        if ev_today:
                            self.m["import_rejected_units"] += b.qty
                    else:
                        g["stock"].add(b)
                else:
                    keep.append((arr, b))
            g["pipeline"] = keep
        keep = []
        for arr, b in st["Wtransit"]:
            if arr <= t:
                if b.exp <= t:
                    flows["expired"] += b.qty
                    if ev_today:
                        self.m["expired_units_net"] += b.qty
                        self.m["expiry_aed_net"] += b.qty * b.cost
                    continue
                b.hold = "receipt"
                b.release = t + int(st["qd"][t])
                st["W"].add(b)
                st["recv_remaining"].append(b.exp - t)
                if ev_today:
                    self.m["receipts_units"] += b.qty
                    if b.exp - t <= near:
                        self.m["near_expiry_receipts_units"] += b.qty
            else:
                keep.append((arr, b))
        st["Wtransit"] = keep
        keep = []
        for arr, b, dest in st["htransit"]:
            if arr <= t:
                if b.exp <= t:
                    flows["expired"] += b.qty
                    if ev_today:
                        self.m["expired_units_net"] += b.qty
                        self.m["expiry_aed_net"] += b.qty * b.cost
                    continue
                st["hosp"][dest].add(b)
                if ev_today:
                    self.m["receipts_units"] += b.qty
                    if b.exp - t <= near:
                        self.m["near_expiry_receipts_units"] += b.qty
            else:
                keep.append((arr, b, dest))
        st["htransit"] = keep
        # 4 quality events starting today, then releases
        for e in self.events:
            if e["type"] == "quality" and e["onset"] == t:
                self._quality_hold(s, st, e, t)
        for g in st["agents"]:
            _, d = g["stock"].release_holds(t)
            if d:
                flows["destroyed"] += d
        for stock in [st["W"]] + st["hosp"]:
            dv = stock.destroyed_value(t)
            _, d = stock.release_holds(t)
            if d:
                flows["destroyed"] += d
                if ev_today:
                    self.m["destroyed_units"] += d
                    self.m["destroyed_aed"] += dv
        # 5 hospital demand (FEFO)
        net_dem = 0
        net_iss = 0
        for h in range(self.H):
            if s["mu"][h] <= 0:
                continue
            d = int(st["dem"][h, t])
            st["hist"][h].append(d)
            net_dem += d
            got = st["hosp"][h].issue_fefo(d, t)
            iss = sum(q for _, q in got)
            net_iss += iss
            flows["issued"] += iss
            if ev_today:
                self.m["demand"][h] += d
                self.m["issued"][h] += iss
                if s["planning_priority"] == 1:
                    self.m["demand_pp1"][h] += d
                    self.m["issued_pp1"][h] += iss
                un = d - iss
                self.m["unmet"][h] += un
                if un > 0:
                    self.m["stockout_site_sku_days"] += 1
                    if s["mu"][h] >= 0.1:
                        self.m["uncovered_dde"] += un / s["mu"][h]
                    else:
                        self.m["unmet_low_mu_units"] += un
                for b, q in got:
                    rem = b.exp - t
                    self.m["issue_shelf_sum"] += rem * q
                    self.m["issue_shelf_units"] += q
                    self.m["issue_shelf_hist"][min(11, rem // 90)] += q
        st["nethist"].append(net_dem)
        # 6 information update
        knows = [e for e in self.events if e["planner_knows"] <= t and e["type"] != "freshness"]
        disruption_known = any(e["planner_knows"] <= t < e["recovery_known"] + 14 for e in knows)
        # 7 hospital review
        R = a["network"]["hospital_review_days"]
        z = a["policy"]["z_service"]
        requests = [0] * self.H
        mus = [0.0] * self.H
        onh = [0] * self.H
        for h in range(self.H):
            if s["mu"][h] <= 0:
                continue
            hist = st["hist"][h]
            mu_h = max(1e-6, (sum(hist) / len(hist)) * self.demand_bias)
            mus[h] = mu_h
            avail = st["hosp"][h].available(t)
            onh[h] = avail
            if (t + h) % R != 0:
                continue
            tau = a["network"]["w_to_h_lead_days"]
            sd_h = float(np.std(hist)) if len(hist) > 1 else math.sqrt(mu_h)
            S_h = mu_h * (R + tau) + z * sd_h * math.sqrt(R + tau)
            if self.reg["hmin"] and s["planning_priority"] == 1:
                S_h = max(S_h, a["policy"]["hmin_days_pp1"] * mu_h)
            if self.inflate and disruption_known and i in self.affected:
                S_h *= a["recovery"]["hospital_inflation"]
            ip_h = avail + st["hosp"][h].expected_quarantine_release(a["quarantine"]["quality_destroy_prob"]) \
                + sum(b.qty for _, b, dd in st["htransit"] if dd == h)
            requests[h] = max(0, int(math.ceil(S_h - ip_h)))
        # 8 W allocation
        if sum(requests) > 0:
            A = st["W"].available(t)
            rule = self.pol["allocation"]
            if A >= sum(requests):
                give = requests
            elif rule == "proportional":
                give = alloc.proportional(A, requests)
            elif rule == "fcfs":
                give = alloc.fcfs(A, requests)
            elif rule == "constrained_priority":
                res = [int(14 * mus[h]) if s["planning_priority"] == 1 else 0 for h in range(self.H)]
                give = alloc.constrained_priority(A, requests, mus, onh, res)
            else:
                give = alloc.cover_equalisation(A, requests, mus, onh)
            for h, q in enumerate(give):
                if q <= 0:
                    continue
                for b, u in st["W"].issue_fefo(q, t):
                    nb = Batch(self.new_bid(), i, b.mfg, b.exp, u, b.cost, b.src)
                    st["htransit"].append((t + a["network"]["w_to_h_lead_days"], nb, h))
        # 9 lateral transfers
        if self.pol["redistribution"] and not (s["controlled"] and a["transfers"]["exclude_controlled"]):
            self._transfers(s, st, t, mus, ev_today)
        # 10 W replenishment
        self._replenish(s, st, t, disruption_known, knows, ev_today)
        # 11 upstream
        flows["external"], produced = self._upstream(s, st, t, ev_today)
        flows["produced"] += produced
        # 12 metrics
        if ev_today:
            nv = st["W"].value() + sum(hh.value() for hh in st["hosp"]) + \
                sum(b.qty * b.cost for _, b, _ in st["htransit"])
            self.m["inv_value_sum"] += nv
            self.m["inv_value_e0_sum"] += sum(g["stock"].value() for g in st["agents"])
            if i == self.skus[0]["sku"]:
                self.m["days"] += 1
        if i in self.affected:
            self.aff_demand[t] += net_dem
            self.aff_issued[t] += net_iss
            self.aff_ip[t] += st["IP"]
            self.aff_s[t] += st["S"]
            self.aff_mu[t] += s["mu_network"]
        if trace is not None and i == self.trace_sku:
            self._record_trace(trace, s, st, t, net_dem, net_iss)
        if self.check:
            after = self.system_units(i)
            expect = before + flows["produced"] - flows["issued"] - flows["external"] - flows["expired"] \
                - flows["destroyed"] - flows["rejected"]
            if after != expect:
                raise InvariantError(f"conservation failed sku={i} t={t}: before={before} after={after} expect={expect} flows={flows}")
            for stock in [st["W"]] + st["hosp"] + [g["stock"] for g in st["agents"]]:
                if any(b.qty < 0 for b in stock.batches):
                    raise InvariantError(f"negative stock sku={i} t={t}")

    # ------------------------------------------------------------------ quality hold
    def _quality_hold(self, s, st, e, t):
        lb = e["lookback"]
        qh = self.a["quarantine"]["quality_hold_days"]
        pdes = self.a["quarantine"]["quality_destroy_prob"]
        stocks = [g["stock"] for g in st["agents"]] + [st["W"]] + st["hosp"]
        held = 0
        for stock in stocks:
            for b in stock.batches:
                if b.src == e["facility"] and b.mfg >= t - lb and b.hold != "quality":
                    b.hold = "quality"
                    b.release = t + qh
                    b.destroy = bool(_keyed(self.seed, 5, self.rep, b.bid % 100000).random() < pdes)
                    held += b.qty
        # in-transit to W/H: held on arrival via src check is not modelled; documented limitation
        if held:
            self.decisions.append({"t": t, "sku": s["sku"], "type": "quality_hold", "units": held,
                                   "actor": "rule", "note": "batches from affected facility quarantined"})

    # ------------------------------------------------------------------ transfers
    def _transfers(self, s, st, t, mus, ev_today):
        a = self.a
        tr = a["transfers"]
        tau = 1
        m = tr["margin_days"]
        R = a["network"]["hospital_review_days"]
        z = a["policy"]["z_service"]
        cold = s["storage_class"] != "CRT"
        if (self.cap_cold if cold else self.cap_k) <= 0:
            return
        hosps = [h for h in range(self.H) if s["mu"][h] > 0]
        if len(hosps) < 2:
            return
        avail = {h: st["hosp"][h].available(t) for h in hosps}
        reserve = {h: mus[h] * (R + 1) + z * math.sqrt(max(mus[h], 1e-6) * (R + 1)) for h in hosps}
        moves = []
        # (a) prevent stockout: recipient cover < 2 days and W cannot cover its need today
        w_left = st["W"].available(t)
        for r in hosps:
            if True:
                if mus[r] <= 0 or avail[r] >= 2 * mus[r]:
                    continue
                need = int(math.ceil(mus[r] * (R + 1) - avail[r]
                                     - sum(b.qty for _, b, dd in st["htransit"] if dd == r)))
                if need <= 0 or w_left >= need:
                    continue
                for d in sorted(hosps, key=lambda x: -(avail[x] - reserve[x])):
                    if d == r or need <= 0:
                        continue
                    excess = int(avail[d] - reserve[d])
                    if excess <= 0:
                        continue
                    for b in st["hosp"][d].batches:
                        if b.hold is not None or b.exp <= t or need <= 0 or excess <= 0:
                            continue
                        life_cap = int(mus[r] * (b.exp - t - tau - m))
                        q = min(need, excess, b.qty, max(0, life_cap))
                        if q > 0:
                            moves.append((d, r, b, q, "prevent_stockout"))
                            need -= q
                            excess -= q
                            avail[d] -= q
                            avail[r] += q
        # (b) avoid expiry: donor exposure (hard expiry) and donor reserve protection
        for d in hosps:
            bl = [b for b in st["hosp"][d].batches if b.hold is None and b.exp > t]
            if not bl:
                continue
            ex = exposure([(b.exp, b.qty) for b in bl], mus[d], t)
            for b, x in zip(bl, ex):
                x = int(x)
                if x <= 0:
                    continue
                room = int(avail[d] - reserve[d])
                if room <= 0:
                    self.m["transfers_blocked_reserve"] += 1 if t >= self.warm else 0
                    continue
                q0 = min(x, room)
                best, bestcap = None, 0
                for r in hosps:
                    if r == d:
                        continue
                    ahead = sum(bb.qty for bb in st["hosp"][r].batches if bb.hold is None and bb.exp <= b.exp)
                    cap = int(mus[r] * (b.exp - t - tau - m) - ahead)
                    if cap > bestcap:
                        best, bestcap = r, cap
                if best is None:
                    continue
                q = min(q0, bestcap, b.qty)
                if q > 0:
                    moves.append((d, best, b, q, "avoid_expiry"))
                    avail[d] -= q
                    avail[best] += q
        for d, r, b, q, purpose in moves:
            if cold:
                if self.cap_cold <= 0:
                    break
            elif self.cap_k <= 0:
                break
            taken = st["hosp"][d].take_batch(b.bid, q)
            if taken <= 0:
                continue
            value = taken * b.cost
            needs = value > tr["auto_approval_value_aed"] or (b.exp - t) <= a["shelf_life"]["near_expiry_days"]
            delay = tr["approval_delay_days"] if needs else 0
            nb = Batch(self.new_bid(), s["sku"], b.mfg, b.exp, taken, b.cost, b.src)
            st["htransit"].append((t + tau + delay, nb, r))
            if cold:
                self.cap_cold -= 1
            else:
                self.cap_k -= 1
            if t >= self.warm:
                c = tr["fixed_cost_aed"] + tr["unit_cost_aed"] * taken + (tr["cold_surcharge_aed"] if cold else 0)
                self.m["transfer_aed"] += c
                self.m["transfers"] += 1
                self.m["transfer_units"] += taken
                self.m["transfers_expiry" if purpose == "avoid_expiry" else "transfers_stockout"] += 1
                self.m["transfers_needing_approval"] += 1 if needs else 0
            if len(self.decisions) < 5000:
                self.decisions.append({"t": t, "sku": s["sku"], "type": "transfer", "purpose": purpose,
                                       "from": d + 1, "to": r + 1, "units": taken, "batch": b.bid,
                                       "approval": "simulated_governance_approved" if needs else "auto",
                                       "actor": "governance_sim" if needs else "rule"})

    # ------------------------------------------------------------------ W replenishment
    def _usable_days(self, s, st):
        a = self.a
        rem = (sum(st["recv_remaining"]) / len(st["recv_remaining"])) if st["recv_remaining"] else \
            0.75 * s["shelf_life_days"] - self.reg["e0_floor_days"] / 2
        # ED-04: cap on HARD expiry minus quarantine and a downstream consumption margin
        # (hospital review + transit + 7 d). The spec's planning cap subtracted the 90-day
        # near-expiry window, which drove targets to zero for short-shelf-life SKUs even though
        # near-expiry stock remains usable (it is a flag, DoH 2.16).
        margin = a["network"]["hospital_review_days"] + a["network"]["w_to_h_lead_days"] + 7
        return max(0.0, rem - sum(a["quarantine"]["receipt_days_range"]) / 2 - margin)

    def _replenish(self, s, st, t, disruption_known, knows, ev_today):
        a = self.a
        i = s["sku"]
        cost = s["unit_cost_aed"]
        mu = max(1e-6, (sum(st["nethist"]) / len(st["nethist"])) * self.demand_bias)
        if "sd" not in st or t % a["network"]["warehouse_review_days"] == 0:
            st["sd"] = float(np.std(st["nethist"])) if len(st["nethist"]) > 1 else math.sqrt(mu)
        sd = st["sd"]
        lt_med = a["lead_time"]["agent_to_w_median_days"]
        sig_l = lt_med * a["lead_time"]["agent_to_w_sigma_log"]
        floor_units = 180 * mu if self.reg["e1_floor"] else 0.0
        tgt = order_up_to(mu, sd, lt_med, sig_l, a["network"]["warehouse_review_days"], a["policy"]["z_service"],
                          extra_cover_days=st["extra_cover"], usable_days=self._usable_days(s, st),
                          floor_units=floor_units)
        st["S"] = tgt["s"]
        # past-due / write-down / cancellation
        for po in st["pos"]:
            if po.outstanding <= 0 or po.status in ("cancelled",):
                continue
            if t > po.promised and po.status in ("open", "partially_shipped", "deferred"):
                po.mark(t, "past_due")
            if self.writedown and po.status == "past_due" and t - po.promised >= a["recovery"]["writedown_after_past_due_days"]:
                po.counted_in_ip = False
                po.mark(t, "written_down")
                if ev_today:
                    self.m["writedowns"] += 1
            if self.cancel_ok and po.status in ("past_due", "written_down") and \
                    t - po.promised >= a["recovery"]["writedown_after_past_due_days"]:
                fee = a["finance"]["cancel_fee_fraction"] * po.outstanding * po.unit_price
                newly = po.outstanding
                po.cancelled_qty += newly
                po.fees += fee
                po.mark(t, "cancelled")
                if ev_today:
                    self.m["fees_aed"] += fee
                    self.m["cancelled_units"] += newly
        open_counted = sum(po.outstanding for po in st["pos"] if po.counted_in_ip and po.status != "cancelled")
        ip = st["W"].available(t) + st["W"].expected_quarantine_release(a["quarantine"]["quality_destroy_prob"]) \
            + sum(b.qty for _, b in st["Wtransit"]) + open_counted
        st["IP"] = ip
        # notice-driven spot order (shared control, all policies)
        for e in knows:
            if e["id"] in st["spot_done"] or i not in self.affected or e["type"] == "demand":
                continue
            if e["planner_knows"] > t:
                continue
            st["spot_done"].add(e["id"])
            remaining = max(0, e["onset"] + e["est_duration"] - t)
            q = int(mu * min(remaining, 60))
            if q > 0:
                self._place(s, st, t, q, kind="spot")
                ip += q
                if ev_today:
                    self.m["spot_orders"] += 1
        if t % a["network"]["warehouse_review_days"] != 0:
            return
        q_raw = tgt["s"] - ip
        q, exc = round_order(q_raw, s["pack_size"], s["moq"], tgt["s_cap"] - ip if tgt["s_cap"] != float("inf") else 1e12, 1e12)
        if exc == "no_feasible_order":
            if ev_today:
                self.m["no_feasible_orders"] += 1
            if len(self.exceptions) < 2000:
                self.exceptions.append({"t": t, "sku": i, "type": "no_feasible_order", "q_raw": round(q_raw, 1)})
            return
        if q > 0:
            self._place(s, st, t, q, kind="routine")

    def _place(self, s, st, t, q, kind):
        a = self.a
        agents = st["agents"]
        cost = s["unit_cost_aed"]
        lt_med = a["lead_time"]["agent_to_w_median_days"]
        splits = []
        if self.pol["sourcing"] == "dual_agent" and len(agents) == 2:
            down = [self.agent_known_down(g["agent"], t) for g in agents]
            if down[0] and not down[1]:
                splits = [(agents[1], q)]
            elif down[1] and not down[0]:
                splits = [(agents[0], q)]
            else:
                splits = [(agents[0], q - q // 2), (agents[1], q // 2)]
        elif self.pol["sourcing"] == "independent" and len(agents) == 2:
            qi = int(round(q * agents[1]["net_share"]))
            splits = [(agents[0], q - qi), (agents[1], qi)]
        else:
            splits = [(agents[0], q)]
        for g, qq in splits:
            if qq <= 0:
                continue
            prem = 0.0
            if kind == "spot":
                prem = a["finance"]["spot_premium"]
            elif g["independent"]:
                prem = a["finance"]["independent_source_premium"]
            self._po += 1
            promised = t + (a["lead_time"]["expedite_days"] if kind == "spot" else lt_med)
            po = PurchaseOrder(self._po, s["sku"], g["agent"], int(qq), t, promised, kind,
                               unit_price=cost * (1 + prem), contract_price=cost)
            po.history.append((t, "open"))
            po.role = g["role"]
            st["pos"].append(po)

    # ------------------------------------------------------------------ upstream (E0)
    def _upstream(self, s, st, t, ev_today):
        a = self.a
        u = a["upstream"]
        ext_total = 0
        produced = 0
        SL = s["shelf_life_days"]
        for g in st["agents"]:
            stock = g["stock"]
            up = self.agent_up(g["agent"], t)
            avail = stock.available(t)
            scarce = avail < 0.5 * g["floor_units"]
            alpha = a["network"]["share_of_abu_dhabi_market"]
            net_cap = avail if not scarce else int(alpha * avail)
            spot_cap = avail if not scarce else int(min(avail, 2 * alpha * avail))
            # ship POs (spot first, then by placement)
            pos = [p for p in st["pos"] if getattr(p, "role", "A") == g["role"] and p.outstanding > 0
                   and p.status != "cancelled"]
            pos.sort(key=lambda p: (0 if p.kind == "spot" else 1, p.placed, p.po_id))
            for po in pos:
                if not up:
                    break
                if po.defer_until > t:
                    continue
                cap = spot_cap if po.kind == "spot" else net_cap
                q = min(po.outstanding, cap)
                if q <= 0:
                    continue
                if self.defer_ok and po.deferrals < a["recovery"]["max_deferrals"] and po.status in ("past_due", "written_down"):
                    if st["IP"] + (q if not po.counted_in_ip else 0) > st["S"] * (1 + a["recovery"]["cap_allowance"]):
                        po.deferrals += 1
                        po.defer_until = t + a["recovery"]["defer_days"]
                        fee = a["finance"]["defer_fee_fraction"] * q * po.unit_price
                        po.fees += fee
                        po.mark(t, "deferred")
                        if ev_today:
                            self.m["fees_aed"] += fee
                            self.m["deferrals"] += 1
                        continue
                got = stock.issue_fefo(q, t)
                shipped = sum(x for _, x in got)
                if shipped <= 0:
                    continue
                lt = int(st["lt"][t]) if po.kind != "spot" else a["lead_time"]["expedite_days"]
                arrive = t + lt
                for b, x in got:
                    st["Wtransit"].append((arrive, Batch(self.new_bid(), s["sku"], b.mfg, b.exp, x, po.contract_price, b.src)))
                po.shipped += shipped
                avail -= shipped
                net_cap -= shipped
                spot_cap -= shipped
                if ev_today:
                    self.m["procurement_aed"] += shipped * po.unit_price
                    self.m["premium_aed"] += shipped * (po.unit_price - po.contract_price)
                if po.outstanding == 0:
                    if ev_today and po.promised >= self.warm:
                        self.m["po_due"] += 1
                        if arrive <= po.promised:
                            self.m["po_otif"] += 1
                    po.mark(t, "shipped_complete")
                else:
                    po.mark(t, "partially_shipped")
            # external market demand (outside the network)
            rate = max(0.0, g["ext_rate"])
            if rate > 0:
                dq = int(round(st["ext"][g["role"]][t] * rate))
                got = stock.issue_fefo(dq, t)
                sold = sum(x for _, x in got)
                ext_total += sold
                if ev_today:
                    self.m["external_lost_units"] += dq - sold
            # production ordering (every agent_review_days)
            if t % u["agent_review_days"] == 0:
                pipe = sum(b.qty for _, b in g["pipeline"])
                target = g["floor_units"] + (u["agent_review_days"] + a["lead_time"]["import_median_days"]) * g["mu_market"]
                need = target - (stock.total() + pipe + g["backlog"])
                if need > 0:
                    g["backlog"] += need
            # production shipments from facilities
            if g["backlog"] > 0:
                for f in g["facilities"]:
                    capf = self.fac_capacity(f["facility"], t)
                    mult, coldcap = self.route_state(f["route"], t)
                    if s["storage_class"] != "CRT":
                        capf *= coldcap
                    daily = u["production_capacity_multiple"] * g["mu_market"] * f["share"] * capf
                    q = int(min(g["backlog"] * f["share"] + 0.999, daily))
                    if q <= 0:
                        continue
                    g["backlog"] = max(0.0, g["backlog"] - q)
                    imp = int(round(st["imp"][t] * mult))
                    arr = t + imp
                    frac = float(st["fr"][min(arr, self.T - 1)])
                    # v1.0.2: a fixed arrival fraction (paradox grid) is meant to arrive *at* the rule,
                    # so it rounds up; random arrival fractions keep the original floor().
                    rnd = math.ceil if self.reg.get("ceil_fixed_fraction") else math.floor
                    exp = arr + int(rnd(frac * SL))
                    g["pipeline"].append((arr, Batch(self.new_bid(), s["sku"], exp - SL, exp, q, s["unit_cost_aed"], f["facility"])))
                    produced += q
        return ext_total, produced

    # ------------------------------------------------------------------ trace
    def _init_trace(self, tr):
        tr.update({"days": [], "w_avail": [], "w_quar": [], "w_ip": [], "w_s": [], "h_avail": [], "demand": [],
                   "issued": [], "w_arrivals": [], "e0_stock": [], "forecasts": {}, "snapshots": {}})

    def _record_trace(self, tr, s, st, t, net_dem, net_iss):
        if t < self.warm:
            return
        tr["days"].append(t - self.warm)
        tr["w_avail"].append(st["W"].available(t))
        tr["w_quar"].append(st["W"].quarantined())
        tr["w_ip"].append(round(st.get("IP", 0), 1))
        tr["w_s"].append(round(st["S"], 1))
        tr["h_avail"].append([st["hosp"][h].available(t) for h in range(self.H)])
        tr["demand"].append(net_dem)
        tr["issued"].append(net_iss)
        tr["w_arrivals"].append(sum(b.qty for arr, b in st["Wtransit"] if arr == t + 1))
        tr["e0_stock"].append(sum(g["stock"].total() for g in st["agents"]))
        if (t - self.warm) % 5 == 0:
            tr["forecasts"][t - self.warm] = self._forecast(s, st, t)
        if (t - self.warm) % 15 == 0:
            tr["snapshots"][t - self.warm] = self._snapshot(s, st, t)

    def _forecast(self, s, st, t):
        mu = sum(st["nethist"]) / len(st["nethist"])
        sd = float(np.std(st["nethist"]))
        usable = st["W"].available(t) + sum(h.available(t) for h in st["hosp"])
        arrivals = []
        knows = [e for e in self.events if e["planner_knows"] <= t < e["recovery_known"] and e["type"] != "freshness"]
        est_end = max([e["onset"] + e["est_duration"] for e in knows], default=None)
        for arr, b in st["Wtransit"]:
            arrivals.append((arr - t, b.qty))
        for po in st["pos"]:
            if po.counted_in_ip and po.outstanding > 0 and po.status != "cancelled":
                day = max(po.promised, t + 1)
                if est_end is not None and po.role != "I":
                    day = max(day, est_end + self.a["lead_time"]["agent_to_w_median_days"])
                arrivals.append((day - t, po.outstanding))
        r = depletion_forecast(usable, mu, sd, arrivals, seed=int(t) + 13)
        r["planner_knows_disruption"] = bool(knows)
        return r

    def _snapshot(self, s, st, t):
        mu_net = max(1e-6, sum(st["nethist"]) / len(st["nethist"]))
        locs = []
        for h in range(self.H):
            mu_h = max(1e-6, sum(st["hist"][h]) / len(st["hist"][h])) if s["mu"][h] > 0 else 0.0
            bl = st["hosp"][h].batches
            rel = [b for b in bl if b.hold is None and b.exp > t]
            hard = exposure([(b.exp, b.qty) for b in rel], mu_h, t)
            nearx = exposure([(b.exp, b.qty) for b in rel], mu_h, t, near=True)
            hm = {b.bid: (hx, nx) for b, hx, nx in zip(rel, hard, nearx)}
            locs.append({"site": h + 1, "mu": round(mu_h, 3), "batches": [
                {"bid": b.bid, "qty": b.qty, "mfg": b.mfg - self.warm, "exp": b.exp - self.warm,
                 "remaining": b.exp - t, "hold": b.hold or "released",
                 "hard_exposure": round(hm.get(b.bid, (0, 0))[0], 1),
                 "near_exposure": round(hm.get(b.bid, (0, 0))[1], 1),
                 "write_off_aed": round(hm.get(b.bid, (0, 0))[0] * b.cost, 2)} for b in bl]})
        wb = st["W"].batches
        rel = [b for b in wb if b.hold is None and b.exp > t]
        hard = exposure([(b.exp, b.qty) for b in rel], mu_net, t)
        nearx = exposure([(b.exp, b.qty) for b in rel], mu_net, t, near=True)
        hm = {b.bid: (hx, nx) for b, hx, nx in zip(rel, hard, nearx)}
        locs.insert(0, {"site": 0, "mu": round(mu_net, 3), "batches": [
            {"bid": b.bid, "qty": b.qty, "mfg": b.mfg - self.warm, "exp": b.exp - self.warm, "remaining": b.exp - t,
             "hold": b.hold or "released", "hard_exposure": round(hm.get(b.bid, (0, 0))[0], 1),
             "near_exposure": round(hm.get(b.bid, (0, 0))[1], 1),
             "write_off_aed": round(hm.get(b.bid, (0, 0))[0] * b.cost, 2)} for b in wb]})
        pos = [{"po": p.po_id, "kind": p.kind, "role": getattr(p, "role", "A"), "qty": p.qty, "shipped": p.shipped,
                "outstanding": p.outstanding, "placed": p.placed - self.warm, "promised": p.promised - self.warm,
                "status": p.status, "counted_in_ip": p.counted_in_ip,
                "history": [[h0 - self.warm, h1] for h0, h1 in p.history]}
               for p in st["pos"] if p.outstanding > 0 or p.placed >= t - 60]
        return {"t": t - self.warm, "locations": locs, "pos": pos[-40:], "ip": round(st.get("IP", 0), 1),
                "s": round(st["S"], 1), "mu_net": round(mu_net, 3)}

    # ------------------------------------------------------------------ summary
    def summary(self):
        m = self.m
        d = max(1, m["days"])
        demand = sum(m["demand"])
        issued = sum(m["issued"])
        site_fill = [(m["issued"][h] / m["demand"][h]) if m["demand"][h] > 0 else None for h in range(self.H)]
        pp1_fill = [(m["issued_pp1"][h] / m["demand_pp1"][h]) if m["demand_pp1"][h] > 0 else None for h in range(self.H)]
        hold = self.a["finance"]["holding_rate_per_year"]
        avg_inv = m["inv_value_sum"] / d
        res = {
            "scenario": self.scn_id, "policy": self.pol_id, "rep": self.rep, "n_skus": len(self.skus),
            "fill_rate": issued / demand if demand else None,
            "site_fill": site_fill,
            "worst_site_fill": min([x for x in site_fill if x is not None], default=None),
            "worst_site_pp1_fill": min([x for x in pp1_fill if x is not None], default=None),
            "stockout_site_sku_days": m["stockout_site_sku_days"],
            "uncovered_dde": m["uncovered_dde"], "unmet_low_mu_units": m["unmet_low_mu_units"],
            "expiry_aed": m["expiry_aed_net"], "expired_units": m["expired_units_net"],
            "e0_expiry_aed": m["expiry_aed_e0"], "e0_expired_units": m["expired_units_e0"],
            "destroyed_aed": m["destroyed_aed"],
            "avg_inventory_aed": avg_inv, "avg_e0_inventory_aed": m["inv_value_e0_sum"] / d,
            "holding_cost_aed": avg_inv * hold * d / 365,
            "procurement_aed": m["procurement_aed"], "premium_aed": m["premium_aed"],
            "transfer_aed": m["transfer_aed"], "fees_aed": m["fees_aed"],
            "operating_cost_aed": m["expiry_aed_net"] + m["premium_aed"] + m["transfer_aed"] + m["fees_aed"] + m["destroyed_aed"],
            "near_expiry_receipt_rate": (m["near_expiry_receipts_units"] / m["receipts_units"]) if m["receipts_units"] else None,
            "mean_remaining_shelf_at_issue": (m["issue_shelf_sum"] / m["issue_shelf_units"]) if m["issue_shelf_units"] else None,
            "issue_shelf_hist": m["issue_shelf_hist"],
            "otif": (m["po_otif"] / m["po_due"]) if m["po_due"] else None,
            "transfers": m["transfers"], "transfers_expiry": m["transfers_expiry"],
            "transfers_stockout": m["transfers_stockout"], "transfer_units": m["transfer_units"],
            "transfers_needing_approval": m["transfers_needing_approval"],
            "transfers_blocked_reserve": m["transfers_blocked_reserve"],
            "import_rejected_units": m["import_rejected_units"], "no_feasible_orders": m["no_feasible_orders"],
            "external_lost_units": m["external_lost_units"], "spot_orders": m["spot_orders"],
            "writedowns": m["writedowns"], "cancelled_units": m["cancelled_units"], "deferrals": m["deferrals"],
            "n_affected_skus": len(self.affected),
        }
        res.update(self._recovery_metrics())
        res["events"] = [{k: (v - self.warm if k in ("onset", "end", "notice_to_doh", "planner_knows", "recovery_known") else v)
                          for k, v in e.items()} for e in self.events]
        return res

    def _recovery_metrics(self):
        from .analytics import recovery_time
        out = {"aff_fill_rate": None, "service_recovery_days": None, "service_recovered": None,
               "inventory_recovery_days": None, "inventory_recovered": None, "peak_ip_over_s": None,
               "excess_cover_days": None}
        ev = [e for e in self.events if e["type"] in ("facility", "quality", "route")]
        w0 = self.warm
        if self.aff_demand[w0:].sum() > 0:
            out["aff_fill_rate"] = float(self.aff_issued[w0:].sum() / self.aff_demand[w0:].sum())
        if not ev or not self.affected:
            return out
        onset = min(e["onset"] for e in ev)
        end = max(e["end"] for e in ev)
        dem = self.aff_demand
        iss = self.aff_issued
        roll = np.array([iss[max(0, t - 6):t + 1].sum() / max(1, dem[max(0, t - 6):t + 1].sum()) for t in range(self.T)])
        base = iss[max(0, onset - 28):onset].sum() / max(1, dem[max(0, onset - 28):onset].sum())
        thr = 0.98 * base
        dip = next((t for t in range(onset, self.T) if roll[t] < thr), None)
        if dip is None:      # service never fell below threshold: recovered immediately
            rt, ok = 0, True
        else:
            r0, ok = recovery_time(list(roll), dip, thr, 7)
            rt = dip - onset + r0
        out["service_recovery_days"] = int(rt)
        out["service_recovered"] = bool(ok)
        out["service_dipped"] = dip is not None
        ratio = self.aff_ip / np.maximum(self.aff_s, 1e-6)
        band = [1.0 if 0.9 <= r <= 1.1 else 0.0 for r in ratio]
        rt2, ok2 = recovery_time(band, end, 1.0, 7)
        out["inventory_recovery_days"] = int(rt2)
        out["inventory_recovered"] = bool(ok2)
        post = slice(end, min(self.T, end + 180))
        if ratio[post].size:
            out["peak_ip_over_s"] = float(ratio[post].max())
            mu = np.maximum(self.aff_mu[post], 1e-6)
            out["excess_cover_days"] = float(np.maximum(0, self.aff_ip[post] - self.aff_s[post]).sum() / mu.mean() / max(1, len(self.affected)))
        return out


def run_one(catalog, cfg, scenario, policy, rep, **kw):
    sim = Simulation(catalog, cfg, scenario, policy, rep, **kw)
    summary, trace = sim.run()
    if kw.get("trace_sku") is not None:
        trace["decisions"] = [d for d in sim.decisions if d.get("sku") == kw["trace_sku"]][-200:]
        trace["exceptions"] = [x for x in sim.exceptions if x.get("sku") == kw["trace_sku"]][-50:]
    return summary, trace, sim
