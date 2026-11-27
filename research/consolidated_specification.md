---
title: "The Last Dose — Consolidated Research & Pre-Development Specification"
subtitle: "Project 05 of The Intelligent Chain · Version 1.0 · 27 November 2026"
author: "Prepared for Akash Gajjar"
---

# The Last Dose — Consolidated Research & Pre-Development Specification

**Project 05 of The Intelligent Chain · Version 1.0 · Research date 27 November 2026**
**Status: pre-development. No software has been written. Development authorisation remains with the project owner.**

This document supersedes the Phase I report ("Research & Project Strategy Report") and the Phase II specification ("Data, Methodology & Validation Specification"). It keeps every substantive Phase II element and adds the corrections and extensions requested in the consolidation brief.

---

## 0. How to read this document

### 0.1 Evidence and provenance labels

| Label | Meaning |
|---|---|
| **[FACT]** | Verified in a cited primary or official source during this research |
| **[FACT-SECONDARY]** | Reported by a reputable secondary source (law-firm guide, trade press); the primary source was not inspected |
| **[USER-SUPPLIED]** | Supplied by the project owner or the independent reviewer; this research could not retrieve the primary text |
| **[DERIVED]** | Calculated or inferred directly from verified facts |
| **[ASSUMPTION]** | Declared modelling choice, with a justified range |
| **[SIM]** | Produced by the simulation, never observed |
| **[REC]** | Recommendation |
| **[UNAVAILABLE]** | Could not be established |

The same five data provenance tags, **REAL / DERIVED / ASSUMED / SIMULATED / UNAVAILABLE**, are applied to every data field (§8) and must appear in the finished user experience.

### 0.2 What this document is not

- **Not practitioner validation.** No pharmacist, regulator, procurement professional or hospital supply-chain manager has reviewed any part of this document. Review by an AI system (including the independent review incorporated here) is not professional validation.
- **Not a results document.** No numerical improvement is claimed. Every number in a worked example is illustrative arithmetic on declared inputs.
- **Not a clinical tool.** No output may be read as advice on patient treatment, substitution or rationing.

### 0.3 Research method and its limits

- The research workspace's network allowlist blocked direct downloads from `api.fda.gov`, `healthproductshortages.ca` and `apps.tga.gov.au`. Live records were inspected through a web-fetch tool (field names, record counts, sample records, count aggregations). **Bulk download, full de-duplication and full profiling were not possible** and are scheduled as implementation tasks (§15).
- Two primary sources named by the project owner could not be rendered by the fetch tool (WAM article on the MSD/DSV/Rafed partnership; WAM article on the EDE multiple-agent mechanism). Claims that rest only on those pages are labelled **[USER-SUPPLIED]**.
- The original master brief was truncated at Section 5 when supplied. Requirements in its missing sections are unknown (LD-U001).

---

## 1. Executive summary

1. **Product.** A fictional Abu Dhabi hospital network (one central warehouse, up to six hospitals, up to 150 medicine presentations) used as a batch-level, daily simulation of medicine availability under supply disruption. Real international shortage records serve as *evidence*, not as calibration. Simulated supplier dependencies support the sourcing analysis. **[REC]**
2. **Central research question [REC]:** *How can a central healthcare supply organisation maintain medicine availability across a hospital network during supply disruptions by jointly managing inventory buffers, batch expiry, supplier dependencies and inter-hospital stock transfers, subject to working-capital and operational constraints?*
3. **The distinctive analytical problem** is perishability under supply shocks: availability, expiry write-off and working capital pull in different directions. It is examined across **three inventory echelons**: the regulated upstream supplier, the network's central warehouse and the hospitals.
4. **Data verdict.** openFDA is a current-status snapshot and **cannot support duration analysis** (§4.1). Health Product Shortages Canada is the only candidate for an empirical duration distribution, conditional on confirming date fields, the post-January-2026 API and licence terms (§4.2). TGA data cannot be redistributed (§4.3). The simulation therefore runs on **transparent, evidence-anchored stress scenarios** (§11).
5. **Regulatory grounding.** Every core mechanic maps to a verified UAE or Abu Dhabi rule, a declared assumption, or both:
   - first-expiry-first-out (FEFO) issuing;
   - a 3-month near-expiry definition;
   - at least two-thirds of total shelf life remaining at import;
   - batch-level records;
   - receipt quarantine;
   - a six-month inventory floor for agents, suppliers and distributors;
   - 90-day / 48-hour / monthly supplier notification to DoH.

   The rule-by-rule mapping is in §6.
6. **New analysis, the Resilience Paradox (§7).** Under some conditions, the six-month upstream floor, the two-thirds import threshold and FEFO rotation combine to deliver stock to hospitals with little usable life left. Those conditions are short shelf life, slow turnover, minimum-freshness receipts and falling demand. This is a *conditional* hypothesis to test, not a claim that mandatory stock causes waste. The existing architecture supports the analysis with **one** extension (batch-level agent stock). No new module is needed.
7. **Recovery oversupply (§11.3)** is expanded into a full scenario family: delayed orders landing together, emergency purchases that were never netted against stuck orders, hospital over-requisitioning, and cancellation or deferral flexibility.
8. **Five fair policies (P0–P4)** share identical pharmaceutical controls and information. A 12-cell factorial ablation separates the effect of buffers, redistribution and sourcing (§12).
9. **Readiness [REC]:** no remaining issue *blocks simulation development*. Several issues block empirical calibration, publication of numbers, or professional validation (§16). The recommendation is **ready for development authorisation**, under the conditions in §17. The decision remains the project owner's.

---

## 2. Project identity and scope

### 2.1 Identity

| Item | Value |
|---|---|
| Name | The Last Dose |
| Primary tagline | Availability is more than an inventory metric. |
| Editorial hook | Behind every dose is a supply chain. |
| Portfolio position | Project 05 of 7; feeds evidence to Project 07 (The Decision Gap) |
| Visual identity | Clinical Elegance, approved (§13.6) |

### 2.2 Use-case decision

| Option | Phase I score (/55, subjective) | Role in final design |
|---|---|---|
| A. Shortage Observatory | 41 | **Evidence layer**: real public shortage records for context and scenario design |
| B. Procurement Intelligence | 37 | **Supporting capability**: simulated supplier dependencies and source concentration |
| C. Network Inventory Resilience | 42 | **The product**: batch-level multi-hospital decision simulator |

The one-point gap between A and C is not decisive. C was chosen because employer relevance and analytical depth matter more for the career objective than implementation ease. **Do not build three products in one website.** **[REC]**

### 2.3 Supporting research questions

1. When does additional buffer inventory provide meaningful availability protection, and when does it merely increase expiry exposure?
2. Under what conditions does inter-hospital redistribution outperform additional purchasing?
3. How much resilience does supplier diversification provide when suppliers share upstream dependencies?
4. Can transparent, evidence-informed rules support procurement decisions without relying on unreliable shortage prediction?
5. *(New)* Under what conditions do regulatory inventory floors, import shelf-life thresholds and FEFO rotation increase or reduce downstream expiry exposure? (§7)

### 2.4 Scope: staged build [REC]

| Component | Prototype | Final portfolio |
|---|---|---|
| Central warehouses | 1 | 1 |
| Hospitals | 3 | 6 |
| Medicine presentations (SKUs) | 20–30 | up to 150 |
| Upstream echelon | agent stock as batches for prototype SKUs | all SKUs |
| Resolution | daily | daily |
| Horizon after warm-up | 365 days | 730 days |
| Disruption scenario families | 4 | 8 (§11) |
| Policies | P0, P1, P2 | P0–P4 + ablations |

The prototype exists so that individual batch movements can be inspected by hand before scaling.

---

## 3. Global evidence base (corrected)

### 3.1 US shortage statistics: corrected trend

| Quarter | Active US shortages (ASHP / University of Utah) | Source |
|---|---|---|
| Q1 2024 | 323 (record high) | ASHP statistics; trade press |
| Year-end 2025 | 216 | Becker's, citing ASHP |
| Q1 2026 | 223 | Becker's, citing ASHP |
| Q2 2026 | 227 (third consecutive quarterly increase) | ASHP; AJMC, 20 Jul 2026 |
| Q3 2026 | **225, a slight decrease from Q2** | Becker's, citing ASHP Q3 report |

**Correction [FACT]:** the US count rose for three consecutive quarters *up to Q2 2026*. It then **held roughly steady, falling from 227 to 225, in Q3 2026**, while chemotherapy shortages increased. Phase I's wording implying a continuing rise was wrong.

Other verified points:
- 87 new shortages through September 2026, against 89 in all of 2025 (the lowest annual total since 2006).
- 48% of new 2026 shortages are sole-source products.
- AMA, citing ASHP: the reported reason for 59% of shortages is unknown.

**Use rule [REC]:** US statistics explain why shortages matter as a resilience problem. They must **never** be presented as evidence of the shortage rate in Abu Dhabi.

ASHP and FDA counts use different definitions and must never share an axis.

### 3.2 Structural causes

- **API concentration.** India holds about 49% and China about 21% of active US API drug master files; together they made up 90% of new filings in 2025 (USP Medicine Supply Map, via Becker's).
- **Key starting materials.** 58% of key starting materials for US-approved APIs come from a single country (USP).
- **Main reported causes (OECD):** manufacturing and quality problems, plus commercial factors such as price pressure on off-patent multi-source medicines. OECD also flags the concentration of manufacturing steps in a few sites as a vulnerability. **[FACT]**
- **Thin margins.** Near-zero generic margins discourage redundancy (commentary on ASHP's Q2 2026 report). **[FACT-SECONDARY]**

### 3.3 Case library (scenario anchors, not calibration)

| Case | When | What happened | Mechanism used in model |
|---|---|---|---|
| Intas cisplatin/carboplatin | FDA inspection Nov 2022; shortage 2023 | Data-integrity failures at a plant supplying over half of US generic cisplatin and carboplatin; plant stopped; FDA allowed temporary imports | Quality shutdown + batch quarantine |
| Baxter North Cove | Hurricane Helene, late Sept 2024; allocations into 2025 | Flooding shut a plant supplying about 60% of US IV solutions | Single-site outage of a dominant supplier |
| 2026 generic chemotherapy | Spring 2026, ongoing; one maker expects disruption into 2028 | Ifosfamide quality problems; Pfizer India plant flooding; delays; discontinuations | Prolonged outage; allocation |
| Gulf logistics shock | From 28 Feb 2026; temporary ceasefire around June 2026 | Hormuz commercial traffic about 90% below normal by mid-March; Gulf air-cargo capacity down 79% in the first days (Think Global Health, Mar 2026). These are **time-specific logistics figures, not shortage rates.** | Import-corridor disruption, cold-chain penalty |
| Antibiotic shortages | 2022–23 Europe | 79% of 29 European pharmacist organisations reported anti-infective shortages (WHO, 2024) | Demand surge |

### 3.4 Hospital inventory practice evidence (corrected attribution)

- **ABC-VEN** (always-better-control × vital-essential-non-essential) and ABC-VED are established hospital pharmacy inventory techniques. VEN or VED classes are assigned by each hospital's Drug & Therapeutics committee against its own formulary. **[FACT]** (Devnani et al. 2010; Jaju et al. 2023; Verma et al. 2025)
- **Saudi tertiary hospital study (Alanazi et al., *Risk Management and Healthcare Policy*, 2024).** Inventory waste fell from 0.9% to 0.21% over seven years after a **zero-waste strategy that used the ABC-VEN matrix as one component**.
  - **Correction:** the improvement belongs to the broader zero-waste strategy. It cannot be attributed to ABC-VEN alone. The study itself reports that ABC-VEN "positively impacted" waste reduction within that strategy. **[FACT]**
- **Lateral transshipment.** Inventory sharing between hospital pharmacies pays only when transfer cost is well below shortage cost, and its value depends on how long disruptions last and how often they occur (IISE THSE, 2023). **[FACT]**
- **Redistribution.** In KwaZulu-Natal, overstocking, short-dated and expired stock explained 68% of redistribution transactions (BMC Health Services Research, 2023). **[FACT]**
- **Shortage governance.** The ASHP Guidelines on Managing Drug Product Shortages (Fox & McLaughlin, *AJHP* 2018) assign allocation and approval of therapeutic alternatives to multidisciplinary committees. **[FACT]**

### 3.5 AI evidence (for The Decision Gap)

| Study | Finding | Lesson |
|---|---|---|
| Khan, Al Mamun & Tahsin, *Discover Artificial Intelligence* 2026 (DOI 10.1007/s44163-026-02144-9) | FDA snapshot of 1,688 records. 90-day recurrence: gradient boosting ROC-AUC 0.831 but PR-AUC 0.0465, on only 15 positive test windows (~1.13% prevalence). Logistic regression put 6 of 15 events in the top 10% of risk scores. Q-learning in a synthetic inventory test did not outperform simple rules overall and became unstable under a +50% demand surge. Authors call it a triage tool, not an autonomous forecaster. | A good-looking discrimination metric can coexist with weak operational usefulness. PR-AUC must be judged against prevalence; it is not the share of correct alerts. |
| Pall et al., *Health Care Management Science* 2023 | Canadian pharmacy sales + shortage history; 4-class shortage prediction one month ahead, 69% accuracy, kappa 0.44 | Demand-side data helps; supply-side data is missing |
| Pharmacy Times analysis, Oct 2026 | ~3,000 drugs; ML added little over a simpler approach | Simple baselines are mandatory |

---

## 4. Field-level dataset audit

### 4.1 openFDA Drug Shortages: historical limitations documented

| Item | Finding | Label |
|---|---|---|
| Records | 1,623; `meta.last_updated` 2026-08-28 (some records carry `change_date` up to 11/04/2026, so the metadata field is not a reliable freshness indicator) | FACT / DERIVED |
| Status mix | Current 1,141 · To Be Discontinued 421 · Resolved 19 · no status 42 | FACT / DERIVED |
| Documented period | "2012 to present" | FACT |
| **Historical completeness** | Only 19 resolved records out of 1,623. Resolved presentations are largely **removed** from the endpoint. It is a *current-status snapshot*, not a longitudinal history. The early documented start date does not imply complete history. | DERIVED |
| Granularity | One row per package NDC presentation. One shortage episode spans many rows (e.g. three clonazepam package rows, one ANDA, same posting date). | FACT |
| Fields | `package_ndc`, `generic_name`, `proprietary_name`, `company_name`, `contact_info`, `presentation`, `update_type`, `availability`, `related_info`, `related_info_link`, `resolved_note`, `shortage_reason`, `therapeutic_category`, `dosage_form`, `strength`, `status`, `update_date`, `change_date`, `discontinued_date`, `initial_posting_date`, `openfda{…}` | FACT |
| Onset date | `initial_posting_date` = the date the presentation was added to the public website, **not** the onset of the shortage | FACT |
| Resolution date | **No field.** `change_date` is the last change, not resolution. | FACT / DERIVED |
| Reason completeness | Populated for ~429 records (~26%); most frequent value "Other" (148) | FACT / DERIVED |
| `update_type` | Reverified 876 · New 464 · Revised 292 | FACT |
| Actual vs anticipated | No flag; "To Be Discontinued" is the only forward-looking status | FACT |
| Duplicates | High; de-duplicate to substance × company × dosage form × posting date | DERIVED |
| Incidence denominator | None in-dataset; would require the NDC directory (marketed products) | DERIVED |
| Licence | CC0 1.0 public domain; attribution requested, not required | FACT |
| **Kaplan–Meier** | **Not appropriate:** survivorship bias (resolved episodes drop out), no onset, no event date | DERIVED |
| Permitted use | Snapshot descriptives only: reason mix, sole-company share, therapeutic-area mix. Every chart labelled "snapshot as of [download date]". | REC |

### 4.2 Health Product Shortages Canada: updated strategy

| Item | Finding | Label |
|---|---|---|
| Platform change | On **18 January 2026** the Drug Shortages Canada website was transitioned to Health Product Shortages Canada (healthproductshortages.ca). Changes: mandatory password resets, an updated mobile app and **updated API data extraction instructions**. Health Canada told API users to reprogram their connections. | FACT (Health Canada DEL Bulletin 193; Alberta College of Pharmacy) |
| Current API documentation | Health Canada says full API documentation is on the new website. **This research could not locate or render it.** The only retrievable documentation is the legacy description (base URL `https://www.drugshortagescanada.ca/api/v1`; `POST /login` with email and password, returning an `auth-token` header; `GET /search` with `orderby`, `order`, `filter_status` ∈ {resolved, anticipated_shortage, active_confirmed, avoided_shortage, discontinued}, `term`, `din`, `report_id`; `GET /shortages/{id}`; `GET /discontinuances/{id}`; 1,000 requests/hour per account). | FACT (legacy) / **UNAVAILABLE (current)** |
| Design rule | Build only against the current platform. Treat legacy paths as a hint, not a specification. | REC |
| Records | ~28,400 reports (search page, Nov 2026) | FACT |
| Legal basis | Mandatory reporting since 14 Mar 2017. Actual or unanticipated shortages within 5 days; anticipated ≥ 6 months ahead, or within 5 days if under 6 months away. | FACT |
| Rule changes | Regulations amending the shortage framework published 17 June 2026 (secondary report); a proposal to lengthen discontinuation notice to 12 months. **Reporting behaviour may shift in 2026; test for a structural break.** | FACT-SECONDARY |
| Granularity | One report per DIN (product, strength) per company episode; the same DIN can have several reports over time | FACT |
| Statuses | Resolved, anticipated, active-confirmed (actual), avoided, discontinued, to-be-discontinued; Tier 3 flag | FACT |
| Onset / end dates | Required by regulation, but **field names unconfirmed**; the public search list shows only "Date Updated" | UNAVAILABLE |
| Denominator | Health Canada Drug Product Database (marketed DINs), joinable on DIN; DPD has a public API | FACT |
| Licence | **No terms found** on the site | UNAVAILABLE |
| **Kaplan–Meier** | **Conditionally appropriate** for *manufacturer-level product outage duration*, if start and end dates exist. Right-censor ongoing reports; left-truncate at 14 Mar 2017; merge reports < 14 days apart per DIN; stratify by Tier 3 and dosage form; test for breaks at 2017 and 2026. | REC |

### 4.3 TGA Medicine Shortage Reports Database

| Item | Finding | Label |
|---|---|---|
| Scope | National shortages only (supply unlikely to meet demand in the next 6 months); excludes local disruptions, most OTC and recently resolved items for about a week | FACT |
| Reporting | Critical shortages within 2 working days; others within 10 | FACT |
| Structural break | Mandatory reporting from 2019; notifications +290% in year one | FACT |
| Archive | The archived-report export was faulty when checked; the TGA itself warns that historical shortages and discontinuations may be missing from the archive export | FACT |
| Licence | Personal-use, unaltered reproduction only; other reproduction requires written permission. **Do not commit TGA data to GitHub.** | FACT |
| Kaplan–Meier | Not feasible in v1 | DERIVED |

### 4.4 Reference lists

| Dataset | Use | Licence / limitation |
|---|---|---|
| WHO EML 24th list (Sept 2025; 523 adult medicines) | Medicine selection, terminology, reference-list flag | CC BY-NC-SA 3.0 IGO; essentiality ≠ local clinical criticality |
| EU Union list of critical medicines v2.1 (EMA/361872/2025; XLSX) | Reference-list flag | European regulatory context; check the EMA legal notice before redistributing the file |
| ASHP statistics | Narrative context only | Copyrighted aggregates; cite, don't redistribute |
| UAE regulatory publications | Rules encoded in the model | Not transaction data |

### 4.5 Three durations that must not be mixed

| Duration | Meaning | Best evidence | Role |
|---|---|---|---|
| Manufacturer product outage | One company's product unavailable | Canada (DIN level) | Optional calibration module |
| National shortage | National supply < demand for a molecule | FDA, TGA, ASHP | Narrative anchors |
| Hospital supplier delay | A local order late or short | No public data | ASSUMPTION (lead-time distribution) |

A manufacturer outage becomes a national shortage only if other sources cannot cover it. The simulation reproduces that through the dependency graph, so treating a national duration as a supplier delay would double-count.

### 4.6 Why shortage *frequency* cannot be estimated from report counts

An unbiased incidence rate needs:
- an exposed population (products at risk);
- observation time per product;
- de-duplicated episodes;
- consistent treatment of discontinuations;
- retained resolved events;
- stable reporting rules;
- consistent product counting;
- a way to separate anticipated reports that never materialised.

None of the three datasets supplies all of these. Canada comes closest, via the DPD denominator and its "avoided" status. **Scenario frequencies are therefore declared assumptions (§10), not estimates.** **[DERIVED]**

---

## 5. Pharmaceutical criticality and planning priority

### 5.1 Three distinct concepts

| Concept | Question | Who decides | Example of divergence |
|---|---|---|---|
| Essentiality | Does it meet priority population health needs? | WHO Expert Committee; national EML | Essential but low-vulnerability: many generic sources |
| Clinical criticality | What happens to patients if it is unavailable with no alternative? | Clinicians, P&T committees; EMA combines seriousness of disease + availability of alternatives | Critical in an ICU, irrelevant in an outpatient clinic |
| Supply vulnerability | How likely is supply to fail and how fast can it recover? | Supply-chain analysis (e.g. EMA MSSG vulnerability methodology, Nov 2025) | Non-essential but single-site |

The DoH medicines standard (§6.3) refers to "DoH-designated Essential Medicines". No published DoH list was found (LD-U019), so the model cannot use one.

### 5.2 Segmentation model: four independent axes [REC]

1. **Economic importance:** ABC on annual simulated consumption value.
2. **Criticality reference:** documented WHO EML or EU Union list membership only. *Not a clinical assessment.*
3. **Expiry exposure:** batch-level remaining usable shelf life relative to expected consumption (§9.6).
4. **Supply vulnerability:** independence score and delivery reliability from the dependency graph (§9.7).

### 5.3 Planning Priority Score (non-clinical)

| Component | Rule | Points |
|---|---|---|
| Reference-list flag | On WHO EML or EU Union list | 0 / 2 |
| Catalogue alternatives | Other registered products with the same ATC-5 code *in the synthetic catalogue*: ≥3 → 0; 1–2 → 1; 0 → 2. This is market structure, not clinical substitutability. | 0–2 |
| Supply independence | Independence score 1 → 2; 2 → 1; ≥3 → 0 | 0–2 |
| Storage fragility | 2–8 °C or frozen → 1 | 0–1 |

**PP-1** ≥5 · **PP-2** 3–4 · **PP-3** ≤2. Every screen states: *"Planning priority is a supply-planning label, not a clinical classification."* No VEN labels are invented, and no substitution is ever proposed.

---

## 6. UAE operating and regulatory model

### 6.1 Actors and roles

| Actor | Role | Basis |
|---|---|---|
| Emirates Drug Establishment (EDE) | Sole federal authority for marketing authorisations and import permits since its establishment (Federal Decree-Law 28/2023; Federal Decree-Law 38/2024 on Medical Products) | FACT-SECONDARY (Al Tamimi) |
| Marketing authorisation holder (MAH) | Holds the product authorisation | FACT |
| Local (authorised) agent | Licensed medical store; **only the local agent named in the marketing authorisation may import the product** | FACT (MoHAP import permit service page) |
| Distributor / medical warehouse | Must hold a medical warehouse licence, which requires an EDE GSDP certificate and a licensed pharmacist in charge | FACT-SECONDARY (Chambers 2026) |
| Manufacturer / finished-dose site / API site | Upstream production; may be shared across agents and MAHs | DERIVED |
| DoH Abu Dhabi | Emirate regulator of healthcare facilities | FACT |
| Healthcare facilities (hospitals) | Licensed pharmacies; bound by DoH standards | FACT |
| GPO / central supply organisation | e.g. Rafed: sourcing, contracting, procurement ordering, warehousing, distribution | FACT |

### 6.2 Federal rules

**Two-thirds remaining shelf life at import [FACT].**
- Rule: the import permit requires the invoice to show production and expiry dates for each batch, and the remaining shelf life must be no less than two-thirds of the total shelf life. A parallel rule appears on the medical-equipment import service.
- Source: MoHAP import-permit service pages, which EDE has since assumed under the 2024 law. The service page itself is a MoHAP page.
- Exceptions: **no UAE exception was found** in inspected sources. Comparable regimes in Egypt and Qatar allow emergency or approved exemptions. That is *not* evidence of a UAE exception (LD-U015).
- Model encoding: receipts at import with remaining fraction f ≥ 2/3; the base case and sensitivity sample f ∈ [2/3, 0.9]. Imports below 2/3 are rejected.

**Batch release certificate [FACT].** Required per batch for biological products and vaccines.

**Multiple authorised agents [FACT-limited / USER-SUPPLIED detail].**
- EDE announced on 24 February 2026 that pharmaceutical companies must appoint more than one authorised agent per medical product, to break single-agent monopolies.
- Retrievable coverage gives no agent counts, timelines or exceptions, and does not address manufacturing sources.
- **Model rule:** two agents are two *distribution* channels. They are not two *manufacturing* sources unless the dependency graph says so.

**Tatmeen [FACT].** Manufacturers, MAHs, distributors and dispensers report serialised supply-chain events to the national repository.
- Model encoding: GS1-style batch fields; batch-level only (no serial level).
- Never claim integration with Tatmeen.

### 6.3 Abu Dhabi rules

**DoH Standard for Ensuring Continuous Drug Supply, Storage, Distribution and Therapeutic Governance** (DoH/ST/HLS/ECDSSDTG/V2/2025; published Dec 2025; effective Apr 2026). Applies to licensed facilities with pharmacy services and to drug supply-chain managers; section 4.4 sets out supplier obligations. **[FACT]**

| Provision | Requirement | Applies to | Model encoding |
|---|---|---|---|
| 2.16, 3.4.3.4 | Near-expiry = 3 months before expiry; isolate on a labelled shelf | Facilities | Batch flag when e_b − t ≤ 90 d |
| 3.4.3.2 | Electronic alert for near-expiry | Facilities | Expiry Clock alert |
| 3.4.7.6 | Dispense near-expiry stock only in quantities used before expiry | Facilities (dispensing) | Outside model (patient level) |
| 3.4.1 | dd/mm/yy expiry date = expired on that day; mm/yy = last day of the month | Facilities | Issue only while t < e_b |
| 3.2.1.5 | FEFO to minimise waste | Facilities | FEFO in every policy |
| 3.2.1.6, 4.3.6 | Early Shortage Notification with measurable Days-of-Cover triggers (no number set) | Facilities; supply-chain and procurement managers | ESN trigger parameter (ASSUMPTION, §10) |
| 2.6 | Days of Cover defined as days a given inventory covers | — | Metric |
| 3.2.2.3, 4.1.1 | Buffer stock of essential medicines; adequate stock levels | Facilities | P1 buffers |
| **5.3.1.1** | KPI: % of depleted stock **below 3 months (minimum stock level)** for DoH-designated essential medicines | Facilities (audited KPI) | Optional hospital floor H-min (scenario switch); interpretation needs professional review |
| **4.4.3.1** | Suppliers report foreseeable constraints to DoH **≥ 90 days ahead** | Suppliers | Notice-lag model (§9.8) |
| **4.4.3.2** | **48-hour** notice of emergent constraints | Suppliers | Notice-lag model |
| **4.4.3.3** | **Monthly** status updates | Suppliers | Monthly status signal |
| 3.2.4.3 | Facilities report shortages promptly for essential medicines and monthly for others | Facilities | Reporting log (no behaviour change) |
| 3.1.4.2, 3.2.4.2 | Approved substitutions / therapeutic alternatives; identify alternative suppliers | Facilities, P&T | **Outside model authority**; Availability Desk shows an approval gate |
| App. 1 §§6, 10, 12–14; 3.2.4.4.1 | Quarantine of suspect consignments, deliveries pending verification, returns, recalls, counterfeit; immediate quarantine after a cold-chain breach | Storage / distribution | Quarantine state |
| 3.3.1.7.4, 3.3.2.2, App. 1 §6 | Batch numbers on delivery records and shipping labels; batch segregation | Transport / storage | Batch ID on every movement |
| 2.18 | Storage bands: 15–25 °C; 2–8 °C; −15 to −25 °C; −60 to −90 °C | Storage | `storage_class` |
| — | **No explicit provision on transfers between facilities** | — | LD-U010 |

**DoH Circular 58/2026 (1 April 2026), "Mandatory Inventory Requirements for Pharmaceutical Products, Medical Devices and Consumables" [FACT].**
- Addressees: all authorised pharmaceutical agents, suppliers and distributors.
- Requirement: hold no less than **six months** of registered pharmaceutical products (also devices and consumables), calculated on **average demand in the Abu Dhabi market**.
- Reporting: monthly inventory reports to DoH on a template.
- Enforcement: non-compliance may lead to action under applicable law.
- The circular cites no specific event.

**Applicability rules adopted [REC]:**
1. The floor applies to the **upstream supplier echelon** (agents, suppliers, distributors), not automatically to hospitals.
2. It is sized on **Abu Dhabi market demand**. The fictional network's demand is only a share of it: μ_market = μ_network / α_share (ASSUMPTION A10).
3. Whether the network's **central warehouse** counts as a "supplier/distributor" is unresolved (LD-U009). Base case: **does not apply**. Sensitivity: **applies**.
4. Compliance is not assumed perfect. The effective floor is sampled in the sensitivity range (A9).

**Dubai controlled-drug transfer rule [FACT, Dubai only].** Transfer of controlled and semi-controlled drugs between facilities is prohibited except via approved procedures. Abu Dhabi equivalent not found. **Model: controlled SKUs are never transferred (conservative assumption).**

### 6.4 Three inventory echelons: ownership and accessibility

| Echelon | Owner | Regulatory floor | Visible to network planner? | Accessible to network? | Model treatment |
|---|---|---|---|---|---|
| E0 Upstream (authorised agents) | Agents | ≥ 6 months of Abu Dhabi market demand (Circular 58/2026) | Only via order confirmations, OTIF and supplier notices; **not** stock levels | Up to the network's claim α_share × agent stock (ASSUMPTION) | Batch-level agent stock per SKU; shared by other (unmodelled) customers |
| E1 Central warehouse | Network (GPO-style store) | Base case none; sensitivity: Circular 58 applies | Yes | Yes | Batch-level, quarantine on receipt |
| E2 Hospitals (H1–H6) | Network hospitals | Optional H-min: 3 months for PP-1 SKUs (proxy for the DoH KPI; review needed) | Yes | Yes, and transfers allowed under §9.9 | Batch-level, FEFO issuing |

**Ownership principle:** inventory value metrics (§14) count only E1 and E2. E0 stock is the agents' working capital. It enters the analysis only through availability and the age of what is shipped.

### 6.5 Regional hub context (corrected)

| Hub | Status | Facts | Label |
|---|---|---|---|
| GSK regional vaccine distribution hub, KEZAD | **Operational** | Operated by Rafed (PureHealth); developed with DoH, ADIO, GSK, AD Ports, Etihad Cargo and KEZAD Group; inaugurated April 2025; first shipments and operational launch July 2025; GSK's first vaccine distribution centre in the Middle East | FACT (DoH; Abu Dhabi Media Office) |
| MSD regional pharmaceutical logistics hub, KEZAD | **Planned; operations expected January 2027** | 25 June 2026: DoH–MSD collaboration to explore feasibility (FACT). On 21 Oct 2026, DoH, MSD, DSV and Rafed announced a strategic collaboration to establish the hub (USER-SUPPLIED: the WAM page did not render here, so Rafed's role is unconfirmed). DSV states it will manage logistics operations (storage, handling, distribution, re-export of MSD's portfolio) for the UAE and more than 10 markets in the Middle East and Africa, ambient 15–25 °C and cold chain 2–8 °C, with operations expected January 2027 (FACT, DSV newsroom; dated 29 Oct 2026 in retrieved text). | FACT / USER-SUPPLIED |

**Relevance [REC]:** both hubs show that Abu Dhabi treats pharmaceutical logistics resilience as strategic. Neither is modelled. The fictional network must not imitate either.

### 6.6 Employer context (unchanged from Phase I, with additions)

- **Rafed:** GPO, the vaccine hub operator above, and a named partner in the planned MSD hub (USER-SUPPLIED).
- **GMSC (Mubadala Bio):** M42 outsourcing agreement, May 2026. Per M42's announcement it covers procurement, demand planning, warehousing, distribution and inventory management (scope as relayed by the independent reviewer).
- **PureHealth, M42, Mubadala Bio, DSV:** see Phase I.
- **Job-market caution:** some pharma demand-planner roles require a pharmacy degree, and some healthcare graduate roles are reserved for Emirati nationals.

These are alignment notes, not claims about current vacancies.

---

## 7. The Resilience Paradox

### 7.1 Hypothesis (to test, not assert)

Upstream inventory floors protect availability by delaying the point at which a manufacturer outage reaches hospitals. FEFO rotation means a large buffer is also a long residence time. When stock arrives near the minimum allowed freshness, the buffer's age is passed downstream. Under some conditions, hospitals then receive stock close to, or inside, the 3-month near-expiry window. Expiry exposure can **rise or fall** with buffer size depending on:
- shelf life;
- arrival freshness;
- turnover;
- demand change;
- whether disruption actually occurs, which is when the buffer pays off.

### 7.2 Screening formula [DERIVED]

For one SKU in steady state with FEFO and stock cover C (days) at each echelon, average residence ≈ C / d, where d is the demand multiplier relative to plan. The expected margin before an issued unit enters the near-expiry window is:

  **M = ⌊f · SL⌋ − τ_in − (C_E0 + C_E1 + C_E2) / d − NE**

where f = remaining-shelf fraction at import (≥ 2/3), SL = total shelf life (days), τ_in = inbound and quarantine time (days), NE = 90 days.

- **M > 0:** stock reaches patients-facing shelves, on average, before near-expiry.
- **M ≤ 0:** the average unit is already near-expiry when it would be issued at hospital level.

This is a screening approximation. The simulation measures the actual distribution.

### 7.3 Worked screen [DERIVED; arithmetic checked in code]

Base: f = 2/3, τ_in = 10 d, C_E1 = 30 d, C_E2 = 21 d, d = 1.

| Shelf life | C_E0 = 0 | C_E0 = 90 d | C_E0 = 180 d (Circular 58 floor) |
|---|---|---|---|
| 365 d | +92 | +2 | **−88** |
| 540 d | +209 | +119 | +29 |
| 730 d | +335 | +245 | +155 |
| 1,095 d | +579 | +489 | +399 |

Modifiers:
- **Demand falls 30%** (d = 0.7), SL 540, C_E0 = 180: M ≈ **−70**. Slow turnover turns a positive margin negative.
- **Hospital floor H-min = 90 d** with C_E0 = 180: SL 730 → **+86**; SL 540 → **−40**.
- Fresher arrivals (f = 0.9) raise M by ≈ 0.23 · SL. For SL 540 that is about +124 days.

**Reading [DERIVED]:** for long-shelf-life products the floor carries no meaningful expiry risk in steady state. For short-shelf-life products near the import minimum, or in falling demand, it can pass ageing stock downstream. This is a **condition-dependent** effect, as required by the brief. The model never assumes that mandatory stock causes waste.

### 7.4 Can the existing architecture support it?

**Yes, with one extension and no new module [REC]:**
- **Extension:** represent E0 agent stock **as batches** (age and expiry) rather than an aggregate quantity. Batch ages then propagate through FEFO to E1 and E2.
- **Parameters added:** regulatory floor at E0 (0 / 90 / 180 d), floor applicability at E1 (off / on), hospital floor H-min (off / on), arrival freshness f.
- **Outputs added:**
  - expiry write-off by echelon (E0 reported separately as agent loss, not network cost);
  - **near-expiry-on-receipt rate** at E1 and E2;
  - **remaining-shelf-at-issue** distribution;
  - availability gain during disruption scenarios.
- **Where it appears in the product:** a panel inside Chapter II (Inventory Ward) and a comparison inside Chapter III (Shock Lab).

### 7.5 Experiment

Grid:
- SL ∈ {365, 540, 730, 1,095};
- f ∈ {2/3, 0.8, 0.9};
- E0 floor ∈ {0, 90, 180};
- E1 floor ∈ {off, on};
- H-min ∈ {off, on};
- demand shift d ∈ {0.7, 1.0, 1.3};
- scenario ∈ {S0 normal, S1 outage, S3 corridor}.

Report paired differences with 95% CIs (§15). The key test is whether the floor's **availability gain under disruption** outweighs its **expiry cost under normal operations**, and in which grid cells each dominates. The screening formula is validated by checking that the sign of M predicts near-expiry receipts in the simulation.

---

## 8. Synthetic data model and data dictionary

Minimum inventory unit: **one medicine presentation (ingredient + strength + dosage form + pack) and batch at one location.** Two presentations of the same ingredient are always distinct SKUs.

| Table | Key fields (type, unit) | Provenance |
|---|---|---|
| `medicine_master` | sku_id, inn, atc5, strength, dosage_form, pack_size, unit_of_measure, storage_class {CRT, 2–8, frozen}, shelf_life_days, controlled (bool), ref_list_flag (bool), planning_priority, abc_class | SIMULATED; ref_list_flag REAL only if a real INN is used |
| `site_master` | site_id, echelon {E0, E1, E2}, type {agent, central, tertiary, general, paediatric}, cold_capacity_units, controlled_vault (bool), formulary (list of sku_id) | SIMULATED |
| `supplier_master` | node_id, level {agent, MAH, manufacturer, facility, API, route}, region, qualification_status, λ_daily, ramp_days | SIMULATED / ASSUMED |
| `supply_dependency` | sku_id, from_node, to_node, share (0–1) | SIMULATED |
| `batch_master` | batch_id, sku_id, gtin, lot, mfg_date, expiry_date, received_date, unit_cost_aed, storage_class | SIMULATED (GS1-style) |
| `inventory_ledger` (daily) | date, site_id, sku_id, batch_id, available, reserved, quarantined, in_transit, near_expiry_flag | SIMULATED |
| `demand` | date, site_id, sku_id, requested, fulfilled, unmet, μ_ref | SIMULATED |
| `purchase_order` | po_id, date_placed, supplier_node, sku_id, qty, promised_date, actual_arrival, received_qty, type {routine, expedite, spot}, status {open, confirmed, past_due, cancelled, deferred, received}, cancellable_until, cancel_fee_aed, counted_in_IP (bool) | SIMULATED |
| `internal_requisition` | req_id, date, hospital, sku_id, qty, inflation_factor | SIMULATED |
| `transfer_order` | transfer_id, date, origin, destination, batch_id, qty, transit_days, arrival, cost_aed, cold (bool), approval {auto, required, approved, rejected}, purpose {prevent_stockout, avoid_expiry} | SIMULATED |
| `quarantine_event` | batch_id, site_id, start, end, reason {receipt, recall, cold_breach, return}, outcome {released, destroyed} | SIMULATED |
| `disruption_event` | event_id, scenario_id, type, affected_node, onset, duration, capacity_factor, lead_time_mult, notice_date, notice_type {foreseeable_90d, emergent_48h, none} | SIMULATED, anchored to §11 |
| `decision_log` | decision_id, date, trigger, evidence_refs, proposed_action, constraints_checked, approval_status, actor {rule, planner_sim, governance_sim} | SIMULATED |
| `policy_params` | policy_id, sku_id, z, extra_cover_days, R, budget_aed, floors {E0, E1, H-min} | ASSUMED |
| `evidence_register` | source_id, title, url, publisher, publication_date, extraction_date, licence, provenance_label | REAL |
| `metrics_daily` | rep, scenario, policy, date, site, sku, issued, unmet, expired_units, expired_aed, inv_value_aed, near_expiry_receipts | SIMULATED |

Every field carries one of REAL / DERIVED / ASSUMED / SIMULATED / UNAVAILABLE.

---

## 9. Mathematical methodology

### 9.1 Indices and units

Sites s ∈ {E0 agents a, E1 central W, E2 hospitals H1…H6}; SKU i; batch b; day t (integer); upstream node n.

Quantities are in dispensing units; money in AED; time in days.

### 9.2 Batch state and accounting

Batch record: (i, b, s, q, e_b, state), with state ∈ {available, reserved, quarantine, in_transit, expired, destroyed}. Near-expiry is a flag: e_b − t ≤ 90.

**Daily conservation (per s, i):**
I_end = I_start + Receipts + TransfersIn − Issues − TransfersOut − Expired − Destroyed.

Stock is counted in exactly one state and one location. In-transit stock is owned by the sender until arrival.

**Expiry convention [FACT]:** a batch is issuable only while t < e_b.

### 9.3 Daily event order (identical for all policies)

1. **Expire:** batches with e_b ≤ t → expired; write-off = q × unit cost.
2. **Flag** near-expiry batches.
3. **Arrivals:** agent → W receipts enter quarantine for Q_r days; check the import rule at E0 receipt (f ≥ 2/3); W → H and H → H shipments arrive.
4. **Quarantine resolution:** release batches; apply recall and quality outcomes.
5. **Demand and FEFO issue** at hospitals; record unmet demand (lost to the network, not backordered).
6. **Information update:** supplier notices whose notice date ≤ t become visible (§9.8).
7. **Hospital review** (every R_h days): requisitions to W.
8. **W allocation** (§9.10).
9. **Lateral transfer planning** (P2+, §9.9).
10. **W replenishment** to agents, including cancellation and deferral decisions (§11.3).
11. **Upstream update:** node failures and recoveries; agent production receipts; agent stock depletion by the network and by unmodelled market demand.
12. **Record metrics.**

### 9.4 Demand and lead time [ASSUMPTION]

- **Demand:** D_{s,i,t} ~ Negative Binomial(mean μ_{s,i} · season_t, dispersion k_i).
- **Agent → W lead time:** L ~ shifted lognormal(L_0, median L_m, σ_L). Under corridor disruption, L is multiplied by m_route.

### 9.5 Expiry-aware replenishment

Inventory position:

  **IP = OH_eligible + OO_counted − BO**

- OH_eligible = available + quarantined (excluding near-expiry stock that will expire before projected use; see §9.6).
- OO_counted = open orders flagged `counted_in_IP`.
- BO = backorders, if any.

Base target:
- σ²_{L+R} = (L̄ + R) σ²_D + μ²_D σ²_L
- S_base = μ_D (L̄ + R) + z σ_{L+R}

Shelf-life cap:
- S_cap = μ_D · U
- U = remaining usable days on arrival at W = ⌊f · SL⌋ − (age at E0 dispatch) − τ_in − Q_r − 90

Order:
- Q_raw = max(0, min(S, S_cap) − IP)
- Final order respects MOQ, pack multiples and E1 storage capacity: Q = roundup_pack(max(MOQ, Q_raw)) if Q_raw > 0, else 0; truncated to free capacity.

**Worked example [DERIVED; checked in code].** Inputs: μ_D = 40/day, σ_D = 12, L̄ = 21, σ_L = 7, R = 7, z = 1.881 (97% cycle service level).
- σ_{L+R} = √(28·144 + 1,600·49) = √82,432 ≈ 287.1
- S_base ≈ 1,120 + 540 = **1,660 units**
- Shelf-life cap with SL = 730, f = 2/3, age at dispatch 0: U = 486 − 10 − 90 = 386 days → S_cap = 15,440 units

The cap doesn't bind for P0. It binds for large buffers on short-shelf-life SKUs, and for stock aged at E0 (§7).

### 9.6 Expiry Exposure Engine

For SKU i at site s, with batches sorted by expiry (FEFO), compute cumulative expected consumption before each batch's usable end (e_b − NE for planning, or e_b for hard expiry).

  **Exposure_b = max(0, q_b − max(0, μ_s · (e_b − t) − Σ_{b′ earlier} q_{b′}))**

Exposure accounts for earlier-expiring batches that are consumed first. Under uncertainty the engine uses the demand distribution: expected exposure = E[max(0, q_b − (D_{t:e_b} − Q_earlier)⁺)] by simulation or quantiles.

**Deterministic example (illustrative).**
- Single batch: 120 units, 5 usable days, 15/day → expected consumption 75; exposure 45; write-off AED 1,125 at AED 25 per unit; utilisation 62.5%.
- Same batch behind an earlier batch of 30 units: consumption available to the batch = 75 − 30 = 45; exposure **75**.

### 9.7 Correlated disruptions and multi-level concentration

**Dependency graph per SKU:** agent → MAH → manufacturer → facility → API source, plus a route (corridor) node for each inbound lane.
- Each node is up or down: daily failure probability λ_n; down-duration from the scenario distribution; post-recovery capacity ramps linearly over ρ_n days.
- **Common-mode rule:** a node failure removes supply from every agent that depends on it.
- **Agent shipping condition:** an agent ships if (its logistics node is up) ∧ (its stock > 0 ∨ ≥1 upstream facility is up through a route that is up).

**Concentration, reported separately at each level ℓ ∈ {agent, manufacturer, facility, API, route}:**
- HHI_ℓ = Σ_j s_j² and N_eff,ℓ = 1 / HHI_ℓ
- **Independence score** = min_ℓ N_eff,ℓ: the narrowest level, not a weighted blend.

**Example [DERIVED]:**
- Two agents at 50/50 → agent N_eff = 2.0.
- Both supplied by one facility → facility N_eff = 1.0.
- API from two sources at 70/30 → API N_eff ≈ 1.72.
- **Independence = 1.0:** agent diversification adds no protection against a facility outage.

### 9.8 Information availability and notice lag

A disruption has onset t₀ and notice date t_n:
- **Foreseeable constraint:** t_n = t₀ − 90 (DoH 4.4.3.1). The network learns of it at t_n plus an internal lag.
- **Emergent constraint:** t_n = t₀ + 2 days (4.4.3.2).
- **Monthly status updates** refresh duration estimates (4.4.3.3).

The ratio of foreseeable to emergent events is an ASSUMPTION (A15). No policy sees an event before its notice date (invariant §15.2).

### 9.9 Constrained lateral transfers (P2+)

**Transfer quantity:**

  **Q_transfer ≤ min(E_donor, N_recipient, B_eligible)**

where:
- E_donor = donor excess after protecting its own reserve: I_d − (μ_d · (L_d + R_d) + SS_d), or, for expiry-driven transfers, the donor's projected exposure from §9.6.
- N_recipient = recipient need net of incoming stock: max(0, S_r − IP_r).
- B_eligible = released (not quarantined) quantity of batch b that satisfies all feasibility conditions:
  1. the recipient's formulary includes the exact presentation;
  2. the SKU is not controlled or semi-controlled;
  3. storage class is compatible and cold transport is available for 2–8 °C products;
  4. remaining usable life after transit: μ_r · (e_b − t − τ − m) ≥ quantity, with margin m;
  5. daily capacity K and cost c_fix + c_unit · x (+ cold surcharge);
  6. an approval rule (auto under threshold; governance approval above it, or for near-expiry stock; LD-U010);
  7. batch, quantity and destination recorded.

**Two purposes, tracked separately:** *prevent stockout* versus *avoid expiry*. They can conflict. A transfer to avoid expiry must not push the donor below its reserve, and a transfer to prevent a stockout must not send stock the recipient cannot use before expiry.

**Ranking:** (expected unmet demand avoided + expected expiry avoided) per AED, greedy until K is reached.

**Worked example [DERIVED].** Batch with 75 days left. Donor holds 500 and uses 4/day, so its projected exposure is 500 − 300 = 200. Recipient uses 12/day; τ = 1, m = 30 → it can use 12 · 44 = 528 ≥ 200.
- **Transfer 200** (purpose: avoid expiry).
- With m = 60: 12 · 14 = 168 < 200, so transfer ≤ 168.

This batch is inside the 90-day near-expiry window, so the approval gate applies.

### 9.10 Central warehouse allocation under scarcity

When available A < Σ r_h, the product compares four rules. **It never decides for individual patients.**

| Rule | Definition | Limitation |
|---|---|---|
| First come, first served | Fulfil in request order | Favours frequent orderers |
| Proportional | a_h = A · r_h / Σ r | Ignores local cover |
| Cover equalisation (water-filling) | Find c* such that Σ_h min(r_h, max(0, c* μ_h − I_h)) = A | Ignores clinical differences |
| Constrained priority | Minimum reserves for PP-1 SKUs at each site, then cover equalisation | Requires governance approval |

**Worked example [DERIVED; checked].** A = 600. H1: μ 50, on-hand 100, request 500. H2: μ 30, on-hand 300, request 200. H3: μ 20, on-hand 20, request 250.
- Proportional → 316 / 126 / 158, giving cover of 8.3 / 14.2 / 8.9 days.
- Water-filling → c* ≈ 10.2, allocations 410 / 6 / 184, giving **10.2 days at every site**.

### 9.11 Quarantine and recovery

- **Receipt quarantine:** Q_r ~ U[1, 5] days (ASSUMPTION). Counts in OH_eligible, never issued.
- **Recall or quality hold:** batch moves to quarantine; destroyed with probability p_d, otherwise released after Q_h days.
- **Cold-chain breach:** immediate quarantine of affected 2–8 °C batches at that site.
- **Upstream recovery:** capacity_t = cap₀ · min(1, (t − t_up) / ρ).

---

## 10. Assumptions register

| ID | Parameter | Base | Range | Justification | Professional review |
|---|---|---|---|---|---|
| A1 | Network size | 1 W + 6 H, 150 SKUs (prototype 3 H, 20–30) | 100–200 SKUs | Tractable; resembles a GPO-style store | — |
| A2 | Total shelf life | 730 d | 365–1,095 d | Typical generic range; product-specific | **Yes** |
| A3 | Remaining fraction at import f | 2/3 (regulatory minimum) | 2/3–0.9 | MoHAP/EDE rule; real receipts often fresher | Yes |
| A4 | Near-expiry window | 90 d | — | DoH 2.16 (FACT) | — |
| A5 | Receipt quarantine | 3 d | 1–5 d | Verification required; duration not set | **Yes** |
| A6 | Agent → W lead time | median 14 d | 3–45 d | Local stock vs import replenishment | **Yes** |
| A7 | Hospital review period | 7 d | 1–7 d | Weekly requisition common | Yes |
| A8 | Demand dispersion k | 5 | 1–20 | Smooth to erratic | — |
| A9 | Effective E0 floor | 180 d of market demand | 0 / 90 / 180 d | Circular 58 (FACT minimum); compliance unknown | **Yes** |
| A10 | Network share of Abu Dhabi market α_share | 30% | 10–60% | Unknown | Yes |
| A11 | Transfer time / cost | 1 d; AED 150 + 0.5 per unit | 0.5–2 d; AED 50–500 | No public tariff | Yes |
| A12 | Holding (opportunity) rate | 10%/yr | 6–15% | Cost-of-capital proxy; reported separately | — |
| A13 | Spot / emergency premium | +40% | +10% to +200% | No UAE data | **Yes** |
| A14 | Controlled drugs never transferred | yes | — | Dubai rule; conservative for Abu Dhabi | **Yes** |
| A15 | Share of disruptions that are foreseeable (90-d notice) | 30% | 0–70% | DoH 4.4.3 exists; compliance unknown | Yes |
| A16 | Qualification time for an independent source | 120 d | 60–365 d | Registration variation | **Yes** |
| A17 | E1 subject to Circular 58 | no | no / yes | Applicability unclear | **Yes** |
| A18 | Hospital floor H-min | off | off / 90 d for PP-1 | DoH KPI 5.3.1.1 interpretation | **Yes** |
| A19 | Hospital requisition inflation during a shortage notice | 1.3× | 1.0–2.0× | Behavioural; no data | Yes |
| A20 | Cancellation window / fee | until shipment; 5% | none to full flexibility | Contract-specific | Yes |
| A21 | Past-due order write-down rule (stuck orders dropped from IP) | after 30 d past due | never / 14–60 d | Planner behaviour | Yes |
| A22 | Background node failure λ | scenario-specific | — | Not estimable from public data (§4.6) | — |
| A23 | ESN days-of-cover trigger | 21 d (PP-1), 14 d (others) | 7–45 d | DoH requires a trigger without a value | Yes |

---

## 11. Scenario specification

### 11.1 Scenario families

| ID | Family | Mechanism | Evidence anchor | Duration / magnitude [DERIVED ranges] |
|---|---|---|---|---|
| S0 | Normal operations | Background λ only | — | — |
| S1 | Manufacturing outage | Facility node down; may serve several agents | Baxter North Cove | 90–180 d |
| S2 | Quality hold | Facility down + quarantine of in-network batches from it | Intas | 180–365 d; p_d 0.3–1.0 |
| S3 | Import-corridor disruption | Route node: L × 2–4; cold capacity −50% to −80% | Gulf 2026 | 60–120 d |
| S4 | Demand surge | μ × 1.5 at selected hospitals | Antibiotic shortages 2022–23 | 30–90 d |
| S5 | **Short-dated deliveries** | Receipts at W with remaining fraction at the import minimum *and* upstream ageing (§7) | Regulatory threshold + FEFO | f = 2/3; E0 age 60–180 d |
| S6 | **Recovery oversupply** | §11.3 | Behavioural, after any of S1–S3 | — |
| S7 | Compound | S3 followed by S1 on one PP-1 SKU | Plausible 2026 overlap | as components |

### 11.2 Notice treatment

Each event draws a notice type (foreseeable 90-day, emergent 48-hour, or none) per A15.

### 11.3 Recovery oversupply (expanded)

**Mechanisms that can create oversupply after supply resumes:**
1. **Backlogged agent orders** fulfilled together when capacity returns, possibly ramped (§9.11).
2. **Emergency procurement not netted against stuck orders.** If the past-due rule (A21) removes stuck orders from IP, the planner places spot or expedite orders. When the stuck orders later arrive, both land.
3. **Parallel ordering** from several agents (P3) or independent sources (P4), placed during the disruption.
4. **Hospital over-requisitioning** (A19) during the notice period. Hospital stock stays elevated after recovery.
5. **Demand normalising** below the surge level used to size emergency orders.

**Mitigation levers (policy variants):**
- **Cancellation:** open orders cancellable until shipment for a fee (A20).
- **Deferral:** reschedule promised dates outwards within a window.
- **Netting rule:** stuck orders stay counted in IP (no write-down).
- **Recovery cap:** when an event ends, cap total IP at S + recovery allowance and defer the rest.

**Metrics:**
- peak IP / S;
- **excess-cover days** above target after recovery;
- expiry write-off on batches received within 90 days after recovery (the "recovery window");
- days to return to target;
- cancellation and deferral fees;
- emergency premium paid.

**Worked example [DERIVED; illustrative].** S = 1,660; μ = 40/day.
- During a 60-day outage, two orders (1,000 + 800) are stuck. After 30 days past due they are dropped from IP and a spot order of 1,500 is placed.
- On recovery all three arrive: on-hand 3,300 = 1.99 × S = 82.5 days of cover.
- For SL = 365, f = 2/3 and 90 days of E0 ageing: remaining at receipt = 243 − 90 = 153 d; usable U = 153 − 10 − 90 = 53 d.
- Expected exposure ≈ 3,300 − 40 · 53 = **1,180 units**.
- Under the netting rule (stuck orders kept in IP), no spot order is placed, and the 1,800 arriving units give 45 days of cover, inside U: exposure ≈ 0.

The same event produces a large or negligible expiry loss depending on an ordering rule. That is the analytical point of S6.

---

## 12. Policy comparison specification

### 12.1 Shared controls and information parity (all policies, including P0)

Every policy shares:
- FEFO issuing;
- expiry rejection;
- the import shelf-life rule;
- receipt quarantine;
- the near-expiry flag;
- the shelf-life cap;
- MOQ, pack and capacity constraints;
- the same 28-day rolling forecast with seasonal index;
- the same notice timing (§9.8);
- the same netting rule, unless the netting rule is the factor under test.

No policy has foresight. A deliberately weak baseline is prohibited.

### 12.2 Policies

| Policy | Definition |
|---|---|
| **P0: Competent baseline** | Order-up-to (§9.5) with z = 1.881 for all SKUs; proportional allocation; one expedite order on notice |
| **P1: Resilient buffers** | P0 + extra cover E_i for PP-1/PP-2, scaled by independence score, E_i = min(E_tier, U − S_base/μ); total extra value ≤ budget B |
| **P2: Network redistribution** | P1 + cover-equalisation allocation + constrained lateral transfers (§9.9) |
| **P3: Agent diversification** | P2 + a second authorised agent sharing the *same* upstream (protects against agent-level failure only) |
| **P4: Independent sourcing** | P2 + a qualified independent facility and API source; price premium; qualification time A16; only where assumed available |

### 12.3 Ablations

- **Full factorial:** Buffer {off, on} × Redistribution {off, on} × Sourcing {single, +agent, +independent} = **12 cells**, under each scenario S0–S7.
- **Single-intervention runs:**
  - buffer only;
  - redistribution only;
  - agent diversification only;
  - independent sourcing only;
  - combined.
- **Budget-matched:** P1 receives the AED that P4 spends on premiums.
- **Recovery variants (S6):** netting rule {write-down after 30 d, never write down} × cancellation {none, allowed} × deferral {none, allowed}.
- **Regulatory variants (§7):** E0 floor × E1 applicability × H-min.

### 12.4 Required negative findings

Results must be published even when an advanced policy loses. Cases the results tables must surface wherever they arise:
- redistribution under long transfer times;
- independent sourcing under low disruption risk;
- buffers that add waste without availability gain.

---

## 13. Product experience (retained concepts; no new modules)

Four chapters plus a methodology and evidence section. Chapter names are suggestions, not final branding.

| Chapter | Contents | Purpose |
|---|---|---|
| I. The Anatomy of a Shortage | Evidence, case library, UAE regulatory model, segmentation | Problem and data credibility |
| II. The Inventory Ward | Expiry Clock, usable-inventory gap, Hidden Dependency Atlas, Resilience Paradox panel | Diagnose vulnerability |
| III. The Shock Lab | Scenario replay, policy comparison, Last Dose Countdown, availability–expiry–capital frontier | Evaluate policies |
| IV. The Availability Desk | Exceptions, Decision Window, feasible options, constraints, simulated approvals | Planner decisions |

### 13.1 The Last Dose Countdown

- **What it shows:** projected depletion of *usable* network or site inventory as a **range with a probability of depletion** by day, from simulated demand and arrival uncertainty.
- **Never** a single exact date and never patient doses. Each visual unit is labelled as a number of inventory units.
- **Inputs:** §9.5–9.6 and §9.8.
- **Tone:** urgent, not sensational.

### 13.2 Hidden Dependency Atlas

Graph of agent → manufacturer → facility → API → route. Selecting a node highlights every exposed SKU and agent. HHI and N_eff are shown **separately per level**, with the independence score defined as the minimum. No blended score.

### 13.3 Expiry Clock

Batches arranged by expiry date. Selecting a batch shows:
- remaining usable life;
- expected consumption before expiry;
- exposure and write-off value;
- eligible recipients;
- transfer feasibility (§9.9).

### 13.4 Usable-inventory gap

Physical stock versus projected locally usable stock, split into usable, projected expiry exposure, quarantined and reserved (mutually exclusive). This is a defined gap, not a proprietary index.

### 13.5 Decision Window and Availability Desk

- **Decision Window:** for each exception, projected depletion range against the lead times of feasible actions (routine order, expedite, transfer, cancellation or deferral when oversupplied), filtered by quantity, approval and shelf-life constraints.
- **Availability Desk:** prioritised exceptions with evidence references, options, constraints and approval boundaries. Allocation-rule changes and substitution are always marked as requiring governance approval.

### 13.6 Clinical Elegance (approved identity)

**Palette:**
- Burgundy #7A2140
- Clinical ivory #FFF8FA
- Powder rose #F1DCE3
- Muted rose #B65D78
- Deep plum #3D2931
- Berry #8C3552

**Type:** Cormorant Garamond (editorial headlines, section introductions); Manrope (interface, body, tabular numerals for data); IBM Plex Mono (technical annotations).

**WCAG contrast check on ivory [DERIVED; computed]:**

| Colour on ivory #FFF8FA | Contrast ratio | Normal text (4.5:1) | Large text / graphics (3:1) |
|---|---|---|---|
| Deep plum | 12.86 | Pass | Pass |
| Burgundy | 9.47 | Pass | Pass |
| Berry | 7.30 | Pass | Pass |
| Muted rose | 4.16 | **Fail** | Pass |
| Powder rose | 1.25 | Fail | Fail (background only) |

Additional pairs: burgundy on powder rose 7.59; muted rose on powder rose 3.33.

**Rules [REC]:**
- Muted rose is for large text, rules and chart fills only.
- Severity is never encoded by colour alone; add icons or labels.
- Semantic warning colours may be added where accessibility requires.
- Test keyboard navigation, responsive layouts and reduced-motion preferences.

**Avoid:** neon, navy dashboards, gradient KPI cards, glassmorphism, cartoon clinicians, glowing AI imagery, emotionally manipulative medical imagery.

### 13.7 Intelligence placement

| Capability | Method |
|---|---|
| Inventory and expiry | Deterministic accounting, FEFO |
| Duration analysis | Kaplan–Meier only if Canadian data supports it |
| Replenishment | Inventory policies |
| Dependencies | Graph analysis, per-level HHI |
| Redistribution | Constrained heuristic or OR-Tools experiment |
| Early warning | Explainable rules (days-of-cover triggers, notice events) |
| Optional ML experiment | Does a learned risk ranking beat historical-frequency rules? Judged on precision@K, recall, lead time, missed events and review workload |
| Clinical substitution, exceptional allocation | Human governance only |

No chatbot.

### 13.8 Technical architecture [REC]

- **Data and simulation:** Python, pandas, NumPy, DuckDB/SQL, Parquet; SciPy / lifelines where justified; OR-Tools optional.
- **Tests:** pytest.
- **Results:** precomputed and exported as JSON.
- **Front end:** static HTML/TypeScript with D3/SVG on GitHub Pages; lightweight client-side calculations only.

---

## 14. Financial and operational metrics

| Metric | Definition | Unit |
|---|---|---|
| Unit fill rate | Σ fulfilled / Σ requested (hospital level; network and per site) | % |
| **Worst-site availability** | min over hospitals of the site fill rate over the evaluation window (also reported for PP-1 SKUs only) | % |
| Stockout site-SKU-days | count of (s, i, t) with unmet_{s,i,t} > 0 | days |
| Uncovered demand-day equivalents | Σ unmet_{s,i,t} / μ_{s,i}, computed per site-SKU before aggregation; SKUs with μ < 0.1/day reported separately as unmet units | days of normal demand |
| Expiry write-off | Σ expired units × batch acquisition cost (E1 + E2; E0 reported separately as agent loss) | AED |
| Near-expiry-on-receipt rate | share of units received at E1/E2 with e_b − t ≤ 90 | % |
| Average inventory value | time-average book value of E1 + E2 (available + quarantine + owned in-transit) | AED |
| Procurement expenditure | Σ paid price × qty | AED |
| Emergency procurement premium | Σ (paid − contract price) × qty for expedite/spot | AED |
| Redistribution cost | Σ c_fix + c_unit · x + cold surcharge | AED |
| Cancellation/deferral fees | Σ fees | AED |
| Supplier OTIF | orders on time and in full / eligible orders due | % |
| Service recovery time | days from onset until 7-day fill rate ≥ 98% of the pre-onset 28-day baseline for 7 consecutive days | days |
| Inventory recovery time | days until IP is within ±10% of S for all affected SKUs (catches both shortfall and oversupply) | days |
| Peak IP / S and excess-cover days | §11.3 | ratio, days |

**Separation of money [REC]:**
- **Operating cost** = expiry write-off + emergency premium + redistribution cost + fees (+ holding cost if shown).
- **Working capital** = average inventory value. A reduction is a *release of capital*, not a saving.
- The holding cost (A12) is an opportunity cost, shown separately.

**No shortage penalty, no patient-harm estimate, no monetised clinical outcome.** The optimisation framing is *minimise avoidable inventory cost subject to a declared availability target*. Medicine units are never equated with patients.

---

## 15. Validation methodology

### 15.1 Five layers

| Layer | Checks |
|---|---|
| Data | Missing values, duplicates, units, dates, completeness; provenance tags present |
| Mathematical | Manual calculations vs output (§15.3) |
| Simulation | Conservation and event ordering |
| Policy | Common random numbers; identical scenarios; information parity |
| External credibility | Literature comparison; practitioner feedback if obtained, disclosed as obtained or not obtained |

### 15.2 Invariants (asserted daily)

The simulation must never:
- create or destroy stock without a transaction;
- issue expired, quarantined or near-expiry-excluded stock contrary to rules;
- transfer more than releasable;
- count the same stock in two places;
- receive before arrival;
- allow negative stock;
- fulfil with an ineligible presentation;
- use disruption information before its notice date;
- double-count write-offs, purchases, transfers or fees;
- transfer a controlled SKU;
- accept an import with f < 2/3.

Daily reconciliation per site-SKU: begin + arrivals + inbound transfers − issues − expiries − destroyed − outbound transfers = end.

### 15.3 Manual test cases

1. FEFO: batches expiring 20 Dec (80 units), 15 Jan (30), 1 Mar (100); demand 90 → 80 + 10.
2. A batch is not issued on its expiry date.
3. Quarantined stock is counted in IP, never issued.
4. Water-filling c* ≈ 10.2 (§9.10).
5. Transfer approves 200 at m = 30, caps at 168 at m = 60 (§9.9).
6. A controlled SKU never transfers.
7. An import at f < 2/3 is rejected.
8. A facility outage stops both agents in P3, not the independent source in P4.
9. Expiry exposure with an earlier batch = 75 (§9.6).
10. Recovery example (§11.3): exposure ≈ 1,180 under write-down vs ≈ 0 under netting.
11. Resilience screen: SL 365, C_E0 180 → M = −88 (§7.3).
12. Notice: an emergent event is invisible before t₀ + 2.

### 15.4 Experimental design

- **Common random numbers,** with separate random streams for demand, lead time, node failure and quality events, so a policy's actions cannot change other draws.
- **Replications:** 200 base per scenario × policy; increase until the 95% CI half-width of the key paired difference is < 10% of its mean.
- **Uncertainty:** paired differences vs P0 with bootstrap 95% CIs.
- **Warm-up:** initialise with FEFO-consistent batch ages, including E0 ages consistent with its floor; run 180 days; confirm stationarity with Welch's moving-average plot on daily inventory value and near-expiry receipts before discarding.
- **Horizon:** 730 days after warm-up; onset randomised in days 120–420.

### 15.5 Sensitivity and failure tests

- **One-at-a-time:** A2, A3, A5, A6, A9, A10, A11, A13, A17–A21.
- **Global:** Latin-hypercube sweep with rank correlations.
- **Failure tests:** zero E0 buffer; all agents share one facility; 20% transfer failure; forecast bias +30%; notice always emergent; total oversupply (all stuck orders + spot + inflation 2.0).

Expected behaviour: visible degradation, no crash, no impossible values.

### 15.6 Items requiring professional review

1. Whether near-expiry stock may be transferred between hospitals of one group in Abu Dhabi, and the records required.
2. Whether a GPO or central store is a "supplier/distributor" under Circular 58/2026.
3. Realistic share of an agent's six-month stock available to one network.
4. Typical receipt verification and quarantine time.
5. Typical shelf-life and remaining-shelf-at-receipt profiles for generic injectables in the UAE.
6. Spot-purchase premiums during shortages.
7. Qualification time for an independent source.
8. Interpretation of the DoH KPI "% depleted stock below 3 months" for essential medicines at hospital level.
9. Typical contract cancellation and deferral terms with UAE agents.
10. Any exception to the two-thirds import rule.

---

## 16. Unresolved-issues register (classified)

Categories:
- **SIM-DEV** = blocks simulation development;
- **CALIB** = blocks empirical calibration;
- **PUBLISH** = blocks publication of numerical claims;
- **PRO-VAL** = blocks clinical or professional validation;
- **IMPL** = can be resolved during implementation.

| ID | Issue | Category | Next step |
|---|---|---|---|
| LD-U001 | Original master brief truncated after Section 5 | PUBLISH (scope completeness) | Owner supplies the full brief or confirms the truncation is intended |
| LD-U002 | Full openFDA download and de-duplication not performed | IMPL | First build task: download, de-duplicate, snapshot descriptives |
| LD-U003 | Canada current API documentation not located | CALIB | Create an account on healthproductshortages.ca; read in-site docs; pull 100 reports |
| LD-U004 | Canada onset/end field names unconfirmed | CALIB | As U003 |
| LD-U005 | Canada licence and terms unknown | CALIB, PUBLISH (raw data) | Ask Health Canada / the site operator; publish aggregates only until answered |
| LD-U006 | Canada reporting break in 2026 (new regulations) | CALIB | Break test in KM analysis |
| LD-U007 | TGA archive export unreliable; copyright restrictive | CALIB (Australia) | Exclude from v1 |
| LD-U008 | No valid incidence denominator for shortage frequency | CALIB | Use DPD join if Canada proceeds; otherwise scenario assumptions only |
| LD-U009 | Circular 58 applicability to a central healthcare warehouse | PRO-VAL | Base case off; sensitivity on; ask a practitioner |
| LD-U010 | Abu Dhabi rules for transfers of non-controlled medicines (incl. near-expiry) not found | PRO-VAL | Approval gate in model; ask a hospital pharmacist |
| LD-U011 | EDE multiple-agent mechanism details (counts, timelines, exceptions) | PRO-VAL | Obtain the EDE notice; P3 described as a hypothetical policy until then |
| LD-U012 | No UAE demand, lead-time or price data | PUBLISH | Assumptions with ranges; label every number SIMULATED |
| LD-U013 | Practitioner validation not obtained | PRO-VAL, PUBLISH | Seek a 30-minute review; disclose status |
| LD-U014 | MSD/DSV/Rafed 21 Oct 2026 announcement text not retrieved; Rafed role unconfirmed | PUBLISH (narrative only) | Re-check the WAM link; cite DSV for confirmed facts |
| LD-U015 | Exceptions to the two-thirds import rule unknown | PRO-VAL | Ask EDE or a regulatory consultant; model none |
| LD-U016 | Interpretation of DoH KPI 5.3.1.1 (3-month minimum) | PRO-VAL | H-min as scenario switch |
| LD-U017 | Supplier compliance with 90-day/48-hour notice unknown | IMPL | Parameter A15 |
| LD-U018 | Typography and palette accessibility testing | IMPL | WCAG test during build |
| LD-U019 | No published list of DoH-designated essential medicines found | PRO-VAL | Use WHO/EU reference flags, labelled |
| LD-U020 | Current vacancies and eligibility at target employers | — (career, not project) | Check LinkedIn before applying |
| LD-U021 | Cross-project visual and methodological audit | IMPL | Check no reuse of other projects' identity or engine |

**No issue is classified SIM-DEV.** Every gap affecting the engine has a declared assumption or a scenario switch.

---

## 17. Decision log and implementation readiness

### 17.1 Decision log

| ID | Decision | Status |
|---|---|---|
| LD-D001 | Pharmaceutical procurement domain | Approved (owner) |
| LD-D002 | Clinical Elegance identity | Approved (owner) |
| LD-D003 | Six-colour palette | Approved (owner); contrast rules §13.6 |
| LD-D004 | The Last Dose Countdown (uncertainty-aware, no doses) | Retained |
| LD-D005 | Separate project workspace | Mandatory |
| LD-D006 | Explicit development authorisation by owner | Mandatory |
| LD-D007 | C = product; A = evidence; B = supporting capability | Recommended |
| LD-D008 | Batch-level, multi-echelon (E0/E1/E2) daily simulation | Recommended |
| LD-D009 | Agent diversification ≠ upstream diversification (P3 vs P4) | Recommended |
| LD-D010 | Competent FEFO baseline with information parity | Recommended |
| LD-D011 | Four-chapter structure, no additional modules | Recommended |
| LD-D012 | No autonomous clinical decisions | Required safeguard |
| LD-D013 | No duration calibration from openFDA | Recommended |
| LD-D014 | Kaplan–Meier only on Canada, conditional on U003–U006 | Recommended |
| LD-D015 | Resilience Paradox as an analysis inside existing chapters, not a module | Recommended |
| LD-D016 | Recovery oversupply (S6) and short-dated deliveries (S5) added | Recommended |
| LD-D017 | Worst-site availability added to the headline metrics | Recommended |
| LD-D018 | Circular 58 base case: applies to E0 only | Recommended |
| LD-D019 | Planning Priority labels, never VEN | Required safeguard |
| LD-D020 | Staged build: prototype (3 H, 20–30 SKUs) before scale | Recommended |

### 17.2 Readiness assessment

| Checkpoint | Status |
|---|---|
| Strategic concept | Established |
| Abu Dhabi relevance | Established |
| Distinct pharmaceutical focus | Established |
| Creative direction | Established (accessibility rules added) |
| Complete master brief reviewed | **Not met** (U001) |
| Raw datasets audited | **Partially**: field-level via live inspection; bulk audit pending (U002) |
| Mathematical methodology | Specified (§9) with worked examples checked in code |
| Simulation assumptions | Declared with ranges; **not professionally validated** |
| Data licensing | openFDA confirmed (CC0); Canada unknown; TGA restricted |
| UI/UX specification | Conceptual (§13); detailed screen spec to be produced in build phase |
| Development authorised | **No: the owner's decision** |

**Recommendation [REC]:** the specification is sufficient to begin **simulation development of the prototype**, under these conditions:
1. No publication of numerical results until U012 and U013 are addressed or explicitly disclosed.
2. The Canada calibration module stays optional and is built only after U003–U005 are resolved.
3. Every screen displays provenance labels and the non-clinical disclaimer.
4. The prototype (3 hospitals, 20–30 SKUs) passes all invariants and manual tests before scaling.
5. Negative and conditional findings are reported.

**Final authorisation rests with the project owner.**

---

## 18. Contribution to The Decision Gap (hypotheses, not findings)

| Observation (from research) | Transferable hypothesis to test |
|---|---|
| High ROC-AUC with very low PR-AUC (Khan et al. 2026) | Predictive accuracy ≠ decision usefulness |
| Two agents can share one facility | More apparent options ≠ less systemic risk |
| Large stock can hide expiry exposure; upstream floors can age stock (§7) | More inventory ≠ more resilience, conditionally |
| A shortage can be predicted after the Decision Window closes | Timeliness matters as much as prediction |
| Redistribution can create donor-side vulnerability | Local fixes can worsen system outcomes |
| Emergency buying can turn into recovery oversupply | Decisions during a crisis carry costs after it |
| Clinical governance bounds operational recommendations | Human authority remains necessary |

None of these may be presented as a finding of The Last Dose until tested.

---

## 19. Sources

**Regulatory and official (UAE):**
- DoH Abu Dhabi, Standard for Ensuring Continuous Drug Supply, Storage, Distribution and Therapeutic Governance, DoH/ST/HLS/ECDSSDTG/V2/2025 — https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx
- DoH Circular 58/2026 — https://www.doh.gov.ae/-/media/Feature/Resources/Circulars/2026/58--2026.ashx
- MoHAP, Issue of Permit to Import Medicines from a Local Agent — https://mohap.gov.ae/en/services/issue-of-permit-to-import-medicines-from-a-local-agent
- DHA, Transfer of CD and SCD policy — https://www.dha.gov.ae/uploads/112021/dd14532f-a0cf-4cf7-a278-4dd2c5021d66.pdf
- DoH, Abu Dhabi launches regional vaccine distribution hub (21 Jul 2025) — https://www.doh.gov.ae/en/news/abu-dhabi-launches-operations-at-its-regional-vaccine-distribution-hub-
- Abu Dhabi Media Office, GSK hub receives first shipments — https://www.mediaoffice.abudhabi/en/health/gsk-regional-vaccine-distribution-hub-in-abu-dhabi-receives-first-shipments/
- DoH–MSD collaboration (25 Jun 2026) — https://www.doh.gov.ae/en/news/doh-announces-partnership-with-msd-to-advance-operational-excellence-
- WAM, DoH partnership with MSD, DSV and Rafed (USER-SUPPLIED; not rendered) — https://www.wam.ae/en/article/c2us54f-doh-leads-strategic-partnership-with-msd-dsv-and
- DSV newsroom, Abu Dhabi pharmaceutical hub — https://www.dsv.com/en-ae/about-dsv/press/news/dsv-msd-pharmaceutical-logistics-hub-abu-dhabi-2946174
- The National, EDE multiple-agent rule (26 Feb 2026) — https://www.thenationalnews.com/news/uae/2026/02/26/uaes-drug-monopoly-rules-bring-promise-of-cheaper-health-care
- Al Tamimi, Medical Products Law No. 38 of 2024 overview — https://turtl.tamimi.com/story/law-update-issue-376-transport-and-insurance-focus/page/6
- Chambers Life Sciences 2026, UAE — https://gpg-pdf.chambers.com/life-sciences-2026/374/

**Datasets:**
- openFDA Drug Shortages API, field reference and terms — https://open.fda.gov/apis/drug/drugshortages ; https://open.fda.gov/fields/drugshortages_reference.pdf ; https://open.fda.gov/terms/
- Health Canada DEL Bulletin 193, New website for health product shortages — https://www.canada.ca/en/health-canada/services/drugs-health-products/compliance-enforcement/establishment-licences/drug-establishment-licensing-bulletin/new-website-health-product-shortages.html
- Health Product Shortages Canada — https://healthproductshortages.ca ; legacy API notes https://dev02.healthproductshortages.ca/blog/52
- Canada Gazette SOR/2016-139 — https://gazette.gc.ca/rp-pr/p2/2016/2016-06-29/html/sor-dors139-eng.php
- TGA Medicine Shortage Reports Database and copyright — https://www.tga.gov.au/node/282887 ; https://www.tga.gov.au/about-us/using-our-website/copyright
- EMA Union list of critical medicines — https://www.ema.europa.eu/sk/node/253189
- WHO Model Lists of Essential Medicines — https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines/essential-medicines-lists

**Research and statistics:**
- ASHP Drug Shortages Statistics — https://www.ashp.org/Drug-Shortages/Shortage-Resources/Drug-Shortages-Statistics
- Becker's, ASHP Q3 2026 report — https://www.beckershospitalreview.com/pharmacy/cancer-drug-shortages-worsen-7-notes-from-ashps-q3-report/
- OECD, Securing Medical Supply Chains in a Post-Pandemic World (2024) — https://www.oecd.org/en/publications/securing-medical-supply-chains-in-a-post-pandemic-world_119c59d9-en
- Think Global Health, Iran war and pharmaceutical supply chains (Mar 2026) — https://www.thinkglobalhealth.org/article/where-the-iran-war-could-disrupt-pharmaceutical-supply-chains
- Alanazi et al. 2024, *Risk Management and Healthcare Policy* — https://www.dovepress.com/reducing-pharmaceutical-and-non-pharmaceutical-inventory-waste-in-tert-peer-reviewed-fulltext-article-RMHP
- Lateral transshipment, IISE THSE 2023 — https://informahealthcare.com/doi/abs/10.1080/24725579.2023.2264867
- Medicine redistribution, BMC HSR 2023 — https://link.springer.com/article/10.1186/s12913-023-10096-4
- Khan et al. 2026 (summary) — https://bioengineer.org/?p=457279
- Pall et al. 2023 — https://link.springer.com/article/10.1007/s10729-022-09627-y

---
*End of document. Prepared by Claude (AI) from desk research and calculation. Not reviewed by a pharmacist, regulator or supply-chain practitioner.*
