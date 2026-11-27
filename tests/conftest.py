import copy
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from lastdose.config import load_all  # noqa: E402
from lastdose.data_gen import build_catalog  # noqa: E402


@pytest.fixture(scope="session")
def cfg_small():
    c = load_all("quick")
    c = copy.deepcopy(c)
    c["profile"].update({"n_hospitals": 3, "n_skus": 10, "warmup_days": 60, "eval_days": 200})
    return c


@pytest.fixture(scope="session")
def cat_small(cfg_small):
    return build_catalog(10, 3, cfg_small["assumptions"], seed=99)
