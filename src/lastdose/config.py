"""Configuration loading and deterministic config hashing."""
from __future__ import annotations
import copy
import hashlib
import json
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONFIGS = ROOT / "configs"


def load_yaml(name: str) -> dict:
    with open(CONFIGS / name, encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def load_all(profile: str = "quick") -> dict:
    profiles = load_yaml("profiles.yaml")
    if profile not in profiles:
        raise SystemExit(f"Unknown profile '{profile}'. Choose from {list(profiles)}")
    cfg = {
        "profile_name": profile,
        "profile": profiles[profile],
        "assumptions": load_yaml("assumptions.yaml"),
        "scenarios": load_yaml("scenarios.yaml"),
        "policies": load_yaml("policies.yaml"),
        "regulatory": load_yaml("regulatory_rules.yaml"),
    }
    validate(cfg)
    return cfg


def validate(cfg: dict) -> None:
    a = cfg["assumptions"]
    p = cfg["profile"]
    errs = []
    if not (0 < a["network"]["share_of_abu_dhabi_market"] <= 1):
        errs.append("share_of_abu_dhabi_market must be in (0,1]")
    if a["shelf_life"]["import_min_fraction"] < 0.66:
        errs.append("import_min_fraction below the two-thirds rule")
    if abs(sum(a["shelf_life"]["weights"]) - 1) > 1e-6:
        errs.append("shelf_life weights must sum to 1")
    for s in p["scenarios"]:
        if s not in cfg["scenarios"]:
            errs.append(f"unknown scenario {s}")
    for q in p["policies"]:
        if q not in cfg["policies"]:
            errs.append(f"unknown policy {q}")
    if p["n_hospitals"] < 2 or p["n_skus"] < 2:
        errs.append("need at least 2 hospitals and 2 SKUs")
    if errs:
        raise SystemExit("Configuration invalid:\n  - " + "\n  - ".join(errs))


def config_hash(*parts) -> str:
    blob = json.dumps(parts, sort_keys=True, default=str).encode()
    return hashlib.sha256(blob).hexdigest()[:16]


def override(cfg: dict, path: str, value) -> dict:
    """Return a deep copy with assumptions[path] set (dot path), for sensitivity runs."""
    c = copy.deepcopy(cfg)
    node = c["assumptions"]
    keys = path.split(".")
    for k in keys[:-1]:
        node = node[k]
    node[keys[-1]] = value
    return c
