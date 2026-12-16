# Interview handover, v1.0.2

For Akash Gajjar. Use with `interview_preparation.md` (the 34 technical questions). Every number below is in `verification_register.md`.

## The project in 30 seconds
"I built a two-year, day-by-day simulation of a fictional Abu Dhabi hospital network: a warehouse, six hospitals and their local distributors, tracking every batch and its expiry. I tested five stocking plans against eight kinds of disruption. The surprise was that most disruptions never reached the hospitals, because the distributors are required to hold six months of stock upstream. The plan that mattered most was up to 60 extra days at the central warehouse for the most exposed medicines: it roughly halved unmet demand, but nearly doubled the money tied up in stock, from AED 8.2M to 15.1M."

## Five findings to know cold
1. **Resilience comes from upstream stock.** Distributors' six months is worth about AED 235M against AED 8.2M at the warehouse and hospitals. It is a model rule based on a DoH requirement, assumed to be met in full.
2. **Extra warehouse stock cuts unmet demand by about 49%** (relative cut, not percentage points) in normal operations; much less in a quality hold (34%) and short-dated deliveries (3%), because there the stock itself is blocked or arrives old.
3. **The price:** AED 6.8M more stock held (a level), about AED 684K a year to carry at an assumed 10% (a yearly cost). Two different kinds of money.
4. **Credit each step with its own change.** Sharing between hospitals added almost nothing on top of extra stock (46 demand-day equivalents). A second distributor added more (1,031 on top of sharing), but with outages switched off that fell to 31, about 97% smaller: its benefit rests on distributor outages whose rate is an assumption. (v1.0.3: earlier versions quoted 94%, which was sharing and the second distributor together.)
5. **Independent manufacturer** is insurance against a quality hold, not a general fix: it beat a second distributor clearly in one of eight situations, at an assumed 8% premium.

## What I corrected, and why it matters (good interview material)
- Found that a rounding step made every import fail at exactly the two-thirds arrival rule, so 288 grid cells were invalid rather than real failures. Fixed it behind a flag, reran only those cells, and reported the corrected result.
- Found that the market-share setting never reached the model, so its sensitivity was empty. Rebuilt and reran just that setting: the effect is small.
- Replaced a one-run claim (947 vs 74) with a six-run paired test. The one run reproduced exactly; the replicated answer is 1,077 vs 67 for sharing plus the second distributor together, and 1,031 vs 31 for the second distributor on its own (corrected attribution in v1.0.3).
- Kept the results that did not go my way: recovery oversupply did not happen; compound disruption came out slightly better than normal; the lower expiry under a second distributor has no identified cause, and I say so.

## Likely questions, short answers
- **"Is this real data?"** No. The network and its data are fictional; regulations and public references are real and listed. It is a method demonstration, not a forecast.
- **"What is a demand-day equivalent?"** Unmet units divided by one day of average demand for that medicine at that hospital. It lets you add shortages across medicines. It is not a count of patients.
- **"Why should a planner care?"** It shows where protection actually sits, what it costs, and which extra measures earn their cost, so stock decisions can be made openly.
- **"What would you do next?"** Real distributor outage history, a money value for shortages, and a test of the shelf-life paradox with real stock rotation.
- **"What did AI do?"** I set the question, setting and design and reviewed every version. AI assistants (Claude and ChatGPT) did much of the coding, analysis and site building under my direction. No pharmacist, hospital or regulator has reviewed it.

## Two-minute demo path
1. Open the site: read the "Main finding" box.
2. Planning laboratory: factory shutdown, switch extra stock on and off, then show the exploratory mode and its scope warning.
3. Finding 04: press "Play the steps".
4. Finding 07: "these are the results that didn't go my way".
5. Conclusion: the five recommendations.
