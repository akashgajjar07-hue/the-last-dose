# Requirements traceability
| Requirement | Where |
|---|---|
| Batch ledger, FEFO, hard-expiry issuing | `inventory.py`, tests `test_manual_cases.py` |
| Three echelons, agent floor, import rule | `simulation.py::_upstream` |
| Order-up-to with shelf-life cap | `procurement.py`, ED-04 |
| Allocation modes (FCFS, proportional, water-filling, constrained priority) | `allocation.py` |
| Transfers with reserves, approval, controlled-drug exclusion | `simulation.py::_transfers` |
| Dependency graph, HHI, N_eff, independence score | `suppliers.py`, Dependency Atlas |
| S0–S7 scenarios with notice timing | `configs/scenarios.yaml`, `scenarios.py` |
| P0–P4, factorial, budget-matched | `configs/policies.yaml`, `experiments.py` |
| Resilience Paradox and screening margin | `experiments.py::paradox`, `analytics.py` |
| Recovery oversupply (write-down / cancel / defer) | `experiments.py::recovery_variants` |
| CRN, paired bootstrap, adaptive stopping | `simulation.py`, `analytics.py` |
| Conservation invariant | `Simulation(check=True)`, integration tests |
| Persistent disclosure | `__init__.DISCLOSURE`, site header/footer, CSV export |
| Countdown, Atlas, Expiry Clock, Decision Window, Frontier | `frontend/src/main.js` |
| Own-account deployment, no tokens | `deploy.sh`, `.github/workflows/deploy-pages.yml` |
