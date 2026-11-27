# Interview preparation (30+ questions)
1. What is the project in one sentence? An educational, batch-level simulation testing shortage-resilience policies on a fictional three-echelon hospital network.
2. Why simulate rather than analyse real data? No access to real UAE operational data, and published shortage datasets can't calibrate frequency or duration.
3. What is FEFO and why does it matter? First-expiry-first-out issuing. It minimises write-off, and expiry exposure depends on it.
4. Explain the order-up-to policy. Every week, order enough to bring the inventory position up to S = μ(L+R) + zσ + extra cover, capped by usable shelf life.
5. What does z = 1.881 mean? A 97% cycle-service target. It is not a fill-rate guarantee (ED-01).
6. What bug did you find in the spec? The 90-day subtraction in the shelf-life cap zeroed targets for 365-day SKUs (ED-04).
7. How did you detect it? Baseline fill was 0.897. A diagnostic showed the warehouse at zero stock all year.
8. What is the inventory position? On hand + expected quarantine release + in transit + open orders, minus written-down orders.
9. Why separate write-down from cancellation? A written-down order can still ship. That is exactly how recovery oversupply happens.
10. What is recovery oversupply? After an outage, past-due orders, spot orders and inflated hospital orders all land at once, so stock overshoots and later expires.
11. What is the Resilience Paradox? A larger agent floor protects availability but ages stock, which hurts short-shelf-life items.
12. What is the screening margin? A quick test of whether shelf life survives the pipeline's cover: M = ⌊f·SL⌋ − τ − ΣC/d − 90.
13. What are common random numbers? Identical random streams across policies, so differences come from the policy rather than luck.
14. Why keyed streams? Adding a SKU or scenario doesn't shift any other stream (ED-07).
15. How do you report uncertainty? Paired bootstrap 95% confidence intervals across replications.
16. How many replications? It depends on the profile. The research profile uses adaptive stopping with relative and absolute tolerances and a cap.
17. What is HHI? The sum of squared supply shares. N_eff = 1/HHI.
18. Why the minimum across levels? Two agents can share one factory. Independence is limited by the narrowest level.
19. What does P3 show? Dual agents can look diversified while common-mode risk remains.
20. How are scarce units allocated? Water-filling to equalise days of cover, with integer-conserving largest-remainder rounding.
21. Why not allocate by clinical criticality? That is a clinical governance decision outside the model's authority.
22. How do transfers work? Lateral moves that protect donor reserves and recipient usability, with simulated approval for near-expiry or high-value moves.
23. How do you prevent information leakage? Notice lags are applied before decisions, and a test checks the planner never sees a future event.
24. How do you know units are conserved? A system-wide invariant runs every day in check mode, and an injected defect is detected.
25. What is the Countdown? A conditional Monte Carlo depletion forecast. It shows probabilities, never a precise date.
26. What is the Decision Window? Intervention lead times compared with the projected depletion range: feasible, conditional or too late.
27. What is DDE? Demand-day equivalents: uncovered demand divided by daily demand, which normalises across SKUs.
28. Why a Pareto frontier? There is no single objective. Expiry, uncovered demand and inventory trade off against each other.
29. What if the baseline is non-dominated? That is reported as a finding: "more resilience" policies aren't free.
30. What would you need for real deployment? Real data, clinical governance, validation by pharmacists and planners, and regulatory review.
31. What are the main limitations? Fictional data, one event per run, in-transit holds, unresolved regulatory interpretations.
32. Why DuckDB? Fast SQL summaries over Parquet replication results without a server.
33. How do you keep the website honest? Provenance tags, a persistent disclosure, and "not run" states instead of invented values.
