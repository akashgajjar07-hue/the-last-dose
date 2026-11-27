"""Export compact, versioned JSON assets for the static frontend (frontend/public/data)."""
from __future__ import annotations
import json
import time
from pathlib import Path

from .config import ROOT
from .data_gen import supply_paths
from .suppliers import concentration
from . import evidence, DISCLOSURE, __version__

OUT = ROOT / "frontend" / "public" / "data"


def _w(name, obj):
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / name, "w") as fh:
        json.dump(obj, fh, separators=(",", ":"), default=lambda o: None if o != o else o)


def _clean(x):
    if isinstance(x, float) and x != x:
        return None
    if isinstance(x, dict):
        return {k: _clean(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_clean(v) for v in x]
    return x


def export_all(cfg, catalog, results, trace_sku, run_info):
    prof = cfg["profile"]
    meta = {"version": __version__, "profile": cfg["profile_name"], "profile_label": prof["label"],
            "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "disclosure": DISCLOSURE,
            "n_hospitals": prof["n_hospitals"], "n_skus": prof["n_skus"], "warmup_days": prof["warmup_days"],
            "eval_days": prof["eval_days"], "replications": prof.get("replications"),
            "scenarios": prof["scenarios"], "policies": prof["policies"], "trace_sku": trace_sku,
            "run_info": run_info, "provenance_labels": ["REAL", "DERIVED", "ASSUMED", "SIMULATED", "UNAVAILABLE"],
            "professional_validation": "Not obtained. AI-assisted research and development; not reviewed by a pharmacist, regulator or supply-chain practitioner."}
    _w("meta.json", meta)
    skus = [{k: s[k] for k in ("sku", "code", "name", "therapeutic_class", "atc5", "dosage_form", "storage_class",
                               "controlled", "shelf_life_days", "unit_cost_aed", "pack_size", "mu", "mu_network",
                               "planning_priority", "pp_score", "abc", "catalog_alternatives",
                               "independence_baseline", "ref_list_flag_synthetic")} | {"independent_available": s["independent"] is not None}
            for s in catalog["skus"]]
    _w("catalog.json", {"sites": catalog["sites"], "skus": skus, "largest_facility": catalog["largest_facility"],
                        "provenance": catalog["provenance"]})
    dep = {"skus": {}}
    for s in catalog["skus"]:
        d = {}
        for mode in ("single", "dual_agent", "independent"):
            paths = supply_paths(s, mode)
            d[mode] = {"paths": paths, "concentration": concentration(paths)}
        dep["skus"][s["sku"]] = d
    _w("dependency.json", dep)
    _w("evidence.json", {"us_shortages": evidence.US_SHORTAGES, "cases": evidence.CASES,
                         "regulatory": evidence.REGULATORY, "industry": evidence.INDUSTRY,
                         "sources": [{"title": t, "url": u} for t, u in evidence.SOURCES]})
    _w("config.json", {"assumptions": cfg["assumptions"], "scenarios": cfg["scenarios"],
                       "policies": {k: v for k, v in cfg["policies"].items() if isinstance(v, dict)},
                       "regulatory": cfg["regulatory"]})
    for name in ("main", "paired", "factorial", "pareto", "recovery", "paradox", "sensitivity", "budget", "site_fill"):
        if name in results:
            _w(f"{name}.json", _clean(results[name]))
    tdir = OUT / "traces"
    tdir.mkdir(parents=True, exist_ok=True)
    index = []
    for key, tr in results.get("traces", {}).items():
        s, p = key.split("|")
        fn = f"{s}_{p}.json"
        with open(tdir / fn, "w") as fh:
            json.dump(_clean(tr), fh, separators=(",", ":"))
        index.append({"scenario": s, "policy": p, "file": f"traces/{fn}"})
    _w("traces_index.json", index)
    if "validation" in results:
        _w("validation.json", results["validation"])
    snap = ROOT / "research" / "openfda_snapshot_status.json"
    if snap.exists():
        _w("openfda_snapshot.json", json.loads(snap.read_text()))
    else:
        _w("openfda_snapshot.json", {"status": "UNAVAILABLE", "reason": "Not attempted (run with --acquire)."})
