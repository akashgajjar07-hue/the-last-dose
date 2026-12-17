# Release v1.0.3: changes, audits and checklist against the Final Master Execution Brief

Built on RC v1.0.2 (commit 5a0a27c, tag `rc-v1.0.2`). **No simulation was rerun.** No assumption was changed. Every number on the site still comes from the saved result files; v1.0.3 changes wording, attribution, presentation and checks.

## 1. Research corrections (brief §6)

### 1.1 Second distributor: which comparison produced 1,077 vs 67 (§6.1)
- **Found:** the 1,077 (with assumed distributor outages) and 67 (outages off) figures in `results/diagnostics/outages.json` are **P3 − P1**: sharing plus the second distributor together. v1.0.2 presented them as the second distributor's benefit. That over-attributed sharing's share to the second distributor.
- **Isolated increment (same file, same six paired runs, no rerun):** P3 − P2 = **−1,031** demand-day equivalents (95% interval −1,369 to −796) with outages, **−31** (−39 to −23) with outages off. The second distributor's own added benefit is **about 97% smaller** without outages (v1.0.2 said 94%, which was the combined figure).
- **Site:** Finding 05, the outage chart, the lab note for the second-distributor plan and the conclusion now use P3 − P2. The combined 1,077 / 67 figures are kept, labelled as "sharing and the second distributor together". Claims C23–C27.

### 1.2 Regulation: requirement, assumption, compliance, result (§6.2)
- **Verified at source (16 Dec 2026):**
  - DoH Abu Dhabi Circular 58/2026, dated 1 April 2026, "Mandatory Inventory Requirements for Pharmaceutical Products, Medical Devices and Consumables", addressed to all authorised pharmaceutical agents, suppliers and distributors: at least six months of stock of registered products, calculated on average Abu Dhabi demand; monthly inventory reports; DoH monitors compliance.
  - MoHAP service "Issue of Permit to Import Medicines from a Local Agent": remaining shelf life must not be less than two-thirds of total shelf life. The model applies this at distributor receipt.
- **Site:** Finding 01 and the Evidence room now separate four things: the requirement (the circular), the model's assumption (180 days, always met in full), real compliance (not measured), and the simulated outcome. Wording that said the shutdown "never reached hospitals" was removed; the hero now says disruptions that stopped new supply "left total unmet demand largely unchanged, because the model assumes distributors always hold six months of stock".

### 1.3 Money (§6.3)
- Kept separate everywhere: average stock value (a level: AED 8.2M → 15.1M), extra working capital tied up (AED 6.8M), yearly carrying cost (AED 684K **at an assumed 10%**, an opportunity cost, not cash), expiry write-offs (simulated, real loss: AED 50K–77K a year more depending on situation), emergency buying and price premiums (simulated).
- Verified against unrounded values (C05–C08, C32–C33). The lab now shows "Extra working capital tied up" next to the stock comparison.

### 1.4 Language (§6.4)
- Sharing: "another 0.6% to 1.2% of what remained (a relative cut, clear in 7 of 8 situations)" (C28–C29; unrounded 0.62%–1.19%).
- Independent manufacturer: "does not guarantee availability": available for 60% of medicines and still left unmet demand in every situation (min P4 unmet demand 3,977 > 0).
- Supplier versus manufacturer diversification: stated as covering different risks (distributor failure versus factory failure).
- Outage-dependent results are qualified wherever they appear (finding 05, lab, conclusion, decision brief).
- Demand-day equivalents are defined as not patients, treatments or units wherever they first appear in a section.

### 1.5 Experiments (§6.5)
- Main experiment (5 plans × 8 situations, 150 medicines, 6 paired runs), v1.0.2 outage check (S0, P1–P3, outages on/off), corrected paradox cells, market-share check and the exploratory factorial (12 cells, 40 medicines, 3 runs) stay separate on the site, each with its count and scope. No result from one is combined with another. Unchanged from v1.0.2.

### 1.6 Other wording
- "About 29 times the hospitals' own stock" now reads "the warehouse and hospitals' own stock": the denominator includes the warehouse (C34).
- The conclusion's recommendations were replaced by a **decision brief**: seven questions to investigate (upstream stock, distributor compliance and reliability, manufacturer dependencies, working capital, criticality, shelf life and expiry, real disruption history), each tied to the model finding that raises it, with a note that these are not pharmaceutical, clinical or procurement recommendations.

## 2. Experience changes (§7–10)
- **Opening (§7):** a compact preview of the recorded factory-shutdown run sits under the hero buttons. It draws the real trace (distributor stock and usable downstream stock, the 97-day shutdown hatched), labelled "Recorded simulation run · one medicine". Its sentence is computed from the trace: hospitals ran short on 33 of 730 days under the baseline plan, none of them during the shutdown. Clicking it scrolls to the full replay and starts it. Static under reduced motion.
- **Replay (chart B):** now marks the day the planner learns of the shutdown and places the emergency order (up to 60 days of demand, per the model's rule in `simulation.py`), and the readout says so for the following days.
- **Lab (§9):** "Extra working capital tied up" added to question 2. The lab opens on the factory shutdown situation and says so in its verdict line; the opening findings say "in normal operations", so the two are clearly differentiated.
- **Evidence room (§24):** new "Rule, assumption and reality" panel with both verified sources linked; version history adds v1.0.3; downloads relabelled.

## 3. Animation audit (§21–23)

| Animation | Kind | Data | Controls | Reduced motion |
|---|---|---|---|---|
| Hero replay preview line draw | Data-driven | Recorded trace S1_P0 | Click opens full replay | No draw; static lines |
| Medicine journey stage flow | Educational | Model rules, no numbers | Click any stage | Shown complete |
| Batch run (B-2041) with shelf-life countdown | Educational, labelled illustrative | Follows model rules; fictional batch | Play/pause, previous, next | Steps without motion |
| Batch inspector (available, awaiting inspection, quality hold, expired, rejected) | Educational, labelled illustrative | Fictional records | Select a batch | No motion |
| Factory-shutdown replay | Data-driven, interactive | Recorded traces S1_P0 and S1_P1 | Play/pause, restart, day slider | Does not autoplay |
| Lab comparison bars | Data-driven, interactive | Main results | All lab controls | Bars set without transition |
| Findings charts reveal | Data-driven | Main results and diagnostics | None needed | No transition |
| Hero imagery | Decorative (static) | Code-rendered, labelled | n/a | n/a |

Signature interactions (§22): the batch journey with shelf-life countdown, the factory-shutdown replay (now reachable from the opening), and the policy waterfall / step chart.

## 4. Claim registry (§25)
`python scripts/verify_claims.py` recomputes 37 claims from the saved files, unrounded, and writes `results/diagnostics/claims.json` and `docs/verification_register.md`. Each claim records id, exact published wording, source file, model version, experiment, policy comparison, situation, horizon, metric definition, unrounded value, displayed value and limitation. Duplicate ids fail the script; a value outside tolerance fails it.

`node scripts/check_published_claims.mjs page.txt` then checks that every published string appears on the rendered page (page text captured by a headless browser with all drawers opened). Result for this release: **33/33 found**; 4 claims are evidence-room table values or not shown as running text.

## 5. Checklist against the brief

| Brief section | Status |
|---|---|
| §2 backup and checklist | Done: tag `rc-v1.0.2`, bundle copy, branch `release-candidate-v1.0.2` in the shared repo |
| §6.1 attribution | Done (1.1) |
| §6.2 regulation | Done (1.2) |
| §6.3 money | Done (1.3) |
| §6.4 language | Done (1.4) |
| §6.5 experiments separate | Done, unchanged from v1.0.2 |
| §7 opening replay access | Done (2) |
| §8 medicine journey states | Present: made, import check, shelf-life countdown, inspection hold, release, replenishment, FEFO, used; quality hold, expired and rejected in the batch inspector |
| §9 lab as decision environment | Mostly done; baseline vs selected, capital, costs, risks, untested combinations explained, mobile checked |
| §10 charts A–F | A trade-off + finance, B replay, C dependency network, D step waterfall, E all situations, F intervals: present |
| §11 decision brief | Done |
| §21–23 motion and imagery | Audit above; imagery is code-rendered (no licensed photography or image generation available here) |
| §24 evidence room | Done; authorship wording still needs Akash's confirmation |
| §25 claim registry | Done (4) |
| §26 clean-checkout reproduction | See the release report |
| §27–31 testing | Chromium at 5 widths; WebKit only if available (see release report); no real devices |

## 6. Known limitations of this release
- Imagery is code-rendered, not photography.
- No real-device or Safari testing unless stated in the release report.
- "Who did what" wording published as reviewed by Akash and ATLAS (publication authorised 17 Dec 2026).
- Final release check (17 Dec): the footer showed "site and checks version 1.0.2" while the Evidence Room showed v1.0.3; the footer now shows the release version and the simulation run version separately. README and DATA_LICENSES now state the AI assistance, image and font licences.
- The model still assumes full distributor compliance and an assumed outage rate; shortages are not valued in money.
