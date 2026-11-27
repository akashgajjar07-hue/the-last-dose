"""Optional public-data acquisition (openFDA snapshot only).

Never fabricates a download. On failure the status is UNAVAILABLE. openFDA content is CC0;
we still store raw files under data/raw/ (git-ignored) and publish only derived snapshot
descriptives. Snapshot-only: no duration, incidence, recurrence or UAE probability is
estimated from it (consolidated spec 4.1). Health Canada and TGA importers are intentionally
NOT implemented (schema/licence unresolved; TGA reproduction restricted).
"""
from __future__ import annotations
import hashlib
import json
import time
import urllib.request
from collections import Counter
from pathlib import Path

from .config import ROOT

URL = "https://api.fda.gov/drug/shortages.json"


def fetch_openfda(limit: int = 1000, max_records: int = 5000) -> dict:
    raw_dir = ROOT / "data" / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)
    records, skip, total = [], 0, None
    try:
        while True:
            url = f"{URL}?limit={limit}&skip={skip}"
            with urllib.request.urlopen(url, timeout=30) as r:
                body = r.read()
            js = json.loads(body)
            total = js["meta"]["results"]["total"]
            records += js["results"]
            skip += limit
            if skip >= min(total, max_records):
                break
    except Exception as exc:  # network blocked, rate-limited, schema change
        status = {"status": "UNAVAILABLE", "error": str(exc)[:300], "source": URL,
                  "attempted_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
        (ROOT / "research").mkdir(exist_ok=True)
        with open(ROOT / "research" / "openfda_snapshot_status.json", "w") as fh:
            json.dump(status, fh, indent=2)
        return status
    blob = json.dumps(records, sort_keys=True).encode()
    path = raw_dir / "openfda_drug_shortages.json"
    path.write_bytes(blob)
    desc = describe(records)
    status = {"status": "REAL", "source": URL, "extracted_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "sha256": hashlib.sha256(blob).hexdigest(), "records": len(records), "meta_total": total,
              "descriptives": desc, "licence": "CC0 1.0 (openFDA terms); attribution requested"}
    with open(ROOT / "research" / "openfda_snapshot_status.json", "w") as fh:
        json.dump(status, fh, indent=2)
    return status


def describe(records: list[dict]) -> dict:
    st = Counter(r.get("status") for r in records)
    reasons = Counter((r.get("shortage_reason") or "MISSING") for r in records)
    # package-level -> medicine-level -> company-level aggregation
    meds = {(r.get("generic_name"), r.get("dosage_form")) for r in records}
    comps = {r.get("company_name") for r in records}
    by_med = Counter((r.get("generic_name"), r.get("dosage_form")) for r in records)
    dup_rows = sum(c - 1 for c in by_med.values() if c > 1)
    missing = {k: sum(1 for r in records if not r.get(k)) for k in
               ("status", "shortage_reason", "initial_posting_date", "therapeutic_category", "company_name")}
    return {"package_rows": len(records), "medicine_level_groups": len(meds), "companies": len(comps),
            "rows_beyond_first_per_medicine": dup_rows, "status_counts": dict(st),
            "reason_counts": dict(reasons.most_common(10)), "missing_by_field": missing,
            "caveats": ["Current-status snapshot: resolved records largely absent",
                        "initial_posting_date is the website posting date, not onset",
                        "No resolution date field", "One company in a snapshot does not prove a sole-source market"]}
