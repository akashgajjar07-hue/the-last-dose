// Story layer (sections A to E): plain-language narrative built on the saved simulation results.
// Every figure is read from data/story.json (derived from results/summaries/main_rows.json, no rerun) or from the trace files.
// Illustrative examples are labelled as such and never mixed with simulation outputs.
import * as d3 from "d3";
import { heroStillLife, vial, ampoule, blister, bag, bottle } from "./art.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pct = (v) => `${Math.round(v * 100)}%`;
const aedM = (v) => `AED ${d3.format(",.1f")(v / 1e6)}M`;
const aedShort = (v) => (Math.abs(v) >= 1e6 ? `AED ${d3.format(",.2~f")(v / 1e6)}M` : Math.abs(v) >= 1e3 ? `AED ${d3.format(",.0f")(v / 1e3)}K` : `AED ${d3.format(",.0f")(v)}`);
const n0 = d3.format(",.0f");
const signed = (f) => (v) => (v > 0 ? "+" : v < 0 ? "−" : "±") + f(Math.abs(v));
const repo = "https://github.com/akashgajjar07-hue/the-last-dose";

// Plain names. The research codes stay visible in the Evidence Room so a professional can map them back.
export const SCN = { S0: "Normal operations", S1: "Factory shutdown", S2: "Quality hold", S3: "Shipping route disrupted", S4: "Demand surge", S5: "Short-dated deliveries", S6: "Recovery oversupply", S7: "Compound disruption" };
const SCN_LINE = {
  S0: "No major event. Only occasional short distributor outages, about one a year (an assumption).",
  S1: "The largest factory stops for 90 to 180 days, then restarts gradually.",
  S2: "A regulator quarantines everything the largest factory made in the past year, for 6 to 12 months.",
  S3: "The main sea route slows: deliveries take 2 to 4 times longer for 2 to 4 months.",
  S4: "Demand for antibiotics rises by half at two hospitals for 1 to 3 months.",
  S5: "For a year, medicines arrive with only the legal minimum of shelf life left.",
  S6: "A factory shutdown, followed by a rush of late and duplicate orders.",
  S7: "Several of the disruptions above overlap.",
};
const POLICY = {
  P0: { name: "Baseline", line: "A competent planner: standard safety stock, one distributor per medicine." },
  P1: { name: "Extra warehouse stock", line: "Up to 60 extra days of stock at the central warehouse for the most exposed medicines." },
  P2: { name: "Extra stock + hospital sharing", line: "As above, and hospitals rebalance stock between each other." },
  P3: { name: "+ second distributor", line: "As above, and each medicine is split between two local distributors that buy from the same factories." },
  P4: { name: "+ independent manufacturer", line: "As above, but the second source is a different manufacturer (where one exists), at an 8% price premium." },
};

let D, story, L, STP;

export function renderStory(data) {
  D = data; story = D.story;
  if (!story) { $("#hero-facts").innerHTML = `<p class="note">Story data not found. Run scripts/derive_story_data.py.</p>`; return; }
  L = story.levels; STP = story.steps;
  document.documentElement.classList.add("js");
  hero(); summary60(); journey(); batches(); simStrip(); lab(); findings(); evidenceRoom(); navSpy();
  let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { simStrip(); drawWaterfall(); findingsViz(); }, 200); });
}

// ---------------------------------------------------------------- A · Behind every dose
function hero() {
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const cut = 1 - p1.uncovered_dde / p0.uncovered_dde;
  const dInv = p1.avg_inventory_aed - p0.avg_inventory_aed;
  const dCarry = p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed;
  $("#hero-facts").innerHTML = `
    <div class="fact"><span class="v">${pct(cut)}</span><span class="t">less unmet demand in normal operations with up to 60 days' extra warehouse stock</span></div>
    <div class="fact"><span class="v">${aedM(p0.avg_inventory_aed)} <small>to</small> ${aedM(p1.avg_inventory_aed)}</span><span class="t">average value of stock on the shelves to get there</span></div>
    <div class="fact"><span class="v">≈ ${aedShort(dCarry)} <small>a year</small></span><span class="t">to carry the extra ${aedM(dInv)}, at an assumed 10% annual cost of capital</span></div>`;
  const svg = heroStillLife().replace('viewBox="0 0 560 420"', 'viewBox="0 64 560 316"');
  $("#hero-still").innerHTML = svg + `<figcaption>Illustration of the six medicine forms in the simulated catalogue. Labels and lot numbers are fictional.</figcaption>`;
}

function summary60() {
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const items = [
    ["The problem", "Hospitals must keep medicines available through factory shutdowns, quality holds and shipping delays, but every extra box ties up money and can expire."],
    ["What I built", `A batch-level Python simulation of a fictional Abu Dhabi network: 150 medicines, a central warehouse, six hospitals, five plans tested in normal operations and seven disruptions, two simulated years each, with UAE shelf-life rules built in.`],
    ["What I found", `Extra warehouse stock halved unmet demand in most situations but raised stock from ${aedM(p0.avg_inventory_aed)} to ${aedM(p1.avg_inventory_aed)}. Sharing between hospitals added about 1%. A second distributor's benefit rests mostly on an assumed outage rate.`],
    ["Skills shown", "Inventory policy design, day-by-day stock simulation, Monte Carlo with paired comparisons, data analysis in Python and SQL, testing, and explaining trade-offs to non-specialists."],
  ];
  $("#summary60").innerHTML = items.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
}

// ---------------------------------------------------------------- B · the medicine journey
const ICON = {
  factory: `<svg viewBox="0 0 34 34" fill="none" stroke="#24333B" stroke-width="1.6" stroke-linejoin="round"><path d="M4 29V15l7 4v-4l7 4v-4l7 4V6h5v23z"/><path d="M9 24h3M15 24h3M21 24h3"/></svg>`,
  agent: `<svg viewBox="0 0 34 34" fill="none" stroke="#24333B" stroke-width="1.6" stroke-linejoin="round"><path d="M4 13 17 6l13 7v16H4z"/><rect x="9" y="18" width="7" height="6"/><rect x="18" y="18" width="7" height="6"/><rect x="13.5" y="12" width="7" height="6"/></svg>`,
  warehouse: `<svg viewBox="0 0 34 34" fill="none" stroke="#24333B" stroke-width="1.6" stroke-linejoin="round"><path d="M5 29V9h24v20"/><path d="M5 16h24M5 23h24"/><rect x="8" y="11" width="5" height="5" fill="#167D83" stroke="none"/><rect x="15" y="18" width="5" height="5" fill="#167D83" stroke="none"/><rect x="21" y="11" width="5" height="5" fill="#167D83" stroke="none" opacity=".45"/></svg>`,
  hospital: `<svg viewBox="0 0 34 34" fill="none" stroke="#24333B" stroke-width="1.6" stroke-linejoin="round"><path d="M6 29V10h22v19"/><path d="M14 29v-6h6v6"/><path d="M17 13v7M13.5 16.5h7" stroke="#7A2546" stroke-width="2"/></svg>`,
  dose: `<svg viewBox="0 0 34 34" fill="none" stroke="#24333B" stroke-width="1.6"><rect x="5" y="11" width="18" height="9" rx="4.5" transform="rotate(-30 14 15.5)"/><path d="M11.5 10.5l4.6 8" /><circle cx="25" cy="24" r="6" fill="#167D83" stroke="none"/><path d="M22.3 24l2 2 3.6-3.8" stroke="#fff" stroke-width="1.8"/></svg>`,
};

function journey() {
  const a = D.config.assumptions;
  const stages = [
    { id: "factory", name: "Manufacturer", hold: "Makes batches", title: "Manufacturer: where a batch's clock starts",
      does: ["Each batch is made with a fixed shelf life: 1, 1.5, 2 or 3 years in this catalogue.", "A factory can stop (factory shutdown) or have its recent batches quarantined (quality hold).", "Several distributors may depend on the same factory without anyone downstream seeing it."],
      rule: ["Simulated", "Shelf life is set at manufacture. Everything after this point only uses it up."] },
    { id: "agent", name: "Local distributor", hold: `Holds ≥ ${Math.round(a.upstream.e0_floor_days / 30)} months`, title: "Local distributor (authorised agent): the hidden buffer",
      does: [`In this model distributors always keep at least ${a.upstream.e0_floor_days} days (six months) of Abu Dhabi demand, in every plan.`, `They can have short outages of ${a.upstream.background_agent_outage_days[0]} to ${a.upstream.background_agent_outage_days[1]} days, about ${a.upstream.background_agent_outage_rate_per_year} a year. This rate is an assumption, not an estimate.`, "Their stock is theirs: it does not count in the hospitals' stock value."],
      rule: ["UAE rule, built into the model", `An imported batch must arrive with at least two-thirds of its shelf life left (${Math.round(a.shelf_life.import_min_fraction * 100)}%). Older batches are rejected.`] },
    { id: "warehouse", name: "Central warehouse", hold: "Inspects and replenishes", title: "Central warehouse: inspection, then replenishment",
      does: [`Arriving batches wait ${a.quarantine.receipt_days_range[0]} to ${a.quarantine.receipt_days_range[1]} days in receipt quarantine before they can be used.`, `Orders reach the warehouse in about ${a.lead_time.agent_to_w_median_days} days (median), or ${a.lead_time.expedite_days} days if expedited at a premium.`, "The warehouse orders up to a target level that allows for demand, delivery time and remaining shelf life."],
      rule: ["Model rule", "Stock in quarantine is physically present but cannot be issued."] },
    { id: "hospital", name: "Hospital", hold: "Six hospitals", title: "Hospital: first expiry, first out",
      does: ["Six hospitals receive stock from the warehouse the next day and issue the batch that expires first.", "In plans with sharing, hospitals can move stock to each other, with approval for near-expiry or high-value transfers.", "Controlled medicines are never transferred in this model."],
      rule: ["Abu Dhabi rule, built into the model", `A batch with less than ${a.shelf_life.near_expiry_days} days left counts as near expiry.`] },
    { id: "dose", name: "Available", hold: "Released and in date", title: "Available: the only stock that protects patients",
      does: ["Only released, in-date stock can be issued.", "Demand that cannot be met on the day is recorded as unmet demand, measured in demand-day equivalents.", "One demand-day equivalent is one day of average demand for one medicine at one hospital. It is not a count of patients or missed treatments."],
      rule: ["How the research measures it", "Unmet demand, fill rate, stock value, expiry and emergency purchase costs, for every plan and situation."] },
  ];
  const flow = d3.select("#flow");
  flow.selectAll("button.stage").data(stages).join("button").attr("type", "button").attr("class", "stage").attr("aria-pressed", (d, i) => (i === 0 ? "true" : "false"))
    .html((d, i) => `<span class="dot" aria-hidden="true">${ICON[d.id]}</span><span><span class="n">0${i + 1}</span><span class="name">${d.name}</span><span class="hold">${esc(d.hold)}</span></span>`)
    .on("click", function (e, d) { flow.selectAll("button.stage").attr("aria-pressed", "false"); d3.select(this).attr("aria-pressed", "true"); show(d); });
  const show = (d) => {
    $("#stage-detail").innerHTML = `<div><h3>${esc(d.title)}</h3><ul>${d.does.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="rule"><b>${esc(d.rule[0])}</b>${esc(d.rule[1])}</div>`;
  };
  show(stages[0]);
  const el = $("#flow");
  if (reduced() || !("IntersectionObserver" in window)) { el.classList.add("on"); return; }
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { el.classList.add("on"); io.disconnect(); } }), { threshold: 0.4 });
  io.observe(el);
}

// Illustrative batches: each demonstrates one model rule. Not simulation records.
function batches() {
  const a = D.config.assumptions;
  const stamp = (txt, col, sc = 1) => `<g transform="translate(50,96) rotate(-12) scale(${sc})"><rect x="-44" y="-12" width="88" height="24" rx="3" fill="#fff" fill-opacity=".9" stroke="${col}" stroke-width="2"/><text x="0" y="5" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="600" letter-spacing=".06em" fill="${col}">${txt}</text></g>`;
  const B = [
    { k: "ok", icon: "✓", status: "Available", label: "Released, plenty of shelf life", usable: "Can be issued today",
      art: `<svg viewBox="-6 -6 152 100" aria-hidden="true">${blister(0, 4, 1, { kind: "tablet", rows: 2, cols: 5, missing: [7] })}</svg>`,
      where: "Hospital 2", form: "Tablet, blister pack", left: "14 months", rule: "Released stock is issued first-expiry, first-out.", act: "Nothing needed. This is what availability looks like." },
    { k: "wait", icon: "…", status: "Not yet", label: "Waiting in receipt quarantine", usable: `Usable in ${a.quarantine.receipt_days_range[0]} to ${a.quarantine.receipt_days_range[1]} days`,
      art: `<svg viewBox="-8 10 100 166" aria-hidden="true">${vial(0, 0, 1, { cap: "capTeal", label: "LD-003", lot: "B-1102" })}${stamp("INSPECT", "#24333B")}</svg>`,
      where: "Central warehouse", form: "Injection vial", left: "22 months", rule: `Every arriving batch waits ${a.quarantine.receipt_days_range[0]} to ${a.quarantine.receipt_days_range[1]} days for receipt inspection.`, act: "Plan for it: delivery time plus inspection time is what counts." },
    { k: "no", icon: "✕", status: "Blocked", label: "Quality hold at the factory", usable: "Not usable until the hold ends",
      art: `<svg viewBox="0 0 124 244" aria-hidden="true">${bag(2, 0, 1)}${stamp("ON HOLD", "#7A2546", 1.25).replace("translate(50,96)", "translate(62,150)")}</svg>`,
      where: "Central warehouse", form: "Infusion bag", left: "16 months", rule: `In the quality hold situation, everything the affected factory made in the past year is quarantined. Some held stock is destroyed (an assumed ${Math.round(a.quarantine.quality_destroy_prob * 100)}%).`, act: "Only stock from other factories helps. A second distributor using the same factory does not." },
    { k: "wait", icon: "!", status: "At risk", label: `Fewer than ${a.shelf_life.near_expiry_days} days left`, usable: "Usable now, may expire before it is used",
      art: `<svg viewBox="0 0 76 184" aria-hidden="true">${bottle(2, 2, 1)}${stamp("64 DAYS", "#7A2546", 0.8).replace("translate(50,96)", "translate(37,158)")}</svg>`,
      where: "Hospital 5", form: "Oral solution", left: "64 days", rule: `Under ${a.shelf_life.near_expiry_days} days counts as near expiry. Moving it to another hospital needs approval in the model.`, act: "Send it where it will be used in time, if a hospital can use it before expiry." },
    { k: "no", icon: "✕", status: "Written off", label: "Expired on the shelf", usable: "Never usable again",
      art: `<svg viewBox="-6 0 88 166" aria-hidden="true">${ampoule(0, 4, 1)}${ampoule(38, 10, 0.95)}${stamp("EXPIRED", "#7A2546").replace("translate(50,96)", "translate(38,96)")}</svg>`,
      where: "Hospital 3", form: "Ampoule", left: "0 days", rule: "Expired stock is written off at its full value.", act: "This is the cost of holding too much, or holding it in the wrong place." },
    { k: "no", icon: "✕", status: "Rejected", label: "Arrived too close to expiry", usable: "Refused at import",
      art: `<svg viewBox="-8 10 100 166" aria-hidden="true">${vial(0, 0, 1, { cap: "capWine", label: "LD-004", lot: "B-1170", cold: true })}${stamp("REJECTED", "#7A2546")}</svg>`,
      where: "Distributor", form: "Injection vial, 2 to 8 °C", left: "55% of shelf life", rule: "The UAE requires imports to arrive with at least two-thirds of shelf life left.", act: "Older stock upstream can turn into a shortage downstream." },
  ];
  const wrap = d3.select("#batches");
  wrap.selectAll("button.batch").data(B).join("button").attr("type", "button").attr("class", "batch").attr("aria-pressed", (d, i) => (i === 0 ? "true" : "false"))
    .html((d) => `<span class="pic">${d.art}</span><span class="st st-${d.k}"><i aria-hidden="true">${d.icon}</i>${esc(d.status)}</span><span class="lbl">${esc(d.label)}</span><span class="usable">${esc(d.usable)}</span>`)
    .on("click", function (e, d) { wrap.selectAll("button.batch").attr("aria-pressed", "false"); d3.select(this).attr("aria-pressed", "true"); show(d); });
  const show = (d) => {
    $("#inspect-detail").innerHTML = `<div><h4>${esc(d.status)}: ${esc(d.label.toLowerCase())}</h4><p style="margin:0 0 8px">${esc(d.rule)}</p><p class="note" style="margin:0"><b>What a planner can do:</b> ${esc(d.act)}</p></div>
      <dl><dt>Where</dt><dd>${esc(d.where)}</dd><dt>Form</dt><dd>${esc(d.form)}</dd><dt>Shelf life left</dt><dd>${esc(d.left)}</dd><dt>Status</dt><dd>${esc(d.usable)}</dd><dt>Record</dt><dd>Illustrative, not a simulated or real batch</dd></dl>`;
  };
  show(B[0]);
}

// Real trace: the one medicine whose batches were recorded, through the S1 factory shutdown, baseline versus extra stock.
let stripData = null;
async function simStrip() {
  const el = $("#sim-strip"); if (!el) return;
  if (!stripData) {
    const get = (k) => fetch(`./data/traces/${k}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [a, b] = await Promise.all([get("S1_P0"), get("S1_P1")]);
    if (!a || !b) { el.innerHTML = `<p class="note">Trace files not found.</p>`; return; }
    stripData = { a, b };
  }
  const { a, b } = stripData, ev = (a.events || []).find((e) => e.type === "facility");
  const sku = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku);
  const unmet = (t) => t.days.filter((d, i) => t.issued[i] < t.demand[i]);
  const ua = unmet(a), ub = unmet(b), inEv = (arr) => (ev ? arr.filter((d) => d >= ev.onset && d <= ev.end).length : 0);
  const e0At = (d) => a.e0_stock[a.days.indexOf(d)];
  const e0Min = ev ? d3.min(a.days.filter((d) => d >= ev.onset && d <= ev.end + 30), (d) => e0At(d)) : null;
  const avail = (t) => t.days.map((d, i) => t.w_avail[i] + d3.sum(t.h_avail[i]));
  $("#sim-strip-sub").innerHTML = ev ? `Medicine ${esc(sku?.code || "")} (${esc(sku?.dosage_form?.replace("_", " ") || "capsule")}). Its only factory stopped for ${ev.duration} days. The distributor's own stock fell from ${n0(e0At(ev.onset))} to about ${n0(e0Min)} units and covered the gap: ${inEv(ua) === 0 ? "no hospital ran short during the shutdown" : `${inEv(ua)} days were short during the shutdown`}. The days with unmet demand came from ordinary swings in demand: <b>${ua.length}</b> in the baseline, <b>${ub.length}</b> with extra warehouse stock.` : "";
  const W = Math.max(300, el.clientWidth || 900), narrow = W < 600, H = narrow ? 330 : 300, m = { l: narrow ? 22 : 132, r: narrow ? 24 : 16, t: 10, b: 26 };
  const gap = 18, h1 = narrow ? 80 : 86, top2 = m.t + h1 + gap + (narrow ? 18 : 0), h2 = H - top2 - m.b - (narrow ? 18 : 0) - 20;
  const x = d3.scaleLinear().domain(d3.extent(a.days)).range([m.l, W - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", `Simulation trace for one medicine over two years. Distributor stock dips during the factory shutdown but hospitals stay supplied. Days with unmet demand: ${ua.length} in the baseline, ${ub.length} with extra warehouse stock.`);
  const pat = svg.append("defs").append("pattern").attr("id", "evhatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#F4E9ED"); pat.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 6).attr("stroke", "#7A2546").attr("stroke-opacity", .25).attr("stroke-width", 2);
  if (ev) {
    svg.append("rect").attr("x", x(ev.onset)).attr("width", x(ev.end) - x(ev.onset)).attr("y", m.t).attr("height", top2 + h2 - m.t).attr("fill", "url(#evhatch)");
    svg.append("text").attr("x", x(ev.onset) + 4).attr("y", m.t + 12).attr("font-size", 11).attr("fill", "#7A2546").text(narrow ? "factory stopped" : `factory stopped, days ${ev.onset}–${ev.end}`);
  }
  if (ev && !narrow) svg.append("text").attr("x", x(ev.end) + 8).attr("y", top2 + 22).attr("font-size", 11).attr("fill", "#52626A").text("← spike: emergency order placed once the planner is told");
  // panel 1: distributor stock
  const y1 = d3.scaleLinear().domain([0, d3.max(a.e0_stock) * 1.05]).range([m.t + h1, m.t + 18]);
  svg.append("path").attr("d", d3.area().x((d, i) => x(a.days[i])).y0(y1(0)).y1((d) => y1(d))(a.e0_stock)).attr("fill", "#DCE6E9");
  svg.append("path").attr("d", d3.line().x((d, i) => x(a.days[i])).y((d) => y1(d))(a.e0_stock)).attr("fill", "none").attr("stroke", "#5B6B73").attr("stroke-width", 1.5);
  const lab1 = narrow ? [m.l, m.t + h1 + 14] : [0, m.t + 40];
  svg.append("text").attr("x", lab1[0]).attr("y", lab1[1]).attr("font-size", 12).attr("font-weight", 600).text("Distributor's stock");
  if (!narrow) svg.append("text").attr("x", 0).attr("y", m.t + 56).attr("font-size", 11).attr("fill", "#52626A").text("units, baseline");
  // panel 2: usable network stock, two plans
  const sa = avail(a), sb = avail(b);
  const y2 = d3.scaleLinear().domain([0, d3.max([...sa, ...sb]) * 1.08]).range([top2 + h2, top2 + 4]);
  const ln = (arr) => d3.line().x((d, i) => x(a.days[i])).y((d) => y2(d))(arr);
  svg.append("path").attr("d", ln(sb)).attr("fill", "none").attr("stroke", "#167D83").attr("stroke-width", 1.8);
  svg.append("path").attr("d", ln(sa)).attr("fill", "none").attr("stroke", "#24333B").attr("stroke-width", 1.2).attr("stroke-dasharray", "4 3");
  const tickY = top2 + h2 + 4;
  svg.selectAll("rect.ua").data(ua).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY).attr("width", 2).attr("height", 7).attr("fill", "#24333B");
  svg.selectAll("rect.ub").data(ub).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY + 9).attr("width", 2).attr("height", 7).attr("fill", "#167D83");
  const lab2 = narrow ? [m.l, top2 - 4] : [0, top2 + 20];
  svg.append("text").attr("x", lab2[0]).attr("y", lab2[1]).attr("font-size", 12).attr("font-weight", 600).text("Usable stock, warehouse + hospitals");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickFormat((d) => `day ${d}`));
  d3.select(el).append("div").attr("class", "legend").html(`<span><i style="background:#24333B;height:2px;vertical-align:4px"></i>Baseline (dashed line)</span><span><i style="background:#167D83;height:3px;vertical-align:3px"></i>Extra warehouse stock (solid line)</span><span>Short marks under the chart = a day with unmet demand (top row baseline, bottom row extra stock)</span><span><i style="background:#F4E9ED;border:1px solid #7A2546"></i>Shutdown (hatched)</span>`);
}

// ---------------------------------------------------------------- C · planning laboratory
const LAB = { scn: "S1", buffer: 0, share: 0, source: "single", metric: "uncovered_dde" };
const policyOf = () => (!LAB.buffer ? "P0" : !LAB.share ? "P1" : LAB.source === "dual" ? "P3" : LAB.source === "indep" ? "P4" : "P2");

function lab() {
  d3.select("#lab-scn").selectAll("button").data(Object.keys(SCN)).join("button").attr("type", "button").attr("class", "chip")
    .text((s) => SCN[s]).attr("aria-pressed", (s) => String(s === LAB.scn)).on("click", (e, s) => { LAB.scn = s; updateLab(); });
  d3.selectAll("#wf-metric button").on("click", function () { LAB.metric = this.dataset.m; d3.selectAll("#wf-metric button").attr("aria-pressed", function () { return String(this.dataset.m === LAB.metric); }); drawWaterfall(); });
  updateLab();
}

function opt(container, items, current, onPick) {
  const c = d3.select(container);
  c.selectAll("button.opt").data(items).join("button").attr("type", "button").attr("class", "opt").attr("role", "radio")
    .attr("aria-checked", (d) => String(d.v === current)).attr("aria-disabled", (d) => String(!!d.off))
    .html((d) => `<span class="box" aria-hidden="true"></span><span><b>${esc(d.t)}</b><span>${esc(d.s)}</span>${d.off ? `<span class="ns">Not simulated: ${esc(d.off)}</span>` : ""}</span>`)
    .attr("tabindex", (d) => (d.v === current ? 0 : -1))
    .on("click", (e, d) => { if (!d.off) onPick(d.v); })
    .on("keydown", (e, d) => {
      const k = e.key; if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(k)) return;
      e.preventDefault();
      const live = items.filter((i) => !i.off); if (!live.length) return;
      const at = Math.max(0, live.findIndex((i) => i.v === d.v));
      const next = live[(at + (k === "ArrowDown" || k === "ArrowRight" ? 1 : live.length - 1)) % live.length];
      onPick(next.v);
      const btn = c.selectAll("button.opt").filter((x) => x.v === next.v).node(); if (btn) btn.focus();
    });
}

function updateLab() {
  d3.selectAll("#lab-scn button").attr("aria-pressed", (s) => String(s === LAB.scn));
  opt("#lab-buffer", [{ v: 0, t: "Standard safety stock", s: "What a competent planner already holds" }, { v: 1, t: "Up to 60 extra days", s: "60 days for the most exposed medicines, 30 for some, none for the rest" }], LAB.buffer,
    (v) => { LAB.buffer = v; if (!v) { LAB.share = 0; LAB.source = "single"; } updateLab(); });
  const needBuf = LAB.buffer ? null : "the research only tested sharing on top of extra stock";
  opt("#lab-share", [{ v: 0, t: "No", s: "Each hospital manages its own stock" }, { v: 1, t: "Yes", s: "Hospitals rebalance stock between each other", off: needBuf }], LAB.share,
    (v) => { LAB.share = v; if (!v) LAB.source = "single"; updateLab(); });
  const needShare = LAB.share ? null : "only tested with extra stock and sharing";
  opt("#lab-source", [
    { v: "single", t: "One distributor", s: "Each medicine has one local distributor" },
    { v: "dual", t: "Add a second distributor", s: "Split 50/50; both buy from the same factories", off: needShare },
    { v: "indep", t: "Add an independent manufacturer", s: "30% from another factory, 8% dearer, for 60% of medicines", off: needShare }], LAB.source,
    (v) => { LAB.source = v; updateLab(); });
  const P = policyOf();
  $("#lab-policy").innerHTML = `This plan is <b>${P}</b> in the research: ${esc(POLICY[P].line)}`;
  const base = L[LAB.scn].P0, cur = L[LAB.scn][P];
  const cut = 1 - cur.uncovered_dde / base.uncovered_dde;
  $("#lab-verdict").innerHTML = P === "P0"
    ? `<b>${esc(SCN[LAB.scn])}.</b> ${esc(SCN_LINE[LAB.scn])} This is the baseline plan. Add a step on the left to see what it changes.`
    : `<b>${esc(SCN[LAB.scn])}.</b> ${esc(SCN_LINE[LAB.scn])} This plan ${cut >= 0.005 ? `cuts unmet demand by <b>${pct(cut)}</b>` : cut <= -0.005 ? `<b>increases</b> unmet demand by <b>${pct(-cut)}</b>` : "leaves unmet demand about the same"} and holds <b>${aedM(cur.avg_inventory_aed - base.avg_inventory_aed)}</b> more stock on average than the baseline.`;
  const d = (k) => cur[k] - base[k];
  const tone = (v, goodWhenNeg) => (Math.abs(v) < 1e-9 ? "flat" : (v < 0) === goodWhenNeg ? "good" : "bad");
  const word = (t) => (t === "good" ? "better" : t === "bad" ? "worse" : "no change");
  const k = [
    ["Unmet demand", `${n0(cur.uncovered_dde)}`, "demand-day equivalents, 2 years", d("uncovered_dde"), (v) => `${signed(n0)(v)} (${signed(pct)(v / base.uncovered_dde)})`, true],
    ["Fill rate", d3.format(".2%")(cur.fill_rate), "share of demand met on the day", d("fill_rate"), (v) => `${signed((x) => d3.format(".2f")(x * 100))(v)} points`, false],
    ["Stock value", aedM(cur.avg_inventory_aed), "average, warehouse + hospitals", d("avg_inventory_aed"), (v) => signed(aedShort)(v), true],
    ["Carrying cost", aedShort(cur.annual_carrying_cost_aed), "per year, at an assumed 10%", d("annual_carrying_cost_aed"), (v) => signed(aedShort)(v), true],
    ["Expiry write-off", aedShort(cur.expiry_per_year_aed), "per year", d("expiry_per_year_aed"), (v) => signed(aedShort)(v), true],
    ["Emergency and premium buying", aedShort(cur.premium_per_year_aed), "per year", d("premium_per_year_aed"), (v) => signed(aedShort)(v), true],
  ];
  $("#lab-kpis").innerHTML = k.map(([name, v, sub, dv, f, neg]) => {
    const t = P === "P0" ? "flat" : tone(dv, neg);
    return `<div class="kpi"><span class="k">${esc(name)}</span><span class="v">${esc(v)}</span><span class="note" style="display:block;font-size:12px">${esc(sub)}</span><span class="d ${t}">${P === "P0" ? "baseline" : `${esc(f(dv))} vs baseline · ${word(t)}`}</span></div>`;
  }).join("");
  const notes = [
    `<p><b>Unmet demand</b> is counted in demand-day equivalents: one day of average demand for one medicine at one hospital that could not be met. It is not a count of patients or missed treatments.</p>`,
    `<p><b>Stock value is not a yearly cost.</b> The cost of carrying stock is estimated here at an assumed 10% of its value a year. Expiry and buying costs are simulated over two years and shown per year.</p>`,
  ];
  if (["P0", "P1", "P2", "P3"].includes(P) && L[LAB.scn].P0.premium_per_year_aed > 0) notes.push(`<p><b>Emergency buying is the same for P0 to P3</b> by design: when a disruption is announced, every plan places the same emergency order. Only the independent manufacturer adds a price premium.</p>`);
  if (P === "P3") notes.push(`<p><b>Read with care:</b> almost all of the second distributor's benefit comes from the assumed distributor outages (about one a year). In a one-run check with those outages switched off, the gain from sharing plus a second distributor nearly disappeared (finding 04). Both distributors buy from the same factories, so it does not help when a factory stops.</p>`);
  if (P === "P4") notes.push(`<p><b>The independent manufacturer</b> costs an 8% price premium on its share and needs 120 days to qualify. It is only available for 60% of medicines in this model.</p>`);
  notes.push(`<p><b>How sure:</b> six paired runs per plan and situation, with the same demand and events for every plan. Bars below show 95% intervals (bootstrap, approximate with six runs).</p>`);
  $("#lab-notes").innerHTML = notes.join("");
  drawWaterfall();
}

function drawWaterfall() {
  const el = $("#waterfall"); if (!el || !L) return;
  const P = policyOf(), S = LAB.scn, met = LAB.metric, scale = met === "expiry_aed" ? 0.5 : 1;
  const unit = met === "uncovered_dde" ? (v) => n0(v) : (v) => aedShort(v);
  const steps = [];
  if (P !== "P0") steps.push(["Extra warehouse stock", "P1-P0"]);
  if (["P2", "P3", "P4"].includes(P)) steps.push(["Hospital sharing", "P2-P1"]);
  if (P === "P3") steps.push(["Second distributor", "P3-P2"]);
  if (P === "P4") steps.push(["Independent manufacturer", "P4-P2"]);
  const base = L[S].P0[met] * scale;
  let run = base;
  const rows = [{ name: "Baseline plan", a: 0, b: base, kind: "level" }];
  steps.forEach(([name, key]) => { const s = STP[S][key][met]; const m = s.mean * scale; rows.push({ name, a: run, b: run + m, lo: run + s.lo * scale, hi: run + s.hi * scale, clear: s.clear, mean: m, kind: "step" }); run += m; });
  if (steps.length) rows.push({ name: `Your plan (${P})`, a: 0, b: run, kind: "level" });
  const W = Math.max(300, el.clientWidth || 700), narrow = W < 560, lw = narrow ? 0 : 190, rh = narrow ? 52 : 40;
  const H = rows.length * rh + 30, m = { l: lw, r: narrow ? 12 : 120 };
  const mx = d3.max(rows, (r) => Math.max(r.a, r.b, r.hi ?? 0)) * 1.04;
  const x = d3.scaleLinear().domain([0, mx]).range([m.l + 4, W - m.r]);
  const metName = { uncovered_dde: "Unmet demand (demand-day equivalents, 2 years)", avg_inventory_aed: "Average stock value (AED)", expiry_aed: "Expiry write-off (AED per year)" }[met];
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", `${metName}: baseline ${unit(base)}${rows.filter((r) => r.kind === "step").map((r) => `, ${r.name} ${signed(unit)(r.mean)}${r.clear ? "" : " (not clearly different from zero)"}`).join("")}${steps.length ? `, your plan ${unit(run)}` : ""}.`);
  const defs = svg.append("defs");
  const pat = defs.append("pattern").attr("id", "wfh").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"); pat.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 6).attr("stroke", "#5B6B73").attr("stroke-width", 2.2);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).ticks(narrow ? 3 : 5).tickFormat(met === "uncovered_dde" ? d3.format("~s") : (v) => (v >= 1e6 ? `${v / 1e6}M` : d3.format("~s")(v))));
  rows.forEach((r, i) => {
    const y = 6 + i * rh, by = narrow ? y + 18 : y + 6, bh = narrow ? 18 : 20;
    const lx = narrow ? m.l + 4 : 0, ly = narrow ? y + 12 : y + 20;
    svg.append("text").attr("x", lx).attr("y", ly).attr("font-size", 13).attr("font-weight", r.kind === "level" ? 600 : 400).text(r.kind === "step" ? `+ ${r.name}` : r.name);
    const x0 = x(Math.min(r.a, r.b)), x1 = x(Math.max(r.a, r.b));
    const improves = met === "uncovered_dde" || met === "expiry_aed" ? r.b < r.a : r.b < r.a;
    const fill = r.kind === "level" ? "#24333B" : !r.clear ? "url(#wfh)" : improves ? "#167D83" : "#7A2546";
    svg.append("rect").attr("x", x0).attr("y", by).attr("width", Math.max(2, x1 - x0)).attr("height", bh).attr("rx", 2).attr("fill", fill).attr("stroke", r.kind === "step" && !r.clear ? "#5B6B73" : null);
    if (r.kind === "step" && i < rows.length - 1) svg.append("line").attr("x1", x(r.b)).attr("x2", x(r.b)).attr("y1", by + bh).attr("y2", by + rh).attr("stroke", "#9AA8AE").attr("stroke-dasharray", "2 2");
    if (r.kind === "level" && i === 0 && rows.length > 1) svg.append("line").attr("x1", x(r.b)).attr("x2", x(r.b)).attr("y1", by + bh).attr("y2", by + rh).attr("stroke", "#9AA8AE").attr("stroke-dasharray", "2 2");
    if (r.kind === "step") {
      svg.append("line").attr("x1", x(r.lo)).attr("x2", x(r.hi)).attr("y1", by + bh / 2).attr("y2", by + bh / 2).attr("stroke", "#24333B").attr("stroke-width", 1.2);
      [r.lo, r.hi].forEach((v) => svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", by + 4).attr("y2", by + bh - 4).attr("stroke", "#24333B").attr("stroke-width", 1.2));
    }
    const txt = r.kind === "level" ? unit(r.b) : `${signed(unit)(r.mean)}${r.clear ? "" : " · not clearly different from zero"}`;
    const tx = narrow ? Math.min(W - 4, Math.max(x(Math.max(r.a, r.b, r.hi ?? 0)) + 10, 0)) : x(Math.max(r.a, r.b, r.hi ?? 0)) + 6;
    const anchorEnd = narrow && tx > W * 0.55;
    // On narrow screens keep a right-aligned label clear of the dashed connector coming down from the row above.
    const cx = i > 0 ? x(rows[i - 1].b) : null, tw = txt.length * 7;
    const endX = anchorEnd && cx !== null && cx > W - 4 - tw - 6 ? cx - 8 : W - 4;
    svg.append("text").attr("x", anchorEnd ? endX : tx).attr("y", narrow ? ly : by + bh - 5).attr("text-anchor", anchorEnd ? "end" : "start").attr("font-size", 12).attr("fill", r.kind === "step" && !r.clear ? "#52626A" : "#24333B").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).attr("stroke-linejoin", "round").text(txt);
  });
  $("#wf-title").textContent = P === "P0" ? "Add a step to see where the change comes from" : `Where the change comes from: ${metName.charAt(0).toLowerCase() + metName.slice(1)}`;
}

// ---------------------------------------------------------------- D · findings
function findings() {
  const S = Object.keys(L);
  const red = S.map((s) => ({ s, r: 1 - L[s].P1.uncovered_dde / L[s].P0.uncovered_dde, clear: STP[s]["P1-P0"].uncovered_dde.clear }));
  const big = red.filter((d) => d.r >= 0.4), small = red.filter((d) => d.r < 0.4);
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const expY = S.map((s) => L[s].P1.expiry_per_year_aed - L[s].P0.expiry_per_year_aed);
  const share = S.map((s) => ({ s, r: -STP[s]["P2-P1"].uncovered_dde.mean / L[s].P1.uncovered_dde, clear: STP[s]["P2-P1"].uncovered_dde.clear }));
  const dual = S.map((s) => ({ s, r: -STP[s]["P3-P2"].uncovered_dde.mean / L[s].P2.uncovered_dde, clear: STP[s]["P3-P2"].uncovered_dde.clear }));
  const prem = L.S0.P4.premium_aed - L.S0.P0.premium_aed;
  const p4better = S.filter((s) => STP[s]["P4-P3"].uncovered_dde.mean < 0 && STP[s]["P4-P3"].uncovered_dde.clear);
  const p4worse = S.filter((s) => STP[s]["P4-P3"].uncovered_dde.mean > 0 && STP[s]["P4-P3"].uncovered_dde.clear);
  const base0 = L.S0.P0.uncovered_dde, moved = S.filter((s) => s !== "S0" && L[s].P0.uncovered_dde / base0 > 1.25);
  const rng = (arr) => `${pct(d3.min(arr))} to ${pct(d3.max(arr))}`;
  const rng1 = (arr) => `${d3.format(".1%")(d3.min(arr))} to ${d3.format(".1%")(d3.max(arr))}`;
  const list = (arr) => (arr.length < 2 ? arr.join("") : `${arr.slice(0, -1).join(", ")} and ${arr[arr.length - 1]}`);
  const conf = (t, k) => `<span class="badge ${k}">${t}</span>`;
  const F = [
    { id: "f1", h: `Extra warehouse stock roughly halves unmet demand in ${big.length} of ${S.length} situations.`,
      p: `With up to 60 extra days of stock at the central warehouse, unmet demand fell by <b>${rng(big.map((d) => d.r))}</b> in ${list(big.map((d) => SCN[d.s].toLowerCase()))}. It helped less in ${small.map((d) => `${SCN[d.s].toLowerCase()} (${pct(d.r)})`).join(" and ")}: extra stock cannot fix stock that is quarantined or arrives already old.`,
      c: red.every((d) => d.clear) ? conf("Consistent across all runs", "sim") : conf("Consistent in most situations", "sim") },
    { id: "f2", h: `That protection nearly doubles the stock on the shelves.`,
      p: `In normal operations average stock value rose from <b>${aedM(p0.avg_inventory_aed)}</b> to <b>${aedM(p1.avg_inventory_aed)}</b>. That is a stock level, not a yearly bill: carrying the extra ${aedM(p1.avg_inventory_aed - p0.avg_inventory_aed)} costs about <b>${aedShort(p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed)} a year</b> at an assumed 10% cost of capital. Medicines written off as expired also rose, from almost nothing to an extra <b>${aedShort(d3.min(expY))} to ${aedShort(d3.max(expY))} a year</b>, depending on the situation.`,
      c: conf("Consistent across all runs", "sim") + " " + conf("10% rate is an assumption", "assume") },
    { id: "f3", h: `Sharing stock between hospitals adds little on top.`,
      p: `Once the warehouse holds extra stock, letting hospitals rebalance cut unmet demand by only another <b>${rng1(share.filter((d) => d.clear).map((d) => d.r))}</b> (${share.filter((d) => d.clear).length} of ${S.length} situations clearly different from zero). Changing the setting that governs transfers of nearly expired stock never changed the results, so in this run sharing worked by balancing stock, not by saving batches from expiry. Most of the improvement belongs to the extra stock, and this site credits it there.`,
      c: conf("Small but consistent", "sim") },
    { id: "f4", h: `A second distributor looks strong, but the benefit depends on an assumption.`,
      p: `Adding a second local distributor cut unmet demand by another <b>${rng(dual.filter((d) => d.clear).map((d) => d.r))}</b> in most situations. Both distributors buy from the same factories, so the gain comes from covering distributor outages, which the model assumes happen about once a year. In a separate one-run check of normal operations, the combined gain from sharing and a second distributor fell from 947 to 74 demand-day equivalents when those outages were switched off: <b>about 92% of it rests on that assumed rate</b>.`,
      c: conf("Depends on an assumption", "warn") },
    { id: "f5", h: `An independent manufacturer is expensive insurance that pays off only in a quality hold.`,
      p: `Buying part of the supply from a different manufacturer costs about <b>${aedM(prem)} over two years</b> in price premiums in normal operations. Compared with a second distributor it did ${p4worse.length ? "worse" : "no better"} on unmet demand in ${p4worse.length} situations and better only in ${p4better.map((s) => SCN[s].toLowerCase()).join(", ") || "none"}, the one case where every batch from a factory is blocked.`,
      c: conf("Consistent across runs", "sim") },
    { id: "f6", h: `Unexpected: the distributors' own six-month stock absorbs most disruptions.`,
      p: `Under the baseline plan, unmet demand barely moved in most situations. It rose clearly only in ${moved.map((s) => `${SCN[s].toLowerCase()} (${signed(pct)(L[s].P0.uncovered_dde / base0 - 1)})`).join(" and ")}. A factory shutdown of three to six months was largely covered by the distributors' stock upstream, which the model holds at six months in every plan. Its cost sits with the distributors and is not counted in the hospitals' stock value.`,
      c: conf("Model rule drives this result", "warn") },
  ];
  $("#find-list").innerHTML = F.map((f) => `<li class="finding" id="${f.id}"><div><h3>${f.h}</h3><p>${f.p}</p><div class="conf">${f.c}</div></div><div class="viz" id="${f.id}-viz"></div></li>`).join("") +
    `<li class="finding open-q" id="f7"><div><h3>Not shown yet: two analyses need a corrected rerun.</h3><p>The resilience paradox grid has invalid cells at the two-thirds freshness level: a whole-day rounding step rejected every import there, so those cells read zero for a technical reason. One sensitivity setting (market share) was never applied in the run. Both are labelled in the Evidence Room and left out of the findings until a corrected rerun is approved. All results come from a reduced set of six runs per plan.</p><div class="conf">${conf("Inconclusive", "warn")}</div></div></li>`;
  findingsViz();
}

function miniBars(el, data, { fmtV, max, label, hatch, note }) {
  if (!el) return;
  const W = Math.max(260, el.clientWidth || 380), rh = 22, lw = Math.min(170, W * 0.44), H = data.length * rh + (note ? 22 : 6);
  const room = 12 + 7.4 * d3.max(data, (d) => fmtV(d.v).length);
  const x = d3.scaleLinear().domain([0, max ?? d3.max(data, (d) => Math.abs(d.v))]).range([0, Math.max(40, W - lw - room)]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", `${label}: ${data.map((d) => `${d.k} ${fmtV(d.v)}`).join(", ")}`);
  const pat = svg.append("defs").append("pattern").attr("id", `h-${el.id}`).attr("width", 5).attr("height", 5).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 5).attr("height", 5).attr("fill", "#fff"); pat.append("line").attr("y2", 5).attr("stroke", "#5B6B73").attr("stroke-width", 2);
  data.forEach((d, i) => {
    const y = i * rh + 2;
    svg.append("text").attr("x", lw - 8).attr("y", y + 14).attr("text-anchor", "end").attr("font-size", 12).attr("fill", "#52626A").text(d.k);
    svg.append("rect").attr("x", lw).attr("y", y + 3).attr("width", Math.max(1.5, x(Math.abs(d.v)))).attr("height", 14).attr("rx", 2).attr("fill", hatch && hatch(d) ? `url(#h-${el.id})` : d.c || "#167D83").attr("stroke", hatch && hatch(d) ? "#5B6B73" : null);
    svg.append("text").attr("x", lw + x(Math.abs(d.v)) + 6).attr("y", y + 14).attr("font-size", 12).attr("font-weight", 500).text(fmtV(d.v));
  });
  if (note) svg.append("text").attr("x", 0).attr("y", H - 4).attr("font-size", 11).attr("fill", "#52626A").text(note);
}

function findingsViz() {
  if (!L) return;
  const S = Object.keys(L);
  miniBars($("#f1-viz"), S.map((s) => ({ k: SCN[s], v: 1 - L[s].P1.uncovered_dde / L[s].P0.uncovered_dde, c: 1 - L[s].P1.uncovered_dde / L[s].P0.uncovered_dde < 0.4 ? "#7A2546" : "#167D83" })), { fmtV: (v) => (v < 0.4 ? `${pct(v)} · weaker` : pct(v)), max: 1, label: "Reduction in unmet demand from extra warehouse stock, by situation", note: "Cut in unmet demand vs baseline. “weaker” = under 40%" });
  miniBars($("#f2-viz"), [{ k: "Baseline", v: L.S0.P0.avg_inventory_aed, c: "#24333B" }, { k: "Extra stock", v: L.S0.P1.avg_inventory_aed, c: "#167D83" }, { k: "Carrying cost, extra", v: L.S0.P1.annual_carrying_cost_aed - L.S0.P0.annual_carrying_cost_aed, c: "#7A2546" }], { fmtV: aedM, label: "Average stock value and extra annual carrying cost, normal operations", note: "Normal operations. Bottom bar: per year, assumed 10%." });
  const S0 = STP.S0, tot = -(L.S0.P3.uncovered_dde - L.S0.P0.uncovered_dde);
  miniBars($("#f3-viz"), [{ k: "Extra stock", v: -S0["P1-P0"].uncovered_dde.mean, c: "#167D83" }, { k: "Hospital sharing", v: -S0["P2-P1"].uncovered_dde.mean, c: "#6FB3B7" }, { k: "Second distributor", v: -S0["P3-P2"].uncovered_dde.mean, c: "#5B6B73" }], { fmtV: (v) => `${n0(v)} · ${pct(v / tot)}`, label: "Contribution of each step to the cut in unmet demand, normal operations", note: "Demand-day equivalents removed, normal operations" });
  miniBars($("#f4-viz"), [{ k: "With assumed outages", v: 947, c: "#5B6B73" }, { k: "Outages switched off", v: 74, c: "#5B6B73" }], { fmtV: (v) => `${n0(v)} fewer`, label: "Cut in unmet demand from sharing plus a second distributor, with and without assumed distributor outages", note: "Sharing + second distributor vs extra stock alone; one run, S0" });
  miniBars($("#f5-viz"), S.map((s) => ({ k: SCN[s], v: STP[s]["P4-P3"].uncovered_dde.mean, c: STP[s]["P4-P3"].uncovered_dde.mean < 0 ? "#167D83" : "#7A2546", clear: STP[s]["P4-P3"].uncovered_dde.clear })), { fmtV: (v) => `${v > 0 ? "worse" : "better"} ${n0(Math.abs(v))}`, label: "Independent manufacturer compared with a second distributor, unmet demand", hatch: (d) => !d.clear, note: "vs second distributor · hatched = not clearly different" });
  miniBars($("#f6-viz"), S.map((s) => ({ k: SCN[s], v: L[s].P0.uncovered_dde, c: L[s].P0.uncovered_dde / L.S0.P0.uncovered_dde > 1.25 ? "#7A2546" : "#5B6B73" })), { fmtV: (v) => (v / L.S0.P0.uncovered_dde > 1.25 ? `${n0(v)} · much higher` : n0(v)), label: "Unmet demand under the baseline plan, by situation", note: "Baseline plan, demand-day equivalents over 2 years" });
}

// ---------------------------------------------------------------- E · evidence room
function evidenceRoom() {
  const a = D.config.assumptions, m = D.meta;
  const cells = [
    ["Research question", `<p>How can hospitals keep the right medicines available, in the right place, at the right time, without tying up unnecessary capital or letting stock expire?</p>`],
    ["Data sources", `<p>Published shortage evidence and UAE and Abu Dhabi rules (labelled REAL) shape the scenarios and constraints. The network, medicines, suppliers, demand and batches are fictional and simulated. No real organisation supplied data.</p>`],
    ["Method", `<p>Daily, batch-level simulation with first-expiry-first-out issuing and order-up-to replenishment. ${m.replications} paired runs per plan and situation, ${m.warmup_days} warm-up days then ${m.eval_days} evaluated days, common random numbers across plans.</p>`],
    ["Key assumptions", `<ul><li>Distributors hold ${a.upstream.e0_floor_days} days of stock in every plan</li><li>Distributor outages about ${a.upstream.background_agent_outage_rate_per_year} a year</li><li>Cost of capital ${Math.round(a.finance.holding_rate_per_year * 100)}% a year</li><li>Emergency price premium ${Math.round(a.finance.spot_premium * 100)}%</li></ul>`],
    ["Limitations", `<ul><li>Reduced profile: ${m.replications} runs, not the full research design</li><li>No clinical, procurement or regulatory validation</li><li>Paradox grid and one sensitivity setting need a rerun</li><li>Batch replay recorded for one medicine only</li></ul>`],
    ["Reproducibility", `<p>Python 3, ${D.validation?.tests ?? 69} automated tests, fixed seeds. <code>python run_project.py --profile portfolio</code> rebuilds every number on this page. Story figures come from <code>scripts/derive_story_data.py</code>.</p>`],
    ["My contributions", `<ul><li>Framed the question, plans and situations</li><li>Built the simulation engine, experiments and tests</li><li>Encoded UAE and Abu Dhabi shelf-life rules</li><li>Analysed results and designed this site</li></ul>`],
    ["Skills", `<ul><li>Inventory and replenishment policy</li><li>Simulation and Monte Carlo experiments</li><li>Python, SQL (DuckDB), D3</li><li>Statistical comparison and uncertainty</li></ul>`],
    ["Code and data", `<p><a href="${repo}" target="_blank" rel="noopener">github.com/akashgajjar07-hue/the-last-dose</a><br>Code under MIT. Simulated outputs under CC BY 4.0.</p>`],
  ];
  $("#ev-grid").innerHTML = cells.map(([h, b]) => `<div><h3>${h}</h3>${b}</div>`).join("");
  $("#foot-links").innerHTML = `<a href="${repo}" target="_blank" rel="noopener">Source code on GitHub</a> · <a href="#evidence">Evidence room</a>`;
  const pol = D.config.policies;
  $("#ev-policies-body").innerHTML = `<div class="grid2"><div class="panel"><h3>Plans</h3><div class="tablewrap"><table><thead><tr><th>Code</th><th>Plain name</th><th>What changes</th></tr></thead><tbody>${Object.keys(POLICY).map((p) => `<tr><td>${p}</td><td>${esc(POLICY[p].name)}</td><td>${esc(POLICY[p].line)} <span class="note">(research name: ${esc(pol[p]?.name)})</span></td></tr>`).join("")}</tbody></table></div>
    <p class="note">Extra stock by planning priority: ${Object.entries(a.policy.extra_cover_days).map(([k, v]) => `priority ${k}: ${v} days`).join(", ")}, scaled down where a medicine already has independent sources. It is not a flat six months.</p></div>
    <div class="panel"><h3>Situations</h3><div class="tablewrap"><table><thead><tr><th>Code</th><th>Plain name</th><th>What happens</th></tr></thead><tbody>${Object.keys(SCN).map((s) => `<tr><td>${s}</td><td>${esc(SCN[s])}</td><td>${esc(SCN_LINE[s])} <span class="note">Real-world anchor: ${esc(D.config.scenarios[s]?.anchor || "")}</span></td></tr>`).join("")}</tbody></table></div></div></div>`;
  const cols = [["uncovered_dde", "Unmet demand", n0], ["fill_rate", "Fill", d3.format(".2%")], ["avg_inventory_aed", "Stock value", aedM], ["annual_carrying_cost_aed", "Carrying / yr", aedShort], ["expiry_per_year_aed", "Expiry / yr", aedShort], ["premium_per_year_aed", "Emergency + premium / yr", aedShort]];
  const ci = (s) => `${signed(n0)(s.mean)} <span class="note">[${n0(s.lo)}, ${n0(s.hi)}]</span>${s.clear ? "" : " <span class='note'>(not clear)</span>"}`;
  $("#ev-results-body").innerHTML = `<div class="panel"><h3>Every plan in every situation</h3><div class="tablewrap"><table><thead><tr><th>Situation</th><th>Plan</th>${cols.map((c) => `<th class="num">${c[1]}</th>`).join("")}</tr></thead><tbody>${Object.keys(L).flatMap((s) => Object.keys(L[s]).map((p, i) => `<tr><td>${i ? "" : `${s} · ${esc(SCN[s])}`}</td><td>${p}</td>${cols.map(([k, , f]) => `<td class="num">${f(L[s][p][k])}</td>`).join("")}</tr>`)).join("")}</tbody></table></div>
    <p class="note">Means of ${m.replications} runs. Stock value is an average level; carrying cost applies an assumed ${Math.round(a.finance.holding_rate_per_year * 100)}% a year to it. Expiry and emergency buying are simulated over ${m.eval_days} days and halved to give a yearly figure.</p></div>
    <div class="panel"><h3>Step-by-step differences in unmet demand, with 95% intervals</h3><div class="tablewrap"><table><thead><tr><th>Situation</th><th class="num">Extra stock (P1−P0)</th><th class="num">Sharing (P2−P1)</th><th class="num">Second distributor (P3−P2)</th><th class="num">Independent (P4−P2)</th><th class="num">Independent vs second distributor (P4−P3)</th></tr></thead><tbody>${Object.keys(STP).map((s) => `<tr><td>${s} · ${esc(SCN[s])}</td>${["P1-P0", "P2-P1", "P3-P2", "P4-P2", "P4-P3"].map((k) => `<td class="num">${ci(STP[s][k].uncovered_dde)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="note">${esc(story.method.interval)}. Negative means less unmet demand. "Not clear" means the interval includes zero. Each step is measured against the plan before it, so no step is credited with another step's improvement.</p></div>`;
}

function navSpy() {
  const links = [...document.querySelectorAll(".nav a")];
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id))); }), { rootMargin: "-45% 0px -50% 0px" });
  ["top", "journey", "lab", "findings", "evidence"].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
