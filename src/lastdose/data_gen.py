"""Synthetic fictional network: sites, medicine presentations, supplier dependency graph.

Provenance: everything here is SIMULATED, parameterised by ASSUMED values. Medicine names
are fictional presentation codes; reference-list flags are SYNTHETIC (ASSUMED), never
claimed as real WHO/EMA or DoH membership.
"""
from __future__ import annotations
import math
import numpy as np
from .suppliers import concentration, independence_class

HOSPITAL_TYPES = ["tertiary", "tertiary", "general", "general", "general", "paediatric"]
HOSPITAL_SCALE = {"tertiary": 1.6, "general": 1.0, "paediatric": 0.6}
CLASSES = [("anti_infective", "J01"), ("oncology", "L01"), ("cardiovascular", "C01"),
           ("anaesthesia", "N01"), ("analgesia", "N02"), ("endocrine", "H02"),
           ("fluids_electrolytes", "B05"), ("gastro", "A02")]
FORMS = ["injection vial", "tablet", "infusion bag", "capsule", "oral solution", "ampoule"]
ROUTES = ["Hormuz-sea", "Gulf-air", "Red-Sea-sea", "Local-road"]
ROUTE_W = [0.40, 0.30, 0.20, 0.10]
API_REGIONS = ["IN", "CN", "EU", "US", "AE"]


def _rng(seed: int, *key) -> np.random.Generator:
    return np.random.default_rng([seed, *key])


def build_catalog(n_skus: int, n_hosp: int, assumptions: dict, seed: int = 2026) -> dict:
    a = assumptions
    rng = _rng(seed, 1)
    hosp_types = (HOSPITAL_TYPES if n_hosp == 6 else ["tertiary", "general", "paediatric"])[:n_hosp]
    if n_hosp not in (3, 6):
        hosp_types = [HOSPITAL_TYPES[i % 6] for i in range(n_hosp)]
    sites = [{"site_id": 0, "name": "Central Warehouse", "echelon": "E1", "type": "central"}]
    for h, ty in enumerate(hosp_types):
        sites.append({"site_id": h + 1, "name": f"Hospital H{h+1}", "echelon": "E2", "type": ty})

    n_fac = max(3, n_skus // 6)
    n_mah = max(2, n_skus // 8)
    n_agents = max(4, n_skus // 12)
    facilities = []
    for f in range(n_fac):
        facilities.append({"facility": f, "manufacturer": f % max(2, n_fac // 2),
                           "api": int(rng.integers(0, max(3, n_fac // 2))),
                           "route": ROUTES[int(rng.choice(len(ROUTES), p=ROUTE_W))]})
    api_region = {i: API_REGIONS[int(rng.integers(0, len(API_REGIONS)))] for i in range(max(3, n_fac // 2) + n_fac)}

    sl_choices = a["shelf_life"]["choices_days"]
    sl_w = a["shelf_life"]["weights"]
    alpha = a["network"]["share_of_abu_dhabi_market"]
    skus = []
    atc_groups = {}
    for i in range(n_skus):
        cls, atc = CLASSES[int(rng.integers(0, len(CLASSES)))]
        grp = int(rng.integers(1, 6))
        atc5 = f"SYN-{atc}-{grp:02d}"
        atc_groups.setdefault(atc5, []).append(i)
        form = FORMS[int(rng.integers(0, len(FORMS)))]
        cold = bool(rng.random() < 0.20)
        controlled = bool(rng.random() < 0.08)
        sl = int(rng.choice(sl_choices, p=sl_w))
        cost = float(round(math.exp(rng.normal(math.log(25), 1.1)), 2))
        cost = min(max(cost, 1.5), 900.0)
        pack = int(rng.choice([1, 5, 10, 20]))
        base = float(math.exp(rng.normal(math.log(6), 0.9)))
        mu = []
        for h, ty in enumerate(hosp_types):
            p_in = 0.55 if ty == "paediatric" else 0.85
            inc = rng.random() < p_in or h == 0
            mu.append(round(base * HOSPITAL_SCALE[ty] * float(rng.uniform(0.7, 1.3)), 3) if inc else 0.0)
        # supply structure: primary facility; 25% have a second in-house facility (60/40)
        fac1 = int(rng.integers(0, n_fac))
        paths_fac = [(fac1, 1.0)]
        if rng.random() < 0.25:
            fac2 = int((fac1 + 1 + rng.integers(0, n_fac - 1)) % n_fac)
            paths_fac = [(fac1, 0.6), (fac2, 0.4)]
        mah = int(rng.integers(0, n_mah))
        agent_a = int(rng.integers(0, n_agents))
        agent_b = int((agent_a + 1 + rng.integers(0, n_agents - 1)) % n_agents)
        indep_available = bool(rng.random() < a["policy"]["independent_available_share"])
        indep_fac = n_fac + i  # dedicated independent facility node (different manufacturer, API, route)
        indep = {"facility": indep_fac, "manufacturer": 1000 + i, "api": 2000 + i,
                 "route": "Local-road" if rng.random() < 0.5 else "Gulf-air",
                 "mah": 5000 + i, "agent": 9000 + i} if indep_available else None
        skus.append({
            "sku": i, "code": f"LD-{i+1:03d}",
            "name": f"{cls.replace('_', ' ').title()} · {form} · LD-{i+1:03d}",
            "therapeutic_class": cls, "atc5": atc5, "dosage_form": form,
            "storage_class": "2-8C" if cold else "CRT", "controlled": controlled,
            "shelf_life_days": sl, "unit_cost_aed": cost, "pack_size": pack, "moq": pack,
            "mu": mu, "mu_network": round(sum(mu), 4), "dispersion_k": a["demand"]["dispersion_k"],
            "mu_market": round(sum(mu) / alpha, 4),
            "mah": mah, "agent_primary": agent_a, "agent_secondary": agent_b,
            "facilities": [{"facility": f, "share": s, **{k: facilities[f][k] for k in ("manufacturer", "api", "route")}}
                           for f, s in paths_fac],
            "independent": indep,
            "ref_list_flag_synthetic": bool(rng.random() < 0.35),
        })
    # planning priority (spec 5.3) using baseline supply structure
    for s in skus:
        alts = len(atc_groups[s["atc5"]]) - 1
        alt_pts = 0 if alts >= 3 else (1 if alts >= 1 else 2)
        conc = concentration(supply_paths(s, "single"))
        ind = conc["independence_score"]
        ind_pts = 2 if ind < 1.5 else (1 if ind < 2.5 else 0)
        score = (2 if s["ref_list_flag_synthetic"] else 0) + alt_pts + ind_pts + (1 if s["storage_class"] != "CRT" else 0)
        s["pp_score"] = score
        s["planning_priority"] = 1 if score >= 5 else (2 if score >= 3 else 3)
        s["catalog_alternatives"] = alts
        s["independence_baseline"] = ind
        s["independence_class"] = independence_class(ind)
    # ABC on annual value
    vals = sorted(((s["mu_network"] * 365 * s["unit_cost_aed"], s["sku"]) for s in skus), reverse=True)
    tot = sum(v for v, _ in vals) or 1
    cum = 0
    for v, i in vals:
        cum += v
        skus[i]["abc"] = "A" if cum / tot <= 0.8 else ("B" if cum / tot <= 0.95 else "C")
    # largest facility by number of dependent SKUs (scenario target)
    counts = {}
    for s in skus:
        for f in s["facilities"]:
            counts[f["facility"]] = counts.get(f["facility"], 0) + 1
    largest = max(counts, key=lambda k: (counts[k], -k))
    return {"sites": sites, "skus": skus, "facilities": facilities, "n_agents": n_agents,
            "n_mah": n_mah, "largest_facility": largest, "api_region": api_region,
            "provenance": "SIMULATED (fictional network; parameters ASSUMED)"}


def supply_paths(s: dict, sourcing: str) -> list[dict]:
    """Supply paths (with volume shares) under a sourcing mode."""
    paths = []
    agents = [(s["agent_primary"], 1.0)]
    if sourcing in ("dual_agent",):
        agents = [(s["agent_primary"], 0.5), (s["agent_secondary"], 0.5)]
    main_share = 1.0
    if sourcing == "independent" and s["independent"] is not None:
        main_share = 1.0 - 0.30
    for ag, ash in agents:
        for f in s["facilities"]:
            paths.append({"share": main_share * ash * f["share"], "agent": f"A{ag}", "mah": f"M{s['mah']}",
                          "manufacturer": f"MF{f['manufacturer']}", "facility": f"F{f['facility']}",
                          "api": f"API{f['api']}", "route": f["route"]})
    if sourcing == "independent" and s["independent"] is not None:
        d = s["independent"]
        paths.append({"share": 0.30, "agent": f"A{d['agent']}", "mah": f"M{d['mah']}",
                      "manufacturer": f"MF{d['manufacturer']}", "facility": f"F{d['facility']}",
                      "api": f"API{d['api']}", "route": d["route"]})
    return paths
