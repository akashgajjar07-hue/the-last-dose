# Build status (as delivered)
| Item | Status |
|---|---|
| Python engine and 69 tests | Passing in the build environment |
| Quick profile end-to-end (simulation → DuckDB → tests → export → frontend build) | Executed, about 78 s |
| Frontend `npm run build` and data-contract test | Passing on quick-profile assets |
| Portfolio profile | Done (v1.0.0, 6 replications, generated 2026-11-27). This is the data the site shows. |
| Research profile | **Not executed here.** |
| Browser QA (visual, accessibility, mobile) | Partly done. Phone-width fixes on branch `research-fixes` (see research_notes_v1.0.1.md); still to be checked in a real browser before merge. |
| GitHub Pages deployment | Done for v1.0.0 (GitHub Actions on push to main). |

The quick-profile numbers are a smoke test, not findings. Publish portfolio-profile results.
