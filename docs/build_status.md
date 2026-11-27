# Build status (as delivered)
| Item | Status |
|---|---|
| Python engine and 69 tests | Passing in the build environment |
| Quick profile end-to-end (simulation → DuckDB → tests → export → frontend build) | Executed, about 78 s |
| Frontend `npm run build` and data-contract test | Passing on quick-profile assets |
| Portfolio profile | **Not executed here.** Run locally. |
| Research profile | **Not executed here.** |
| Browser QA (visual, accessibility, mobile) | **Not done.** Owner to check with `--serve`. |
| GitHub Pages deployment | **Not done.** Owner runs `deploy.sh` after `gh auth login`. |

The quick-profile numbers are a smoke test, not findings. Publish portfolio-profile results.
