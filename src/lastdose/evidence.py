"""Published evidence used in Chapter I. Labels follow the specification: FACT (verified
primary/official), FACT-SECONDARY, USER-SUPPLIED, DERIVED. These are REAL published figures
about the world, never about the fictional network."""

US_SHORTAGES = {
    "title": "Active US drug shortages (ASHP / University of Utah) - selected observations",
    "note": "Selected reporting points, not a continuous series. US statistics are context only and are never evidence of the shortage rate in Abu Dhabi. ASHP and FDA counts use different definitions.",
    "points": [
        {"period": "Q1 2024", "value": 323, "note": "record high"},
        {"period": "End 2025", "value": 216},
        {"period": "Q1 2026", "value": 223},
        {"period": "Q2 2026", "value": 227, "note": "third consecutive quarterly increase"},
        {"period": "Q3 2026", "value": 225, "note": "slight decrease from Q2; chemotherapy shortages rose"},
    ],
    "source": "https://www.ashp.org/Drug-Shortages/Shortage-Resources/Drug-Shortages-Statistics",
    "label": "FACT",
}

CASES = [
    {"id": "intas", "title": "Intas cisplatin/carboplatin", "when": "FDA inspection Nov 2022; shortage 2023",
     "what": "Data-integrity failures at a plant supplying over half of US generic cisplatin and carboplatin; plant stopped; FDA allowed temporary imports.",
     "mechanism": "Quality shutdown + batch quarantine (S2)", "label": "FACT",
     "source": "https://kffhealthnews.org/news/article/drugmakers-are-abandoning-cheap-generics-and-now-us-cancer-patients-cant-get-meds/"},
    {"id": "baxter", "title": "Baxter North Cove", "when": "Hurricane Helene, late Sept 2024; allocations into 2025",
     "what": "Flooding shut a plant supplying about 60% of US IV solutions.",
     "mechanism": "Single-site outage of a dominant supplier (S1)", "label": "FACT",
     "source": "https://www.nbcnews.com/health/health-news/hospitals-take-steps-conserve-iv-fluid-supply-helene-strikes-critical-rcna173861"},
    {"id": "chemo2026", "title": "2026 generic chemotherapy shortage", "when": "Spring 2026, ongoing",
     "what": "Ifosfamide quality problems, flooding at a Pfizer plant in India, shipping delays and discontinuations; one maker expects disruption into 2028.",
     "mechanism": "Prolonged outage and allocation", "label": "FACT",
     "source": "https://www.beckershospitalreview.com/pharmacy/the-2026-chemo-shortage-a-timeline/"},
    {"id": "gulf2026", "title": "Gulf logistics shock", "when": "From 28 Feb 2026; temporary ceasefire around June 2026",
     "what": "Hormuz commercial traffic about 90% below normal by mid-March; Gulf air-cargo capacity down 79% in the first days. Logistics figures, not shortage rates.",
     "mechanism": "Import-corridor disruption with cold-chain penalty (S3)", "label": "FACT",
     "source": "https://www.thinkglobalhealth.org/article/where-the-iran-war-could-disrupt-pharmaceutical-supply-chains"},
    {"id": "antibiotics", "title": "European antibiotic shortages", "when": "2022-23",
     "what": "79% of 29 European pharmacist organisations reported anti-infective shortages.",
     "mechanism": "Demand surge (S4)", "label": "FACT",
     "source": "https://www.who.int/news/item/11-12-2024-new-report-addresses-antibiotic-shortages-in-low--and-middle-income-countries"},
]

REGULATORY = [
    {"rule": "Remaining shelf life at import >= two-thirds of total", "scope": "E0 receipt", "status": "FACT",
     "model": "Imports below 2/3 rejected; exceptions not modelled (unconfirmed)",
     "source": "https://mohap.gov.ae/en/services/issue-of-permit-to-import-medicines-from-a-local-agent"},
    {"rule": "Near-expiry = 3 months before expiry; segregate", "scope": "Facilities", "status": "FACT",
     "model": "90-day flag; never treated as expired",
     "source": "https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx"},
    {"rule": "FEFO issuing", "scope": "Facilities", "status": "FACT", "model": "All policies",
     "source": "https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx"},
    {"rule": "Suppliers notify DoH >=90 days ahead (foreseeable), 48 h (emergent), monthly updates", "scope": "Suppliers",
     "status": "FACT", "model": "Notice timing; planner learns after an ASSUMED internal lag",
     "source": "https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx"},
    {"rule": "Agents/suppliers/distributors hold >= six months of registered products (Abu Dhabi market demand)",
     "scope": "E0", "status": "FACT", "model": "180-day approximation at E0; 0/90 days are analytical counterfactuals",
     "source": "https://www.doh.gov.ae/-/media/Feature/Resources/Circulars/2026/58--2026.ashx"},
    {"rule": "KPI: % depleted stock below 3 months for DoH-designated essential medicines", "scope": "Facilities",
     "status": "FACT (interpretation UNRESOLVED)", "model": "Optional hospital floor H-min using PP-1 as proxy",
     "source": "https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx"},
    {"rule": "More than one authorised agent per medical product (EDE, Feb 2026)", "scope": "Agents",
     "status": "FACT (details limited)", "model": "P3: second agent sharing the same upstream",
     "source": "https://www.thenationalnews.com/news/uae/2026/02/26/uaes-drug-monopoly-rules-bring-promise-of-cheaper-health-care"},
    {"rule": "No transfer of controlled/semi-controlled drugs between facilities", "scope": "Dubai (DHA)",
     "status": "FACT (Dubai only)", "model": "Controlled SKUs never transferred (conservative)",
     "source": "https://www.dha.gov.ae/uploads/112021/dd14532f-a0cf-4cf7-a278-4dd2c5021d66.pdf"},
    {"rule": "Tatmeen national track-and-trace", "scope": "Supply chain", "status": "FACT",
     "model": "GS1-style batch fields only; no integration claimed",
     "source": "https://process.honeywell.com/content/dam/forge/en/documents/distribution-centers-documents/Honeywell_ACT%20_%20Pharma_FAQs.pdf"},
]

INDUSTRY = [
    {"name": "Rafed (PureHealth)", "status": "Operating GPO", "label": "FACT",
     "text": "Group purchasing: sourcing, contracting, procurement ordering, warehousing and distribution."},
    {"name": "GSK regional vaccine distribution hub, KEZAD", "status": "Operational (first shipments July 2025)", "label": "FACT",
     "text": "Operated by Rafed; developed with DoH, ADIO, GSK, AD Ports, Etihad Cargo and KEZAD Group."},
    {"name": "MSD regional pharmaceutical logistics hub, KEZAD", "status": "Planned - operations expected January 2027", "label": "FACT / USER-SUPPLIED",
     "text": "DSV to manage logistics for the UAE and 10+ Middle East and Africa markets (DSV newsroom). Rafed's role per a 21 Oct 2026 announcement could not be independently retrieved."},
    {"name": "GMSC (Mubadala Bio) - M42", "status": "Outsourcing agreement, May 2026", "label": "FACT",
     "text": "Integrated medical supply chain across M42's healthcare network."},
    {"name": "PureHealth / M42 / Mubadala Bio", "status": "Context", "label": "FACT",
     "text": "Abu Dhabi healthcare and life-sciences groups. None supplied data to or endorsed this project."},
]

SOURCES = [
    ("DoH Abu Dhabi medicines standard DoH/ST/HLS/ECDSSDTG/V2/2025", "https://www.doh.gov.ae/-/media/A48AF139A647407FA5BAE018A1D81E46.ashx"),
    ("DoH Circular 58/2026", "https://www.doh.gov.ae/-/media/Feature/Resources/Circulars/2026/58--2026.ashx"),
    ("MoHAP import permit (two-thirds shelf life)", "https://mohap.gov.ae/en/services/issue-of-permit-to-import-medicines-from-a-local-agent"),
    ("openFDA Drug Shortages API", "https://open.fda.gov/apis/drug/drugshortages"),
    ("Health Canada DEL Bulletin 193 (platform transition 18 Jan 2026)", "https://www.canada.ca/en/health-canada/services/drugs-health-products/compliance-enforcement/establishment-licences/drug-establishment-licensing-bulletin/new-website-health-product-shortages.html"),
    ("TGA Medicine Shortage Reports Database", "https://www.tga.gov.au/node/282887"),
    ("EMA Union list of critical medicines", "https://www.ema.europa.eu/sk/node/253189"),
    ("WHO Model Lists of Essential Medicines", "https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines/essential-medicines-lists"),
    ("DSV newsroom - Abu Dhabi pharmaceutical hub", "https://www.dsv.com/en-ae/about-dsv/press/news/dsv-msd-pharmaceutical-logistics-hub-abu-dhabi-2946174"),
    ("Abu Dhabi Media Office - GSK hub first shipments", "https://www.mediaoffice.abudhabi/en/health/gsk-regional-vaccine-distribution-hub-in-abu-dhabi-receives-first-shipments/"),
    ("Alanazi et al. 2024 - zero-waste strategy incl. ABC-VEN", "https://www.dovepress.com/reducing-pharmaceutical-and-non-pharmaceutical-inventory-waste-in-tert-peer-reviewed-fulltext-article-RMHP"),
    ("Lateral transshipment between hospital pharmacies (IISE THSE 2023)", "https://informahealthcare.com/doi/abs/10.1080/24725579.2023.2264867"),
]
