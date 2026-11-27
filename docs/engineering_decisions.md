# Engineering decisions

| ID | Decision | Why |
|---|---|---|
| ED-01 | z = 1.881 is a **cycle-service** target, not a fill-rate guarantee. Demand and lead time are assumed independent. | Avoids overstating what safety stock delivers. |
| ED-02 | The 1,180-unit recovery example is **projected exposure**, not a realised write-off. | Realised expiry is recorded only at hard expiry in the ledger. |
| ED-03 | Order-up-to targets and caps are floored at 0. | A negative target is meaningless. Regression test included. |
| ED-04 | Shelf-life cap = hard expiry − quarantine − (hospital review + transit + 7 days). | The spec's "−90 days" set warehouse targets to 0 for 365-day SKUs, so baseline fill was 0.897; after the fix it is 0.987. Near-expiry (90 days) remains a flag only. |
| ED-05 | Recovery time uses dip detection plus right-censoring. Unrecovered runs are kept. | Dropping them would bias recovery times downward. |
| ED-06 | Adaptive stopping uses both relative and absolute tolerance, with a replication cap. | A relative-only rule never stops when the effect is near 0. |
| ED-07 | Common random numbers come from keyed streams `default_rng([seed, stream, rep, scenario, sku])`. | Policies see identical demand and events, which makes paired comparisons valid. |
| ED-08 | The 12-step daily event order is fixed, with information lags (notice → planner) applied before decisions. | Prevents information leakage. A test confirms it. |
| ED-09 | Budget-matched comparison: P1's extra-stock value is capped at P4's mean premium spend. | Compares like with like on spend. |

Other modelling choices:
- Quarantined stock counts in the inventory position (IP) via an expected-release factor: 1.0 for receipt quarantine, (1 − p_destroy) for quality holds.
- Stock that expires in transit is charged to the receiver on arrival.
- Quality holds do not catch stock already in transit. This is a limitation.
- The stockout-prevention transfer triggers when the warehouse cannot cover the hospital's need.
- Write-down is decoupled from cancellation: a written-down PO leaves IP but can still ship.
- The E1 floor is 180 × the network's own μ (an assumption).
- Spot orders draw on the agent's broader stock at the spot premium.
- Replay traces are run on single-SKU subsets so the site can load them quickly.
