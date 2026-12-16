# Research corrections and checks, v1.0.2

Every change in this version is listed here with what was wrong, what was run, and what changed on the site. The main experiment (150 medicines, 6 paired runs, 180 warm-up + 730 evaluated days) was **not rerun and is unchanged**. No assumption was tuned. Original result files are untouched; corrected results are stored separately under `results/diagnostics/`.

Scripts: `scripts/diagnostics_v102.py {repro|outages|paradox23|marketshare}`, `scripts/verify_claims.py`, `scripts/build_diagnostics_data.py`. Each JSON output records `generated_at` and the script that wrote it.

## 1. Reproducibility check (no change)
Reran baseline plan, run 1, in normal operations and in factory shutdown with the saved seeds. Fill rate, unmet demand, stock value and expiry match the saved results exactly (`repro.json`, max absolute difference 0).

## 2. Second distributor: the 947 to 74 claim (reproduced, then replicated)
- **Before:** one run showed the second-distributor plan cutting unmet demand by 947 demand-day equivalents with the assumed distributor outages and by 74 without them.
- **Run:** normal operations, 150 medicines, 6 paired runs, plans P1, P2, P3, once with outages and once with outages switched off (`outages.json`).
- **Result:** the one-run figures reproduce exactly as run 1 of 6 (947.33 and 73.84). Over six runs, sharing plus a second distributor cut unmet demand by **1,077** (95% interval 845 to 1,409) with outages, and by **67** (56 to 78) without. About **94%** of the gain comes from covering the assumed outages.
- **Site:** Finding 05 now reports the replicated figures and an outage-test chart. Conclusion recommendation 4 uses the same numbers.

## 3. Lower expiry under the second-distributor plan (mechanism not identified)
- **Observation:** in normal operations the second-distributor plan wrote off AED 36,255 less over two years than the sharing plan (C19).
- **Checked and ruled out:** remaining shelf life at issue (354.7 vs 354.8 days), share of near-expiry deliveries (6.62% vs 6.60%), expiry transfers (0.167 per run in both). Distributor order fill rate differs slightly (0.522 vs 0.532).
- **Site:** Finding 07 labels it "Mechanism not identified". No explanation is claimed.

## 4. Resilience paradox, two-thirds arrival level (defect corrected)
- **Defect:** batches given a fixed arrival fraction got `floor(f × shelf life)` days. At f = 2/3 that put most batches a fraction of a day under the two-thirds import rule, so every import was rejected and fill fell to zero. 288 cells were invalid, not real failures.
- **Fix:** `ceil` instead of `floor`, behind the configuration flag `ceil_fixed_fraction` (default off), so every other result is byte-for-byte unchanged. Test added that the default stays off.
- **Run:** only the affected cells, 2 runs each (`paradox23.json`). Fill now 0.156 to 1.0 with no rejections.
- **Result:** in the corrected cells, a six-month distributor floor lowered availability in 20 of 96 comparisons, worst −83 percentage points for a one-year shelf-life medicine (stock ages upstream and arrives with about 23 days left). Two cells show identical gains of 5.647 because shelf life is not binding there; that is expected, not a defect.
- **Site:** paradox panel merges the corrected cells with a "Corrected rerun (v1.0.2)" note; Finding 07 lists it as corrected and as a question for further work, not a finding about real medicines.

## 5. Market-share sensitivity (inactive setting corrected)
- **Defect:** the market-share setting was read but never reached the model, so its sensitivity rows were identical to the default.
- **Run:** catalogue rebuilt at each level, factory shutdown, 30 medicines, 3 runs (`marketshare.json`).
- **Result:** effect of extra stock plus sharing on unmet demand −813 at 10% share and −831 at 60%, against −838 at the default 30%. Expiry effect larger: +AED 55,146 at 10% and +AED 4,771 at 60%.
- **Site:** sensitivity text and Finding 07 updated.

## 6. Compound disruption lower than normal operations (counterintuitive, kept)
Under the baseline plan, compound disruption had 519 fewer unmet demand-day equivalents than normal operations (95% interval 300 to 767). In those runs the planner placed about 104 emergency orders per run (14 in a single factory shutdown) and average stock rose to AED 9.0M from AED 8.2M. That extra stock is a plausible reason, not a proven one. Reported as found.

## 7. Recovery oversupply (null result, kept)
Across 8 rule variants, peak stock position was 1.02 to 1.04 times target, with 0.4 to 1.6 days of excess cover per medicine. No material oversupply. The situation keeps its research name, with the null result stated.

## 8. Numbers corrected in text
- Fill-rate change in normal operations is **0.94 percentage points** (0.939947), computed from data on the page. A figure of 0.82 that appeared in an internal check script was wrong and was corrected; the page itself was not affected.
- "Transfers never triggered" changed to "almost never": about one expiry transfer per six runs.

## Numerical evidence register
See `docs/verification_register.md` (24 claims, each with unrounded value, value shown, source file, situation, plan, runs and period). Regenerate with `python3 scripts/verify_claims.py`; it exits with an error if any shown value drifts from its source.
