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
5. **Cost reporting.** `operating_cost_aed` excludes holding cost. The buffer's opportunity cost is reported separately as `holding_cost_aed`: `holding_cost_aed` is the total over the 730 evaluated days, not a yearly figure (`avg_inventory × 10% × 730 / 365`). In S1, P1 minus P0 is AED 1,371,372 over the 730 days, about AED 0.69M a year at the assumed 10% rate. (An earlier note here said AED 1.4M a year; that was wrong.) Charts that rank by operating cost understate the buffer's cost.

## Site fixes on this branch

- Recovery labels (above).
- Phone widths:
  - page no longer scrolls sideways;
  - the masthead is not sticky below 640 px, so it stops covering chapter titles;
  - countdown text wraps and stacks instead of being cut off;
  - replay event labels are staggered and kept inside the chart.

## Focused checks (v1.0.1, second pass)

6. **Upstream stock versus the buffer policy.** Every policy, P0 included, assumes the authorised agents (E0) keep a 180-day floor of the national market (`upstream.e0_floor_days`, the six-month rule). The P1 "buffer" is extra cover at the central warehouse on top of that: 60 days for priority-1 medicines, 30 for priority-2, none for priority-3, scaled by independence class (1.0 / 0.5 / 0.0). So P1 adds at most 60 days, and only for critical single-source medicines. It is not a six-month buffer.

7. **Second distributor versus independent upstream source.** P3 (`dual_agent`) splits orders 50/50 between two local authorised agents that sell the same product from the same factories. It protects against an agent or distributor outage, not a factory failure. P4 (`independent`) adds a source with a different manufacturer, API and route, available for 60% of SKUs, taking 30% of volume at an 8% premium after 120 days' qualification. P4 is the only policy that hedges a factory event, and it is best in S2.

8. **Identical sensitivity rows.** Of the eight one-at-a-time rows that equal the baseline exactly: transfer fixed cost and spot premium are cost-only and cannot change shortages; transfer margin days cannot matter because expiry transfers never fire; the E0 floor "high" value (180) is the baseline value. `network.share_of_abu_dhabi_market` is a real defect: market demand is computed when the catalogue is built, and the sensitivity run reuses the built catalogue, so the override never reaches the model. Fixing it needs the catalogue rebuilt per setting and that sensitivity row rerun. The Latin-hypercube ranking (`lhs`) was not run in this profile. The chart now labels these rows instead of drawing them as findings.

9. **Paradox grid zeros.** All 120 cells at arrival freshness 0.6667 with E0 floor 0 or 90 days show fill rate 0.0. This is an artefact: the simulator sets expiry with `floor(fraction × shelf life)`, which lands just under the two-thirds import rule (0.6666667), so every import is rejected. The 0.6667 row of the grid (a third of it) is invalid, including its availability gains. The page now shows those cells as "invalid" rather than zero. A one-line fix plus a rerun of the paradox grid would correct it; that has not been done. In the main experiments the arrival fraction is drawn from 0.6667 to 0.90, so only the rare draw at the very bottom of the range is affected.

10. **Unexecuted cells.** `factorial.json` nulls are recovery metrics in scenarios without a disruption (not applicable) and the factorial is not drawn on the page. Elsewhere the page prints a dash for missing values.

11. **What drives the second distributor's gain.** Diagnostic (150 presentations, replication 0, P1 versus P3): with the assumed background distributor outages (one a year, 5 to 20 days each) P3 cuts uncovered demand by 947 DDE in S0 and 810 in S1. With those outages switched off the cut is 74 and 79. About 92% of P3's advantage comes from that one assumed outage rate, which has no source. Any claim about a second distributor should say so.

12. **Batch records for a future medicine journey.** Each trace covers one presentation, replication 0, for S0 to S3, S6 and S7 under P0 to P4 (S4 and S5 have none). Daily series: warehouse available, quarantine, inventory position and target, per-hospital available stock, demand, issues, arrivals and E0 stock. Every 15 days (49 snapshots): every batch at each location with id, quantity, manufacture and expiry day, days left, hold status, exposure and write-off value, plus open purchase orders. Forecasts every 5 days, disruption events, and a short decision log. Not recorded: a per-batch movement log (receipt, transfer, issue, expiry), so a batch can only be followed between 15-day snapshots by its id. A full journey would need a small trace extension and one regenerated trace.
