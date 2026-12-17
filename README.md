# The Last Dose

> Educational pharmaceutical supply chain simulation. Fictional network and simulated operational data. Not clinical, procurement or regulatory advice. Not professionally validated.

A batch-level, daily simulation of a fictional Abu Dhabi hospital network with three echelons:
- **E0:** authorised agents, which hold a 6-month floor;
- **E1:** central warehouse;
- **E2:** hospitals.

It tests five policies (P0–P4) against eight disruption scenarios (S0–S7). It also runs a Resilience Paradox grid and a recovery-oversupply experiment. The results are published as an interactive website in six parts: Behind every dose, Medicine journey, Planning laboratory, What we discovered, Evidence room and Conclusion.

## Reproduce
**Check the published results without rerunning anything (a few minutes).** Python 3.11+ and Node.js 20+.
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m pytest -q                       # 75 tests
python scripts/verify_claims.py           # recomputes the 37 published claims from the saved results
cd frontend && npm ci && npm test && npm run build
npx vite preview                          # open http://localhost:4173/
```

**Rerun the simulation.** Any profile run rewrites `frontend/public/data` with its own results, so the site then shows that run, not the published one. `git checkout -- frontend/public/data results` restores the published data.
```bash
python run_project.py --profile quick      # smoke test, 24 medicines (minutes)
python run_project.py --profile portfolio  # the published setup, 150 medicines × 6 runs (~30–40 min on 8 cores, ~1h45 on 2)
python scripts/derive_story_data.py        # story and laboratory figures from the saved runs
python scripts/diagnostics_v102.py outages # the targeted v1.0.2 reruns: repro, outages, paradox23, marketshare
python scripts/build_diagnostics_data.py   # copies the diagnostics into the site
python scripts/verify_claims.py            # fails if a published number no longer matches
python run_project.py --serve              # open http://localhost:8000
```
`bash setup_and_run.sh` does the install plus a quick run in one step. Profiles: `quick`, `portfolio` and `research` (adaptive replications plus a Latin-hypercube design; takes hours). Flags: `--skip-tests`, `--skip-frontend`, `--skip-experiments`, `--clean`, `--acquire` (tries an openFDA snapshot). Publishing: see `docs/release_and_rollback.md`.

## Layout
| Path | What |
|---|---|
| `configs/` | All assumptions (A1–A23), profiles, scenarios, policies, regulatory rules |
| `src/lastdose/` | Simulation engine: inventory (FEFO batches), procurement, allocation, suppliers, scenarios, forecast, experiments, exports |
| `tests/` | 75 unit and integration tests (conservation, CRN, no leakage, manual cases, v1.0.2 checks) |
| `sql/` | DuckDB summary queries |
| `frontend/` | Vite + D3 site (story, planning laboratory, evidence room); `npm test` checks the data contract |
| `docs/` | Engineering decisions, limitations, walkthrough, interview prep |

## Who did what
Akash Gajjar set the question, the Abu Dhabi setting, the plans and the situations, directed the research and design, and reviewed every version. AI assistants (Claude by Anthropic and ChatGPT by OpenAI) did much of the coding, testing, analysis and site building under his direction. No pharmacist, hospital supply chain team or regulator has reviewed it, and no real hospital data was used.

## Version 1.0.4 (maintenance)
No reruns; results unchanged. Fixes after the published review: direct links to a section land at that section; the medicine journey's icons, status label and phone layout; hero text readable at tablet widths; play and replay buttons; wide tables reachable by keyboard and labelled; colour contrast in the plan matrix; the footer's duplicated validation note; the factory-shutdown wording for the second distributor; citation version and these reproduction steps. See `docs/release_v1.0.4.md`.

## Version 1.0.3 (wording, claim registry, decision brief)
No reruns; results unchanged. The footer now shows the release version (v1.0.3) next to the simulation run version (1.0.0, with the labelled v1.0.2 reruns). See `docs/release_v1.0.3.md` for every change, the animation audit and the checklist against the final brief.
- `docs/verification_register.md` is now the claim registry: 37 claims, each with the exact text published on the site, model version, experiment, metric definition and limitation (`python scripts/verify_claims.py`).
- `node scripts/check_published_claims.mjs page.txt` checks that every published claim string appears on the rendered page.

## Version 1.0.2 (site and checks)
The simulation results are unchanged from 1.0.0. Version 1.0.2 adds checks and corrections, all recorded:
- `docs/research_corrections_v1.0.2.md`: what was re-checked and what changed in the wording.
- `docs/verification_register.md`: every headline number traced to its result file (`python scripts/verify_claims.py`).
- `docs/requirements_traceability_v1.0.2.md`, `docs/release_and_rollback.md`, `docs/asset_manifest.md`, `docs/interview_handover_v1.0.2.md`.
- `scripts/diagnostics_v102.py`: the targeted reruns (reproduction, outages, paradox cells, market share).

## Read first
1. `docs/beginner_walkthrough.md`
2. `docs/engineering_decisions.md`
3. `src/lastdose/simulation.py`

## Honesty
- All operational data are simulated; no real organisation supplied data or endorsed the project.
- Units are inventory units, never patient doses, and the project makes no patient-harm estimates.
- There is no Tatmeen integration.
- Results depend on declared assumptions. See `docs/known_limitations.md`.
