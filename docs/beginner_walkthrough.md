# Beginner walkthrough

**The question.** When a medicine's supply is disrupted, which planning policies keep hospitals supplied without burning money on expired stock?

**The network.** Three echelons carry stock:
1. Agents hold at least 6 months of stock (E0).
2. A central warehouse orders from them (E1).
3. Hospitals order from the warehouse (E2).

Each batch has an expiry date. Stock is issued first-expiry-first-out (FEFO).

**One simulated day.** Events happen in this order:
1. Disruptions start or end.
2. Shipments arrive and enter quarantine.
3. Holds are released.
4. Expired batches are written off.
5. Demand happens.
6. Hospitals order.
7. The warehouse allocates scarce stock.
8. Transfers happen (P2+).
9. The warehouse reorders, once a week, up to a target S.
10. Agents ship, ration or build backlog.

**The policies:**
- P0: competent baseline.
- P1: adds a strategic buffer.
- P2: P1 plus redistribution and fair allocation.
- P3: P2 plus a second agent.
- P4: P2 plus an independent source.

**Why the "paradox"?** A bigger agent floor protects you in an outage. But on a short-shelf-life medicine, the stock sitting at the agent ages, so it arrives near expiry and then expires downstream. The paradox grid measures this trade-off.

**How to compare fairly.** Every policy faces the exact same random demand and disruptions (common random numbers). Comparisons are reported as paired differences with bootstrap confidence intervals.

**Files to read, in order:**
1. `configs/assumptions.yaml`
2. `src/lastdose/inventory.py`
3. `src/lastdose/simulation.py` (`step()`)
4. `src/lastdose/experiments.py`
5. `frontend/src/main.js`
