#!/usr/bin/env python3
"""The Last Dose - master execution interface.

  python run_project.py --profile quick        # smoke test (minutes)
  python run_project.py --profile portfolio    # deployed experience (hours on a laptop)
  python run_project.py --profile research     # specification-level experiment (long)
  python run_project.py --serve                # serve the built site locally
Flags: --acquire (attempt openFDA snapshot), --clean (delete cached results first),
       --skip-tests, --skip-frontend, --skip-experiments
"""
from __future__ import annotations
import argparse
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from lastdose.config import load_all  # noqa: E402
from lastdose.data_gen import build_catalog  # noqa: E402
from lastdose import experiments as X  # noqa: E402
from lastdose.exports import export_all  # noqa: E402
from lastdose.simulation import run_one  # noqa: E402


def log(m):
    print(f"\n==> {m}", flush=True)


def prototype_validation(cfg):
    """Stage C gate: 3 hospitals, ~24 SKUs, 365 eval days, invariant checks on every day."""
    import copy
    c = copy.deepcopy(cfg)
    c["profile"].update({"n_hospitals": 3, "n_skus": 24, "warmup_days": 180, "eval_days": 365})
    cat = build_catalog(24, 3, c["assumptions"])
    for scn in ("S0", "S1", "S6"):
        for pol in ("P0", "P1", "P2"):
            run_one(cat, c, scn, pol, 0, check=True)
    return {"prototype": "passed", "runs": 9, "checks": "daily unit conservation + non-negativity"}


def run_tests():
    out_dir = ROOT / "results" / "validation"
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [sys.executable, "-m", "pytest", "-q", "--junitxml", "results/validation/junit.xml", "tests"]
    t0 = time.time()
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, env=dict(os.environ, PYTHONPATH=str(ROOT / "src")))
    (out_dir / "pytest_output.txt").write_text(p.stdout + "\n" + p.stderr)
    import xml.etree.ElementTree as ET
    res = {"command": "python " + " ".join(cmd[1:]), "exit_code": p.returncode, "seconds": round(time.time() - t0, 1)}
    try:
        r = ET.parse(out_dir / "junit.xml").getroot()
        ts = r if r.tag == "testsuite" else r.find("testsuite")
        res.update({k: int(ts.get(k, 0)) for k in ("tests", "failures", "errors", "skipped")})
        res["passed"] = res["tests"] - res["failures"] - res["errors"] - res["skipped"]
    except Exception as exc:
        res["parse_error"] = str(exc)
    print(p.stdout[-1500:])
    return res


def build_frontend():
    fe = ROOT / "frontend"
    npm = shutil.which("npm")
    if not npm:
        print("npm not found - install Node.js 20+ to build the website.")
        return False
    if not (fe / "node_modules").exists():
        subprocess.run([npm, "ci" if (fe / "package-lock.json").exists() else "install"], cwd=fe, check=True)
    subprocess.run([npm, "run", "build"], cwd=fe, check=True)
    return True


def duckdb_summaries():
    import duckdb
    import pandas as pd
    rows = json.loads((ROOT / "results" / "summaries" / "main_rows.json").read_text())
    df = pd.DataFrame([{k: v for k, v in r.items() if not isinstance(v, (list, dict))} for r in rows])
    (ROOT / "results" / "replications").mkdir(parents=True, exist_ok=True)
    df.to_parquet(ROOT / "results" / "replications" / "main.parquet", index=False)
    con = duckdb.connect()
    os.chdir(ROOT)
    con.execute((ROOT / "sql" / "summaries.sql").read_text())
    for t in ("headline", "paired_vs_p0", "recovery_censoring"):
        con.execute(f"COPY {t} TO 'results/summaries/{t}.csv' (HEADER)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--profile", default="quick", choices=["quick", "portfolio", "research"])
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--acquire", action="store_true")
    ap.add_argument("--clean", action="store_true")
    ap.add_argument("--skip-tests", action="store_true")
    ap.add_argument("--skip-frontend", action="store_true")
    ap.add_argument("--skip-experiments", action="store_true")
    args = ap.parse_args()

    if args.serve:
        dist = ROOT / "frontend" / "dist"
        if not dist.exists():
            sys.exit("frontend/dist not found - run a profile first (it builds the site).")
        os.chdir(dist)
        with socketserver.TCPServer(("", args.port), http.server.SimpleHTTPRequestHandler) as httpd:
            print(f"Serving The Last Dose at http://localhost:{args.port}/  (Ctrl+C to stop)")
            httpd.serve_forever()
        return

    t_start = time.time()
    cfg = load_all(args.profile)
    p = cfg["profile"]
    log(f"Profile: {args.profile} - {p['label']}")
    if args.clean:
        shutil.rmtree(ROOT / "results" / "replications", ignore_errors=True)
        log("Cleaned cached replications")
    for d in ("data/raw", "data/synthetic", "data/processed", "results/summaries", "results/replications",
              "results/sensitivity", "results/validation"):
        (ROOT / d).mkdir(parents=True, exist_ok=True)

    if args.acquire:
        from lastdose.public_data import fetch_openfda
        log("Attempting openFDA snapshot (optional)")
        st = fetch_openfda()
        print("openFDA:", st["status"], st.get("error", st.get("records")))

    log("Generating synthetic fictional network")
    catalog = build_catalog(p["n_skus"], p["n_hospitals"], cfg["assumptions"])
    (ROOT / "data" / "synthetic" / "catalog.json").write_text(json.dumps(catalog, default=str, indent=1))
    try:
        import pandas as pd
        pd.DataFrame([{k: v for k, v in s.items() if not isinstance(v, (list, dict))} for s in catalog["skus"]]) \
            .to_parquet(ROOT / "data" / "synthetic" / "medicine_master.parquet", index=False)
    except Exception as exc:
        print("parquet export skipped:", exc)

    log("Prototype validation gate (invariants checked daily)")
    proto = prototype_validation(cfg)
    print(proto)

    results = {}
    run_info = {"profile": args.profile, "prototype": proto}
    if not args.skip_experiments:
        log("Main policy comparison")
        rows = X.main_comparison(catalog, cfg)
        (ROOT / "results" / "summaries" / "main_rows.json").write_text(json.dumps(rows, default=str))
        results["main"] = X.aggregate(rows)
        results["paired"] = X.paired_effects(rows)
        results["site_fill"] = [{"scenario": r["scenario"], "policy": r["policy"], "rep": r["rep"], "site_fill": r["site_fill"]}
                                for r in rows]
        duckdb_summaries()
        fact_agg = []
        if p.get("factorial", {}).get("enabled"):
            log("Factorial ablation (12 cells)")
            sub = X.subset(catalog, p["factorial"]["n_skus"])
            frows = X.factorial(catalog, cfg, sub)
            fact_agg = X.aggregate(frows)
            results["factorial"] = {"sku_ids": sub, "cells": fact_agg}
        results["pareto"] = X.pareto(results["main"], fact_agg)
        if p.get("recovery", {}).get("enabled") and "S6" in p["scenarios"]:
            log("Recovery oversupply variants")
            sub = X.subset(catalog, min(40, p["n_skus"]))
            rrows = X.recovery_variants(catalog, cfg, sub)
            results["recovery"] = X.aggregate(rrows, keys=("variant",))
        if p.get("paradox", {}).get("enabled"):
            log("Resilience Paradox grid")
            results["paradox"] = X.paradox(cfg)
        if p.get("sensitivity", {}).get("enabled"):
            log("Sensitivity analysis")
            results["sensitivity"] = X.sensitivity(catalog, cfg, X.subset(catalog, p["sensitivity"]["n_skus"]))
        if p.get("budget_matched", {}).get("enabled"):
            log("Budget-matched buffer vs independent sourcing")
            results["budget"] = X.budget_matched(catalog, cfg, X.subset(catalog, p["budget_matched"]["n_skus"]))
        log("Replay traces")
        trace_sku = X.choose_trace_sku(catalog, cfg)
        results["traces"] = X.traces(catalog, cfg, trace_sku)
    else:
        trace_sku = X.choose_trace_sku(catalog, cfg)

    if not args.skip_tests:
        log("Automated tests")
        results["validation"] = run_tests()
        print(results["validation"])
    run_info["runtime_seconds"] = round(time.time() - t_start, 1)
    log("Exporting frontend assets")
    export_all(cfg, catalog, results, trace_sku, run_info)
    if not args.skip_frontend:
        log("Building frontend")
        build_frontend()
    log(f"Done in {time.time() - t_start:.0f}s. View locally:  python run_project.py --serve  ->  http://localhost:{args.port}/")


if __name__ == "__main__":
    main()
