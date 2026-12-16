# Research notes, v1.0.1 (branch `research-fixes`)

The v1.0.0 results are unchanged. No data was regenerated. The baseline is commit 861a31a, tagged locally as `v1.0.0-baseline`.

## Verified issues

1. **Recovery table labels (site defect, fixed).** `recovery()` in `frontend/src/main.js` tested `v.includes("D1")`, which is also true for `WD1-…`. Rows WD1-C0-D0 and WD1-C1-D0 were shown as "defer allowed". The data was right; only the labels were wrong. Now parsed by part.
2. **P1 and P2 report identical expiry (model behaviour, not a code bug).** Diagnostic run: S1, replication 0, 150 SKUs.
   - Expiry splits roughly half at the central warehouse (AED 94.7k) and half at hospitals (AED 98.0k). Hospital-to-hospital transfers cannot reach warehouse stock.
   - Of 444 batch-days with expiry exposure at a hospital, 339 were blocked because the donor's available stock was already below its reserve. The other 105 had fewer than 30 days (the margin) left.
   - Result: zero `avoid_expiry` transfers. All of P2's ~110 transfers prevent stock-outs. P2 therefore matches P1 on expiry to the dirham and improves uncovered DDE by about 40 (95% CI 26 to 54 in S1).
   - This is reported as a finding, not changed. Relaxing the reserve rule would be a new research variant and needs the owner's approval.
3. **Provisional results.** The portfolio profile uses 6 paired replications. Paired 95% ranges (t, 5 df) for the headline effects:
   - S1: P1 − P0 uncovered DDE −4,149 (−4,797 to −3,502).
   - S1: P3 − P1 uncovered DDE −1,057 (−1,489 to −625).
   - S1: P4 − P3 uncovered DDE +622 (+339 to +904).
   - These hold in S0, S1, S2, S3 and S7. Expiry differences between buffered policies and all of S5 are not resolved at 6 replications. A full research-profile run is not needed for the headline. It would only tighten the secondary effects.
4. **openFDA snapshot.** It was never attempted. The build environment cannot reach api.fda.gov. Running `--acquire` on a machine with internet access fills it. It is not a model input.
5. **Cost reporting.** `operating_cost_aed` excludes holding cost. The buffer's opportunity cost is reported separately as `holding_cost_aed`: about AED 1.4M a year extra in S1 at the assumed 10% rate. Charts that rank by operating cost understate the buffer's cost.

## Site fixes on this branch

- Recovery labels (above).
- Phone widths:
  - page no longer scrolls sideways;
  - the masthead is not sticky below 640 px, so it stops covering chapter titles;
  - countdown text wraps and stacks instead of being cut off;
  - replay event labels are staggered and kept inside the chart.
