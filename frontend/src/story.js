// Story layer (sections A to E): plain-language narrative built on the saved simulation results.
// Every figure is read from data/story.json (derived from results/summaries/main_rows.json, no rerun) or from the trace files.
// Illustrative examples are labelled as such and never mixed with simulation outputs.
import * as d3 from "d3";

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
  hero(); summary60(); setTimeout(heroReplay, 0); journey(); runInit(); batches(); shelfExperience(); lab(); findings(); evidenceRoom(); conclusion(); navSpy();
  let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { batchRun(); drawWaterfall(); findingsViz(); shelfExperience(); if (MX.el) chartMatrix(MX.el); }, 200); });
}

// ---------------------------------------------------------------- A · Behind every dose
function hero() {
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const cut = 1 - p1.uncovered_dde / p0.uncovered_dde;
  const dInv = p1.avg_inventory_aed - p0.avg_inventory_aed;
  const dCarry = p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed;
  const m = D.meta, w = (v) => `${(100 * v / p1.avg_inventory_aed).toFixed(1)}%`;
  const hk = $("#hero-key");
  if (hk) hk.innerHTML = `<span class="hk-l">Main finding</span>Up to 60 extra days of warehouse stock cut unmet demand by about <b>${pct(cut)}</b>, but raised the money held in stock from <b>${aedM(p0.avg_inventory_aed)}</b> to <b>${aedM(p1.avg_inventory_aed)}</b>. Disruptions that stopped new supply left total unmet demand largely unchanged, because the model assumes distributors always hold six months of stock.`;
  $("#hero-facts").innerHTML = `
    <div class="to-head"><span class="badge sim">Simulation result</span><p><b>The trade-off, in normal operations.</b> Baseline plan compared with up to 60 extra days of stock at the central warehouse. Means of ${m.replications} runs of ${m.eval_days} days.</p></div>
    <div class="to-grid">
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">1</i>Demand met</span><span class="v">≈ ${pct(cut)} <small>less unmet demand</small></span><span class="t">${n0(p0.uncovered_dde)} → ${n0(p1.uncovered_dde)} demand-day equivalents over two years</span></div>
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">2</i>Money held in stock</span><span class="v">${aedM(p0.avg_inventory_aed)} <small>→</small> ${d3.format(",.1f")(p1.avg_inventory_aed / 1e6)}M</span>
        <span class="to-bars" aria-hidden="true"><span style="width:${w(p0.avg_inventory_aed)}"></span><span style="width:100%"></span></span>
        <span class="t">Average value of stock on hand. <b>A level, not a yearly bill.</b></span></div>
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">3</i>Yearly cost of holding the extra</span><span class="v">≈ ${aedShort(dCarry)} <small>a year</small></span><span class="t">At an assumed 10% a year on the extra ${aedM(dInv)} held. An opportunity cost of tied-up money, not cash spent.</span></div>
    </div>`;
}

// Hero preview of the recorded factory-shutdown run. Real trace data, loaded after first paint.
async function heroReplay() {
  const el = $("#hr-chart"), card = $("#hero-replay"); if (!el || !card) return;
  const t = await fetch("./data/traces/S1_P0.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!t) { card.hidden = true; return; }
  const ev = (t.events || []).find((e) => e.type === "facility"), W = 168, H = 56;
  const down = t.days.map((d, i) => t.w_avail[i] + d3.sum(t.h_avail[i]));
  const x = d3.scaleLinear().domain(d3.extent(t.days)).range([2, W - 2]);
  const y1 = d3.scaleLinear().domain([0, d3.max(t.e0_stock)]).range([H - 30, 4]);
  const y2 = d3.scaleLinear().domain([0, d3.max(down)]).range([H - 2, 30]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H);
  if (ev) svg.append("rect").attr("x", x(ev.onset)).attr("width", x(ev.end) - x(ev.onset)).attr("y", 0).attr("height", H).attr("fill", "url(#hr-hatch)").attr("stroke", "#7A2546").attr("stroke-width", 0.8);
  svg.append("defs").html(`<pattern id="hr-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#F6E9EE"/><line x1="0" y1="0" x2="0" y2="5" stroke="#7A2546" stroke-width="1.2" opacity=".55"/></pattern>`);
  const l1 = svg.append("path").attr("d", d3.line().x((d, i) => x(t.days[i])).y((d) => y1(d))(t.e0_stock)).attr("fill", "none").attr("stroke", "#5B6B73").attr("stroke-width", 1.6);
  const l2 = svg.append("path").attr("d", d3.line().x((d, i) => x(t.days[i])).y((d) => y2(d))(down)).attr("fill", "none").attr("stroke", "#167D83").attr("stroke-width", 1.6);
  const sd = t.days.filter((d, i) => t.issued[i] < t.demand[i]), inS = ev ? sd.filter((d) => d >= ev.onset && d < ev.end).length : 0;
  $("#hr-s").textContent = `Factory stopped for ${ev ? ev.duration : ""} days (hatched). The distributor's stock fell, then recovered. Hospitals ran short on ${sd.length} of ${t.days.length} days under the baseline plan, ${inS ? `${inS} of them` : "none of them"} during the shutdown.`;
  if (!reduced()) [l1, l2].forEach((p, k) => { const L0 = p.node().getTotalLength(); p.attr("stroke-dasharray", L0).attr("stroke-dashoffset", L0).transition().delay(300 + k * 250).duration(1600).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0); });
  card.addEventListener("click", (e) => {
    const tgt = $("#replay-x"); if (!tgt) return; e.preventDefault();
    tgt.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    setTimeout(() => { const b = $("#rp-play"); if (b && !RP.playing) b.click(); }, reduced() ? 50 : 700);
  });
}

function summary60() {
  const p0 = L.S0.P0, p1 = L.S0.P1, m = D.meta, nSku = D.catalog?.skus?.length ?? 150;
  const stats = [[nSku, "medicines", "fictional, in six forms"], [6, "hospitals", "fictional, in Abu Dhabi"], [m.eval_days, "days", "simulated per run, after warm-up"], ["5 × 8", "plans × situations", `each run ${m.replications} times`]];
  $("#ov-stats").innerHTML = stats.map(([v, k, t]) => `<div><span class="v">${v}</span><span class="k">${k}</span><span class="t">${t}</span></div>`).join("");
  const share = -STP.S0["P2-P1"].uncovered_dde.mean / p1.uncovered_dde;
  const items = [
    ["The problem", "Running out of a medicine is costly. So is holding too much: every extra box ties up money and can expire. How much stock is enough, and where should it sit?"],
    ["The discovery", `In the model, six months of distributor stock kept total unmet demand largely unchanged when new supply stopped. On top of that, extra warehouse stock roughly halved unmet demand in most situations, but raised the stock held from ${aedM(p0.avg_inventory_aed)} to ${aedM(p1.avg_inventory_aed)}. Sharing between hospitals cut it by about another ${pct(share)}, and the second distributor's added benefit rests almost entirely on an assumed outage rate.`],
    ["What it demonstrates", `<span class="caps"><span>Inventory policy</span><span>Batch-level simulation</span><span>Shelf-life and expiry rules</span><span>Scenario testing</span><span>Paired statistical comparison</span><span>Python · SQL · D3</span></span>`],
  ];
  $("#summary60").innerHTML = items.map(([k, v]) => `<div><dt>${k}</dt><dd>${v.startsWith("<") ? v : esc(v)}</dd></div>`).join("");
  $("#ov-more").innerHTML = `<p>A Python simulation follows every batch of 150 fictional medicines, day by day, from the manufacturer through a local distributor and a central warehouse to six hospitals. It applies UAE and Abu Dhabi shelf-life rules, tests five stocking and sourcing plans in normal operations and seven disruptions, and compares plans on the same simulated demand and events. Fixed random seeds and ${D.validation?.tests ?? 69} automated tests mean every number on this page can be rebuilt.</p>
    <p>Built by Akash Gajjar with substantial help from AI assistants. The <a href="#evidence">Evidence room</a> says who did what, and where the work stops.</p>`;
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
    .on("click", function (e, d) { show(d); runPlay(false); runShow(RUN_STEPS.findIndex((r) => r.at === STATIONS.indexOf(d.id))); });
  const show = (d) => {
    $("#stage-detail").innerHTML = `<div><h3>${esc(d.title)}</h3><ul>${d.does.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div class="rule"><b>${esc(d.rule[0])}</b>${esc(d.rule[1])}</div>`;
  };
  show(stages[0]);
  const el = $("#flow");
  if (reduced() || !("IntersectionObserver" in window)) { el.classList.add("on"); return; }
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { el.classList.add("on"); io.disconnect(); } }), { threshold: 0.4 });
  io.observe(el);
}

// One fictional batch, animated through the network. Educational: follows the model's rules, not a recorded run.
const RUN = { i: 0, timer: null, geo: null, day: 0 };
const SHELF = 730; // 24 months, one of the catalogue's shelf lives
const RUN_STEPS = [
  { at: 0, day: 0, tag: "Made", use: "Not yet: still at the factory", f: "on", pile: 6,
    say: "Batch B-2041 of a fictional injection is made. It has a 24-month shelf life, and the clock starts now." },
  { at: 1, day: 21, tag: "Import check passed", use: "Not yet: in the distributor's store", f: "on", pile: 6,
    say: "The local distributor imports it. UAE rules require at least two-thirds of the shelf life left on arrival. It has 23 of 24 months, so it passes." },
  { at: 1, day: 45, tag: "Factory stopped upstream", use: "Not yet: in the distributor's store", f: "off", pile: 3,
    say: "Upstream, the factory stops. Nothing new is made, but the distributor holds about six months of stock and keeps shipping. This batch is part of that buffer." },
  { at: 2, day: 52, tag: "Awaiting inspection", use: "No: physically here, not yet released", f: "off", pile: 3, hold: true,
    say: "It reaches the central warehouse and waits 1 to 5 days for receipt inspection. It is on the shelf, but it cannot be issued." },
  { at: 2, day: 55, tag: "Released", use: "Yes, from the warehouse", f: "off", pile: 3,
    say: "Inspection passes and the batch is released. Only now does it count as available stock." },
  { at: 3, day: 80, tag: "On a hospital shelf", use: "Yes, first expiry, first out", f: "off", pile: 2,
    say: "A hospital orders and receives it the next day. Hospitals issue the batch that expires first, so older stock is used before this one." },
  { at: 3, day: 140, tag: "Factory restarted", use: "Yes, first expiry, first out", f: "on", pile: 5,
    say: "The factory restarts and the distributor rebuilds its stock. In this illustration the hospital did not run short, because stock upstream covered the gap." },
  { at: 4, day: 150, tag: "Used for patients", use: "Used, with time to spare", f: "on", pile: 6,
    say: "The batch is used with about 19 months of shelf life to spare. Left too long in the wrong place, it would have expired and been written off." },
];
const STATIONS = ["factory", "agent", "warehouse", "hospital", "dose"];
const ST_NAME = { factory: "Manufacturer", agent: "Local distributor", warehouse: "Central warehouse", hospital: "Hospital", dose: "Available" };

function batchRun() {
  const el = $("#run-svg"); if (!el) return;
  const W = Math.max(300, el.clientWidth || 900), vert = W < 640;
  const H = vert ? 750 : 268;
  const pos = STATIONS.map((k, i) => vert ? { x: 46, y: 46 + i * 150 } : { x: 70 + i * (W - 140) / 4, y: 128 });
  // on narrow screens the batch sits under its station's name, so it never covers a label
  const tok = (i) => (vert ? { x: 116, y: pos[i].y + 72 } : { x: pos[i].x, y: 44 });
  RUN.geo = { pos, tok, vert, W, H };
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-labelledby", "run-step");
  const defs = svg.append("defs");
  const hp = defs.append("pattern").attr("id", "runhatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  hp.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#F4E9ED"); hp.append("line").attr("y2", 6).attr("stroke", "#7A2546").attr("stroke-width", 2).attr("stroke-opacity", .45);
  // track
  const line = vert ? `M${pos[0].x},${pos[0].y} V${pos[4].y}` : `M${pos[0].x},${pos[0].y} H${pos[4].x}`;
  svg.append("path").attr("d", line).attr("stroke", "#C9D3D7").attr("stroke-width", 2).attr("stroke-dasharray", "6 6").attr("fill", "none");
  svg.append("path").attr("class", "run-done").attr("d", line).attr("stroke", "#167D83").attr("stroke-width", 3).attr("fill", "none");
  // stations
  const g = svg.selectAll("g.stn").data(STATIONS).join("g").attr("class", "stn").attr("transform", (d, i) => `translate(${pos[i].x},${pos[i].y})`);
  g.append("circle").attr("r", 30).attr("fill", "#fff").attr("stroke", "#AFBCC2");
  g.append("svg").attr("x", -17).attr("y", -17).attr("width", 34).attr("height", 34).attr("viewBox", "0 0 34 34").attr("fill", "none").attr("stroke", "#24333B").attr("stroke-width", 1.6).attr("stroke-linejoin", "round").html((d) => ICON[d].replace(/^<svg[^>]*>|<\/svg>$/g, ""));
  const nameAt = vert ? { x: 44, y: -2, a: "start" } : { x: 0, y: 52, a: "middle" };
  g.append("text").attr("x", nameAt.x).attr("y", nameAt.y).attr("text-anchor", nameAt.a).attr("font-size", 14).attr("font-weight", 600).attr("fill", "#24333B").text((d) => ST_NAME[d]);
  // factory state and distributor stock pile
  const fs = svg.append("g").attr("class", "fstate").attr("transform", vert ? `translate(${pos[0].x + 44},${pos[0].y + 10})` : `translate(${pos[0].x - 58},${pos[0].y + 66})`);
  fs.append("rect").attr("width", 116).attr("height", 22).attr("rx", 4);
  fs.append("text").attr("x", 58).attr("y", 15).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600).attr("letter-spacing", ".05em");
  const pile = svg.append("g").attr("class", "pile").attr("transform", vert ? `translate(${pos[1].x + 44},${pos[1].y + 10})` : `translate(${pos[1].x - 45},${pos[1].y + 66})`);
  pile.selectAll("rect").data(d3.range(6)).join("rect").attr("x", (d) => d * 15).attr("width", 12).attr("height", 14).attr("rx", 2);
  pile.append("text").attr("class", "pile-t").attr("x", 0).attr("y", 30).attr("font-size", 12).attr("fill", "#52626A");
  // the batch token
  const t = svg.append("g").attr("class", "token").attr("transform", `translate(${tok(0).x},${tok(0).y})`);
  t.append("rect").attr("class", "halo").attr("x", -26).attr("y", -24).attr("width", 52).attr("height", 48).attr("rx", 10).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", 1.5);
  t.append("rect").attr("x", -8).attr("y", -15).attr("width", 16).attr("height", 7).attr("rx", 1.5).attr("fill", "#167D83");
  t.append("rect").attr("x", -10).attr("y", -9).attr("width", 20).attr("height", 24).attr("rx", 3).attr("fill", "#E9F0F2").attr("stroke", "#24333B").attr("stroke-width", 1.2);
  t.append("rect").attr("x", -10).attr("y", -1).attr("width", 20).attr("height", 9).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", .8);
  t.append("text").attr("class", "tok-lot").attr("x", 32).attr("y", -6).attr("font-size", 12).attr("font-weight", 600).attr("fill", "#24333B").text("Lot B-2041");
  t.append("text").attr("class", "tok-tag").attr("x", 32).attr("y", 11).attr("font-size", 12).attr("fill", "#52626A");
  t.append("text").attr("class", "tok-hold").attr("x", 0).attr("y", 5).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 700).attr("fill", "#7A2546");
  runShow(RUN.i, true);
}

function runShow(i, instant) {
  if (!RUN.geo) return;
  RUN.i = Math.max(0, Math.min(RUN_STEPS.length - 1, i));
  const st = RUN_STEPS[RUN.i], { pos, tok, vert } = RUN.geo, svg = d3.select("#run-svg svg");
  const dur = instant || reduced() ? 0 : 1100;
  const p = tok(st.at);
  svg.select("g.token").transition().duration(dur).ease(d3.easeCubicInOut).attr("transform", `translate(${p.x},${p.y})`);
  const path = vert ? `M${pos[0].x},${pos[0].y} V${pos[st.at].y}` : `M${pos[0].x},${pos[0].y} H${pos[st.at].x}`;
  svg.select("path.run-done").transition().duration(dur).attr("d", path);
  svg.selectAll("g.stn circle").attr("stroke", (d, k) => (k === st.at ? "#167D83" : k < st.at ? "#7FB3B6" : "#AFBCC2")).attr("stroke-width", (d, k) => (k === st.at ? 3 : 1.2));
  svg.select("g.token text.tok-tag").text(st.tag);
  svg.select("g.token text.tok-hold").text(st.hold ? "HOLD" : "");
  svg.select("g.token rect.halo").attr("stroke-dasharray", st.hold ? "4 3" : null).attr("stroke", st.hold ? "#7A2546" : "#24333B");
  const fs = svg.select("g.fstate");
  fs.select("rect").attr("fill", st.f === "off" ? "url(#runhatch)" : "#E3F0F0").attr("stroke", st.f === "off" ? "#7A2546" : "#167D83");
  fs.select("text").attr("fill", st.f === "off" ? "#7A2546" : "#0F5F64").text(st.f === "off" ? "✕ STOPPED" : "● PRODUCING");
  svg.selectAll("g.pile rect").transition().duration(dur).attr("fill", (d) => (d < st.pile ? "#5B6B73" : "#fff")).attr("stroke", "#5B6B73");
  svg.select("text.pile-t").text(`Distributor stock ≈ ${st.pile} month${st.pile === 1 ? "" : "s"}`);
  // reading panel
  $("#run-step").innerHTML = `<span class="n">Step ${RUN.i + 1} of ${RUN_STEPS.length}</span> ${esc(st.say)}`;
  const left = SHELF - st.day, mo = (d) => (d / 30.4).toFixed(0);
  const bar = (v) => `${(100 * v / SHELF).toFixed(1)}%`;
  $("#run-meter").innerHTML = `
    <div class="rm-row"><span class="k">Day</span><span class="v">${st.day}</span></div>
    <div class="rm-row"><span class="k">Can it be used?</span><span class="v">${esc(st.use)}</span></div>
    <div class="rm-shelf"><span class="k">Shelf life left: <b>${mo(left)} of 24 months</b></span>
      <span class="shelf" aria-hidden="true"><span class="fill" style="width:${bar(left)}"></span><span class="mk" style="left:${bar(SHELF * 2 / 3)}" data-l="import minimum ⅔"></span><span class="mk wine" style="left:${bar(90)}" data-l="near expiry"></span></span></div>`;
  d3.select("#run-prev").attr("disabled", RUN.i === 0 ? "" : null);
  d3.select("#run-next").attr("disabled", RUN.i === RUN_STEPS.length - 1 ? "" : null);
  if (!RUN.timer) d3.select("#run-play").text(RUN.i === RUN_STEPS.length - 1 ? "Replay" : "Play");
  d3.selectAll("#flow button.stage").attr("aria-pressed", (d, k) => String(k === st.at));
}

function runPlay(on) {
  clearInterval(RUN.timer); RUN.timer = null;
  d3.select("#run-play").text(on ? "Pause" : RUN.i === RUN_STEPS.length - 1 ? "Replay" : "Play");
  if (!on) return;
  if (RUN.i === RUN_STEPS.length - 1) runShow(0);
  RUN.timer = setInterval(() => {
    if (RUN.i >= RUN_STEPS.length - 1) { runPlay(false); return; }
    runShow(RUN.i + 1);
  }, reduced() ? 5200 : 4200);
}

function runInit() {
  batchRun();
  d3.select("#run-play").on("click", () => runPlay(!RUN.timer));
  d3.select("#run-next").on("click", () => { runPlay(false); runShow(RUN.i + 1); });
  d3.select("#run-prev").on("click", () => { runPlay(false); runShow(RUN.i - 1); });
  const el = $("#batch-run");
  if (reduced() || !el || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { io.disconnect(); setTimeout(() => runPlay(true), 600); } }), { threshold: 0.5 });
  io.observe(el);
}

// Illustrative batches: each demonstrates one model rule. Not simulation records.
const ST_ICON = {
  ok: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="#167D83"/><path d="M4.6 8.2l2.3 2.3 4.6-4.8" stroke="#fff" stroke-width="1.8" fill="none"/></svg>`,
  wait: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#fff" stroke="#24333B" stroke-width="1.5" stroke-dasharray="2.6 1.8"/><path d="M8 4.2V8l2.6 1.6" stroke="#24333B" stroke-width="1.6" fill="none"/></svg>`,
  hold: `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x=".75" y=".75" width="14.5" height="14.5" rx="2" fill="#7A2546"/><path d="M6 4.5v7M10 4.5v7" stroke="#fff" stroke-width="2"/></svg>`,
  risk: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 15.2 14.5H.8z" fill="#fff" stroke="#24333B" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6v4" stroke="#24333B" stroke-width="1.8"/><circle cx="8" cy="12.2" r="1" fill="#24333B"/></svg>`,
  exp: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="#7A2546"/><path d="M5 5l6 6M11 5l-6 6" stroke="#fff" stroke-width="1.9"/></svg>`,
  rej: `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.8" fill="#fff" stroke="#7A2546" stroke-width="2"/><path d="M3.4 12.6 12.6 3.4" stroke="#7A2546" stroke-width="2"/></svg>`,
};
function batches() {
  const a = D.config.assumptions, q = a.quarantine.receipt_days_range, ne = a.shelf_life.near_expiry_days;
  const B = [
    { k: "ok", img: "tablet", status: "Available", label: "Released, with plenty of shelf life", where: "Hospital 2, pharmacy store", form: "Tablets, blister pack", left: "14 of 24 months", rec: "LD-002 · lot B-2207",
      can: "Yes. It has been inspected, released and is well within date.", why: "Nothing. This is what available stock looks like: released, in date and in the right place.",
      plan: "Keep issuing first expiry, first out, so older batches go first." },
    { k: "wait", img: "vial", status: "Awaiting inspection", label: "In receipt quarantine at the warehouse", where: "Central warehouse, receiving bay", form: "Injection vial, stored at 2 to 8 °C", left: "22 of 24 months", rec: "LD-004 · lot B-0974",
      can: `Not yet. It is physically here but cannot be issued until inspection ends, ${q[0]} to ${q[1]} days after arrival.`, why: "Stock that has arrived is counted on hand, but not as available. Planning on arrival dates alone overstates what can be used.",
      plan: "Plan on delivery time plus inspection time. Avoid relying on a delivery arriving the day it is needed." },
    { k: "hold", img: "bag", status: "Quality hold", label: "Blocked because of a problem at its factory", where: "Central warehouse, segregated area", form: "Infusion bag, 250 mL", left: "16 of 24 months", rec: "LD-006 · lot B-0961",
      can: "No. In the quality hold situation, everything the affected factory made in the past year is quarantined for 6 to 12 months.", why: `Stock from the same factory, wherever it sits, is blocked together. Some held stock is destroyed (an assumed ${Math.round(a.quarantine.quality_destroy_prob * 100)}% chance per batch).`,
      plan: "Only supply from a different factory helps here. A second distributor buying from the same factory does not." },
    { k: "risk", img: "oral", status: "Approaching expiry", label: `Fewer than ${ne} days of shelf life left`, where: "Hospital 5, ward store", form: "Oral solution, 100 mL bottle", left: "64 days", rec: "LD-001 · lot B-0948",
      can: "Yes, for now. It may expire before this hospital uses it.", why: `Under ${ne} days left counts as near expiry. In the model, moving it to another hospital needs approval.`,
      plan: "Move it to a hospital that will use it in time, if one exists, rather than let it expire here." },
    { k: "exp", img: "ampoule", status: "Expired", label: "Past its date on the shelf", where: "Hospital 3, pharmacy store", form: "Ampoule, 2 mL", left: "0 days", rec: "LD-005 · lot B-0388",
      can: "No, and never again. It is written off at its full value.", why: "This is the cost of holding too much stock, or holding it in the wrong place.",
      plan: "Hold less of slow movers, or keep more of the stock at the warehouse, where it can still go to whichever hospital needs it." },
    { k: "rej", img: "capsule", status: "Rejected", label: "Arrived with too little shelf life left", where: "Local distributor, at import", form: "Capsules", left: "10 of 18 months (55%)", rec: "LD-010 · lot B-1170",
      can: "No. The UAE requires imports to arrive with at least two-thirds of their shelf life left.", why: "Old stock upstream can turn into a shortage downstream, even though the medicine exists.",
      plan: "Agree minimum remaining shelf life with suppliers, and watch it in the short-dated deliveries situation." },
  ];
  const wrap = d3.select("#batches");
  wrap.selectAll("button.batch").data(B).join("button").attr("type", "button").attr("class", (d) => `batch b-${d.k}`).attr("aria-pressed", (d, i) => (i === 0 ? "true" : "false"))
    .html((d) => `<span class="pic"><img src="./img/form-${d.img}-480.webp" srcset="./img/form-${d.img}-480.webp 480w, ./img/form-${d.img}-960.webp 960w" sizes="(max-width: 720px) 45vw, 200px" width="480" height="360" alt="" loading="lazy" decoding="async"><span class="seal" aria-hidden="true"></span></span>
      <span class="st">${ST_ICON[d.k]}<span>${esc(d.status)}</span></span><span class="lbl">${esc(d.label)}</span>`)
    .on("click", function (e, d) { wrap.selectAll("button.batch").attr("aria-pressed", "false"); d3.select(this).attr("aria-pressed", "true"); show(d); });
  const show = (d) => {
    $("#inspect-detail").innerHTML = `<div class="id-main"><p class="id-st st">${ST_ICON[d.k]}<span>${esc(d.status)}</span></p><h4>${esc(d.label)}</h4>
      <dl class="id-q"><div><dt>Can it be used?</dt><dd>${esc(d.can)}</dd></div><div><dt>What the problem is</dt><dd>${esc(d.why)}</dd></div><div><dt>What a planner could consider</dt><dd>${esc(d.plan)}</dd></div></dl></div>
      <dl class="id-facts"><dt>Where it is</dt><dd>${esc(d.where)}</dd><dt>Form</dt><dd>${esc(d.form)}</dd><dt>Shelf life left</dt><dd>${esc(d.left)}</dd><dt>Label</dt><dd>${esc(d.rec)} (fictional)</dd><dt>Record</dt><dd>Illustrative example, not a recorded batch</dd></dl>`;
  };
  show(B[0]);
}

// Experience 1 · "The factory stops": one recorded run, replayed day by day, with the network drawn above the chart.
// Data-driven playback: every number comes from the trace files for one medicine, one run.
let stripData = null;
const RP = { day: null, playing: false, timer: null, visible: true };
async function replayExperience(el) {
  if (!el) return;
  if (!stripData) {
    const get = (k) => fetch(`./data/traces/${k}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [a, b] = await Promise.all([get("S1_P0"), get("S1_P1")]);
    if (!a || !b) { el.innerHTML = `<p class="note">Trace files not found.</p>`; return; }
    stripData = { a, b };
  }
  const { a, b } = stripData, ev = (a.events || []).find((e) => e.type === "facility");
  const sku = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku);
  const d0 = a.days[0], d1 = a.days[a.days.length - 1];
  if (RP.day === null) RP.day = d0;
  const short = (t) => t.days.filter((d, i) => t.issued[i] < t.demand[i]);
  const ua = short(a), ub = short(b);
  const hosp = (t, i) => d3.sum(t.h_avail[i]);
  el.innerHTML = vizHead("Experience · the factory stops", `One recorded run of medicine ${esc(sku?.code || "")} through a ${ev?.duration ?? ""}-day factory shutdown. Baseline plan compared with extra warehouse stock.`, `<span class="badge sim">Data-driven playback · one run</span>`) +
    `<div class="rp-ctl"><button type="button" class="btn small" id="rp-play">Play</button><button type="button" class="btn small ghost" id="rp-restart">Restart</button>
      <label class="rp-scrub"><span>Day</span><input type="range" id="rp-day" min="${d0}" max="${d1}" step="1" value="${RP.day}" aria-describedby="rp-read"></label></div>
     <div id="rp-net" class="rp-net"></div><p id="rp-read" class="replay-read" aria-live="polite"></p><div id="rp-chart"></div>
     <p class="note">Units are boxes of this one medicine. Short marks under the chart are days on which some demand at a hospital could not be met.</p>`;
  // network row: four stations whose state follows the day
  const nW = Math.max(300, el.clientWidth || 600), nar = nW < 560, nH = nar ? 128 : 118;
  const net = d3.select("#rp-net").append("svg").attr("viewBox", `0 0 ${nW} ${nH}`).attr("role", "img");
  const st = [["Factory", "factory"], ["Distributor", "agent"], ["Warehouse", "warehouse"], ["Six hospitals", "hospital"]];
  const sx = (i) => 52 + i * ((nW - 104) / 3);
  net.append("line").attr("x1", sx(0)).attr("x2", sx(3)).attr("y1", 40).attr("y2", 40).attr("stroke", "#C9D3D7").attr("stroke-width", 3);
  const flowSeg = net.selectAll("line.seg").data([0, 1, 2]).join("line").attr("class", "seg").attr("x1", (i) => sx(i) + 24).attr("x2", (i) => sx(i + 1) - 24).attr("y1", 40).attr("y2", 40).attr("stroke-width", 3);
  const nodes = net.selectAll("g.st").data(st).join("g").attr("class", "st").attr("transform", (d, i) => `translate(${sx(i)},40)`);
  nodes.append("rect").attr("x", -22).attr("y", -22).attr("width", 44).attr("height", 44).attr("rx", 8).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", 1.6);
  nodes.append("g").attr("transform", "translate(-15,-15)").html((d) => ICON[d[1]].replace("<svg ", `<svg width="30" height="30" `));
  nodes.append("text").attr("y", 40).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 600).text((d) => d[0]);
  const sub = nodes.append("text").attr("y", 57).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", "#52626A");
  const gauge = nodes.filter((d, i) => i > 0).append("g").attr("transform", "translate(26,-22)");
  gauge.append("rect").attr("width", 7).attr("height", 44).attr("fill", "#EEF2F3").attr("stroke", "#9AAAB1");
  const gFill = gauge.append("rect").attr("x", 0).attr("width", 7).attr("fill", "#167D83");
  const maxE0 = d3.max(a.e0_stock), maxW = d3.max(a.days.map((d, i) => a.w_avail[i] + a.w_quar[i])), maxH = d3.max(a.days.map((d, i) => hosp(a, i)));
  // chart
  const cEl = $("#rp-chart"), W = Math.max(300, cEl.clientWidth || 600), narrow = W < 560, H = narrow ? 250 : 260, m = { l: 50, r: 12, t: 26, b: 26 };
  const gap = 30, h1 = 70, top2 = m.t + h1 + gap, h2 = H - top2 - m.b - 20;
  const x = d3.scaleLinear().domain([d0, d1]).range([m.l, W - m.r]);
  const svg = d3.select(cEl).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", `Two years of one medicine in a factory shutdown. Distributor stock falls during the shutdown and recovers; usable stock at the warehouse and hospitals stays above zero. Days with unmet demand: ${ua.length} in the baseline, ${ub.length} with extra warehouse stock.`);
  const pat = svg.append("defs").append("pattern").attr("id", "rphatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#F4E9ED"); pat.append("line").attr("y2", 6).attr("stroke", "#7A2546").attr("stroke-opacity", .3).attr("stroke-width", 2);
  if (ev) {
    svg.append("rect").attr("x", x(ev.onset)).attr("width", x(ev.end) - x(ev.onset)).attr("y", m.t).attr("height", top2 + h2 - m.t).attr("fill", "url(#rphatch)");
    svg.append("text").attr("x", x(ev.onset) + 4).attr("y", m.t + 12).attr("font-size", 12).attr("fill", "#7A2546").attr("font-weight", 600).text(narrow ? "factory stopped" : `factory stopped, days ${ev.onset} to ${ev.end}`);
    if (ev.planner_knows != null) {
      svg.append("line").attr("x1", x(ev.planner_knows)).attr("x2", x(ev.planner_knows)).attr("y1", top2).attr("y2", top2 + h2).attr("stroke", "#24333B").attr("stroke-dasharray", "3 3");
      svg.append("text").attr("x", x(ev.planner_knows) + 4).attr("y", top2 + 12).attr("font-size", 12).attr("fill", "#24333B").text(narrow ? `day ${ev.planner_knows}: emergency order` : `day ${ev.planner_knows}: planner learns, emergency order placed`);
    }
  }
  const y1 = d3.scaleLinear().domain([0, maxE0 * 1.05]).range([m.t + h1, m.t + 16]);
  svg.append("path").attr("d", d3.area().x((d, i) => x(a.days[i])).y0(y1(0)).y1((d) => y1(d))(a.e0_stock)).attr("fill", "#DCE6E9");
  svg.append("path").attr("d", d3.line().x((d, i) => x(a.days[i])).y((d) => y1(d))(a.e0_stock)).attr("fill", "none").attr("stroke", "#5B6B73").attr("stroke-width", 1.5);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y1).ticks(2).tickFormat(d3.format("~s")));
  svg.append("text").attr("x", m.l).attr("y", m.t - 8).attr("font-size", 12.5).attr("font-weight", 600).text("Distributor's stock, units");
  const avail = (t) => t.days.map((d, i) => t.w_avail[i] + hosp(t, i)), sa = avail(a), sb = avail(b);
  const y2 = d3.scaleLinear().domain([0, d3.max([...sa, ...sb]) * 1.08]).range([top2 + h2, top2 + 4]);
  const ln = (arr) => d3.line().x((d, i) => x(a.days[i])).y((d) => y2(d))(arr);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y2).ticks(3).tickFormat(d3.format("~s")));
  svg.append("path").attr("d", ln(sb)).attr("fill", "none").attr("stroke", "#167D83").attr("stroke-width", 2);
  svg.append("path").attr("d", ln(sa)).attr("fill", "none").attr("stroke", "#24333B").attr("stroke-width", 1.3).attr("stroke-dasharray", "5 3");
  svg.append("text").attr("x", m.l).attr("y", top2 - 8).attr("font-size", 12.5).attr("font-weight", 600).text(narrow ? "Usable stock downstream, units" : "Usable stock at the warehouse and hospitals, units");
  const tickY = top2 + h2 + 3;
  svg.selectAll("rect.ua").data(ua).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY).attr("width", 2).attr("height", 6).attr("fill", "#24333B");
  svg.selectAll("rect.ub").data(ub).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY + 8).attr("width", 2).attr("height", 6).attr("fill", "#167D83");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickFormat((d) => `day ${d}`));
  const cur = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", "#24333B").attr("stroke-width", 1.5);
  d3.select(cEl).append("div").attr("class", "legend").html(`<span><i style="border-top:2px dashed #24333B;height:0;vertical-align:4px"></i>Baseline (dashed)</span><span><i style="background:#167D83;height:3px;vertical-align:3px"></i>Extra warehouse stock (solid)</span><span><i style="background:#F4E9ED;border:1px solid #7A2546"></i>Shutdown (hatched)</span>`);
  const set = (day) => {
    RP.day = Math.max(d0, Math.min(d1, Math.round(day)));
    const i = Math.max(0, a.days.indexOf(RP.day)), inShut = ev && RP.day >= ev.onset && RP.day <= ev.end;
    const shortA = a.issued[i] < a.demand[i];
    cur.attr("x1", x(RP.day)).attr("x2", x(RP.day));
    $("#rp-day").value = RP.day;
    const lv = [null, a.e0_stock[i] / maxE0, (a.w_avail[i] + a.w_quar[i]) / maxW, hosp(a, i) / maxH];
    gFill.attr("y", (d) => { const k = st.indexOf(d); return 44 - 44 * Math.min(1, lv[k] || 0); }).attr("height", (d) => 44 * Math.min(1, lv[st.indexOf(d)] || 0));
    nodes.select("rect").attr("stroke", (d, k) => (k === 0 && inShut ? "#7A2546" : "#24333B")).attr("stroke-dasharray", (d, k) => (k === 0 && inShut ? "4 3" : null)).attr("fill", (d, k) => (k === 0 && inShut ? "#F4E9ED" : "#fff"));
    sub.text((d, k) => [inShut ? "STOPPED" : "making batches", `${n0(a.e0_stock[i])} units`, `${n0(a.w_avail[i])} usable${a.w_quar[i] ? ` + ${n0(a.w_quar[i])} held` : ""}`, shortA ? "short today" : `${n0(hosp(a, i))} usable`][k]);
    flowSeg.attr("stroke", (k) => (k === 0 && inShut ? "#7A2546" : "#167D83")).attr("stroke-dasharray", (k) => (k === 0 && inShut ? "2 5" : null));
    net.attr("aria-label", `Day ${RP.day}, baseline plan: factory ${inShut ? "stopped" : "running"}; distributor ${n0(a.e0_stock[i])} units; warehouse ${n0(a.w_avail[i])} usable; hospitals ${n0(hosp(a, i))} usable.`);
    $("#rp-read").innerHTML = `<b>Day ${RP.day}</b>${inShut ? ` · <span class="shut">factory stopped</span>` : ""} · days short so far: baseline <b>${ua.filter((d) => d <= RP.day).length}</b>, extra stock <b>${ub.filter((d) => d <= RP.day).length}</b>${inShut ? " · the distributor's stored stock keeps supplying" : ""}${ev && RP.day >= ev.planner_knows && RP.day < ev.planner_knows + 10 ? " · the planner has learned of the shutdown and ordered up to 60 days of demand" : ""}`;
  };
  const stop = () => { RP.playing = false; clearInterval(RP.timer); RP.timer = null; const p = $("#rp-play"); if (p) p.textContent = RP.day >= d1 ? "Replay" : "Play"; };
  const play = () => {
    if (RP.day >= d1) RP.day = d0;
    RP.playing = true; $("#rp-play").textContent = "Pause";
    const step = reduced() ? 30 : 3;
    RP.timer = setInterval(() => { if (!RP.visible) return; set(RP.day + step); if (RP.day >= d1) stop(); }, reduced() ? 400 : 40);
  };
  d3.select("#rp-play").on("click", () => (RP.playing ? stop() : play()));
  d3.select("#rp-restart").on("click", () => { stop(); set(d0); play(); });
  d3.select("#rp-day").on("input", function () { stop(); set(+this.value); stop(); });
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { RP.visible = e[0].isIntersecting; }).observe(el);
  stop(); set(RP.day);
}

// Experience 3 · ageing inventory: the recorded batches at the central warehouse, every 15 days, with the batch issued next under FEFO.
// Data-driven playback of one medicine, one run (normal operations, baseline plan), plus physical versus usable stock (9.5)
// and, for all 150 medicines, how much shelf life was left when stock was issued (9.6).
const SH = { k: null, timer: null };
async function shelfExperience() {
  const el = $("#shelf-x"); if (!el) return;
  const t = SH.t || (SH.t = await fetch("./data/traces/S0_P0.json").then((r) => (r.ok ? r.json() : null)).catch(() => null));
  if (!t) { el.innerHTML = `<p class="note">Trace file not found.</p>`; return; }
  const snaps = Object.keys(t.snapshots).map(Number).sort((p, q) => p - q);
  if (SH.k === null) SH.k = snaps[Math.min(8, snaps.length - 1)];
  const sku = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku), ne = D.config.assumptions.shelf_life.near_expiry_days;
  el.innerHTML = `<div class="vh"><div><h4>Inside the central warehouse</h4><p>Medicine ${esc(sku?.code || "")}, normal operations, baseline plan. One recorded run, shown every 15 days.</p></div><span class="badge sim">Data-driven playback · one run</span></div>
    <div class="rp-ctl"><button type="button" class="btn small" id="sh-play">Play</button>
      <label class="rp-scrub"><span>Day</span><input type="range" id="sh-day" min="0" max="${snaps.length - 1}" step="1" value="${snaps.indexOf(SH.k)}" aria-describedby="sh-read"></label></div>
    <p id="sh-read" class="replay-read" aria-live="polite"></p>
    <div class="shelf-grid"><div id="sh-batches"></div><div id="sh-gap"></div></div><div id="sh-hist"></div>`;
  // 9.5 · physical versus usable at the warehouse over two years
  const gEl = $("#sh-gap"), W = Math.max(280, gEl.clientWidth || 420), H = 220, m = { l: 48, r: 10, t: 28, b: 26 };
  const x = d3.scaleLinear().domain(d3.extent(t.days)).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, d3.max(t.days.map((d, i) => t.w_avail[i] + t.w_quar[i])) * 1.05]).range([H - m.b, m.t]);
  const gs = d3.select(gEl).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", `Physical stock at the warehouse split into usable and held for inspection. On average ${n0(d3.mean(t.w_quar))} of ${n0(d3.mean(t.days.map((d, i) => t.w_avail[i] + t.w_quar[i])))} units on hand were waiting for inspection.`);
  const gp = gs.append("defs").append("pattern").attr("id", "qhatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  gp.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"); gp.append("line").attr("y2", 6).attr("stroke", "#5B6B73").attr("stroke-width", 2);
  gs.append("text").attr("x", m.l).attr("y", 14).attr("font-size", 12.5).attr("font-weight", 600).text("On the shelf is not the same as usable");
  gs.append("path").attr("d", d3.area().x((d, i) => x(t.days[i])).y0((d, i) => y(t.w_avail[i])).y1((d, i) => y(t.w_avail[i] + t.w_quar[i]))(t.days)).attr("fill", "url(#qhatch)").attr("stroke", "#5B6B73").attr("stroke-width", .6);
  gs.append("path").attr("d", d3.area().x((d, i) => x(t.days[i])).y0(y(0)).y1((d, i) => y(t.w_avail[i]))(t.days)).attr("fill", "#167D83").attr("fill-opacity", .85);
  gs.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(4).tickFormat((d) => `day ${d}`));
  gs.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickFormat(d3.format("~s")));
  const gc = gs.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", "#24333B").attr("stroke-width", 1.5);
  d3.select(gEl).append("div").attr("class", "legend").html(`<span><i style="background:#167D83"></i>Released, usable (solid)</span><span><i style="background:repeating-linear-gradient(45deg,#fff 0 2px,#5B6B73 2px 4px)"></i>On the shelf, waiting for inspection (hatched)</span>`);
  // the batches themselves
  const bEl = $("#sh-batches");
  const draw = () => {
    const snap = t.snapshots[SH.k], loc = snap.locations.find((l) => l.site === 0) || { batches: [] };
    const bs = [...loc.batches].sort((p, q) => p.exp - q.exp);
    const next = bs.find((b) => b.hold === "released");
    const BW = Math.max(280, bEl.clientWidth || 420), rh = 22, top = 34, BH = top + Math.max(4, bs.length) * rh + 34, lw = 92;
    const mxRem = Math.max(800, d3.max(bs, (b) => b.remaining) || 0);
    const bx = d3.scaleLinear().domain([0, mxRem]).range([lw, BW - 70]);
    const svg = d3.select(bEl).html("").append("svg").attr("viewBox", `0 0 ${BW} ${BH}`).attr("role", "img")
      .attr("aria-label", `Day ${SH.k}: ${bs.length} batches at the warehouse, sorted by expiry. ${next ? `Next to be issued: batch ${next.bid} with ${next.remaining} days left.` : "No released batch."} ${bs.filter((b) => b.hold !== "released").length} waiting for inspection.`);
    svg.append("text").attr("x", 0).attr("y", 14).attr("font-size", 12.5).attr("font-weight", 600).text(BW < 480 ? "Batches on the shelf, by shelf life left" : "Batches on the warehouse shelf, by days of shelf life left");
    svg.append("rect").attr("x", bx(0)).attr("y", top - 6).attr("width", bx(ne) - bx(0)).attr("height", BH - top - 22).attr("fill", "#F4E9ED");
    svg.append("text").attr("x", bx(0) + 3).attr("y", top + 6).attr("font-size", 12).attr("fill", "#7A2546").text(`< ${ne} d: near expiry`);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${BH - 22})`).call(d3.axisBottom(bx).ticks(4).tickFormat((d) => `${d} d`));
    if (!bs.length) svg.append("text").attr("x", lw).attr("y", top + 30).attr("font-size", 13).text("No stock at the warehouse on this day.");
    bs.forEach((b, i) => {
      const yy = top + 10 + i * rh, held = b.hold !== "released", isNext = b === next;
      svg.append("text").attr("x", lw - 8).attr("y", yy + 12).attr("text-anchor", "end").attr("font-size", 12).attr("font-weight", isNext ? 700 : 400).text(isNext ? "Issued next" : held ? "Inspection" : `Batch ${b.bid}`);
      svg.append("rect").attr("x", bx(0)).attr("y", yy).attr("width", Math.max(2, bx(b.remaining) - bx(0))).attr("height", 16).attr("rx", 2)
        .attr("fill", held ? "url(#qhatch2)" : isNext ? "#0F5F64" : "#6FB3B7").attr("stroke", held ? "#5B6B73" : isNext ? "#24333B" : null).attr("stroke-width", isNext ? 2 : 1);
      svg.append("text").attr("x", bx(b.remaining) + 6).attr("y", yy + 12).attr("font-size", 12).text(`${b.remaining} d · ${n0(b.qty)}`);
    });
    const p2 = svg.append("defs").append("pattern").attr("id", "qhatch2").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
    p2.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"); p2.append("line").attr("y2", 6).attr("stroke", "#5B6B73").attr("stroke-width", 2);
    gc.attr("x1", x(SH.k)).attr("x2", x(SH.k));
    const tot = d3.sum(bs, (b) => b.qty), hq = d3.sum(bs.filter((b) => b.hold !== "released"), (b) => b.qty);
    $("#sh-read").innerHTML = `<b>Day ${SH.k}</b> · ${bs.length} batches, ${n0(tot)} units on the shelf, of which <b>${n0(hq)}</b> are waiting for inspection. First expiry, first out: ${next ? `the batch with <b>${next.remaining} days</b> left goes next.` : "nothing released yet."}`;
    $("#sh-day").value = snaps.indexOf(SH.k);
  };
  const stop = () => { clearInterval(SH.timer); SH.timer = null; const p = $("#sh-play"); if (p) p.textContent = SH.k === snaps[snaps.length - 1] ? "Replay" : "Play"; };
  d3.select("#sh-play").on("click", () => {
    if (SH.timer) return stop();
    if (SH.k === snaps[snaps.length - 1]) { SH.k = snaps[0]; draw(); }
    $("#sh-play").textContent = "Pause";
    SH.timer = setInterval(() => { const i = snaps.indexOf(SH.k) + 1; if (i >= snaps.length) { stop(); return; } SH.k = snaps[i]; draw(); }, reduced() ? 1200 : 700);
  });
  d3.select("#sh-day").on("input", function () { stop(); SH.k = snaps[+this.value]; draw(); stop(); });
  draw();
  // 9.6 · shelf life left at issue, all medicines
  const hist = D.diagnostics?.issue_shelf_hist; const hEl = $("#sh-hist");
  if (!hist) { hEl.innerHTML = ""; return; }
  const sets = [["S0", "Normal operations"], ["S5", "Short-dated deliveries"]];
  const HW = Math.max(280, hEl.clientWidth || 700), narrowH = HW < 560, bins = 9, HH = 230, hm = { l: 44, r: 10, t: 34, b: 40 };
  const shares = sets.map(([s]) => { const u = hist.units[s].P0, tt = d3.sum(u); return u.slice(0, bins).map((v) => v / tt); });
  const hx = d3.scaleBand().domain(d3.range(bins)).range([hm.l, HW - hm.r]).padding(0.18), sub2 = d3.scaleBand().domain([0, 1]).range([0, hx.bandwidth()]).padding(0.08);
  const hy = d3.scaleLinear().domain([0, d3.max(shares.flat()) * 1.1]).range([HH - hm.b, hm.t]);
  const hs = d3.select(hEl).html(`<div class="vh"><div><h4>How much shelf life was left when medicines were issued</h4><p>All 150 medicines, baseline plan, share of units issued, six runs. 90-day groups.</p></div><span class="badge sim">Simulation output</span></div>`).append("svg").attr("viewBox", `0 0 ${HW} ${HH}`).attr("role", "img")
    .attr("aria-label", sets.map(([s, n], j) => `${n}: ${pct(d3.sum(shares[j].slice(0, 1)))} issued with under 90 days left`).join("; "));
  const hp = hs.append("defs").append("pattern").attr("id", "hh").attr("width", 5).attr("height", 5).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  hp.append("rect").attr("width", 5).attr("height", 5).attr("fill", "#F4E9ED"); hp.append("line").attr("y2", 5).attr("stroke", "#7A2546").attr("stroke-width", 2);
  shares.forEach((sh, j) => sh.forEach((v, i) => hs.append("rect").attr("x", hx(i) + sub2(j)).attr("y", hy(v)).attr("width", sub2.bandwidth()).attr("height", hy(0) - hy(v)).attr("fill", j ? "url(#hh)" : "#167D83").attr("stroke", j ? "#7A2546" : null)));
  hs.append("g").attr("class", "axis").attr("transform", `translate(0,${HH - hm.b})`).call(d3.axisBottom(hx).tickFormat((i) => (narrowH ? (i % 2 ? "" : `${i * 90}`) : `${i * 90}–${i * 90 + 89}`)));
  hs.append("text").attr("x", HW - hm.r).attr("y", HH - 6).attr("text-anchor", "end").attr("font-size", 12).attr("fill", "#52626A").text("Days of shelf life left at issue →");
  hs.append("g").attr("class", "axis").attr("transform", `translate(${hm.l},0)`).call(d3.axisLeft(hy).ticks(4).tickFormat(d3.format(".0%")));
  d3.select(hEl).append("div").attr("class", "legend").html(`<span><i style="background:#167D83"></i>Normal operations (solid)</span><span><i style="background:#F4E9ED;border:1px solid #7A2546"></i>Short-dated deliveries (hatched)</span>`);
}

// ---------------------------------------------------------------- C · planning laboratory
const LAB = { scn: "S1", buffer: 1, share: 0, source: "single", metric: "uncovered_dde", mode: "main" };
const policyOf = () => (!LAB.buffer ? "P0" : !LAB.share ? "P1" : LAB.source === "dual" ? "P3" : LAB.source === "indep" ? "P4" : "P2");

function lab() {
  d3.select("#lab-scn").selectAll("button").data(Object.keys(SCN)).join("button").attr("type", "button").attr("class", "chip")
    .text((s) => SCN[s]).attr("aria-pressed", (s) => String(s === LAB.scn)).on("click", (e, s) => { LAB.scn = s; updateLab(); });
  labMode();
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
  // The main experiment only has the five nested plans, so leaving exploratory mode snaps back to the nearest one.
  if (LAB.mode === "main") { if (!LAB.buffer) LAB.share = 0; if (!LAB.share) LAB.source = "single"; }
  d3.selectAll("#lab-scn button").attr("aria-pressed", (s) => String(s === LAB.scn));
  opt("#lab-buffer", [{ v: 0, t: "Standard safety stock", s: "What a competent planner already holds" }, { v: 1, t: "Up to 60 extra days", s: "60 days for the most exposed medicines, 30 for some, none for the rest" }], LAB.buffer,
    (v) => { LAB.buffer = v; if (!v && LAB.mode === "main") { LAB.share = 0; LAB.source = "single"; } updateLab(); });
  const FX = LAB.mode === "fact";
  const nt = "not tested at that specific scope in the main experiment. The exploratory mode above has it, at a smaller scope";
  const needBuf = LAB.buffer || FX ? null : `sharing without extra stock was ${nt}`;
  opt("#lab-share", [{ v: 0, t: "No", s: "Each hospital manages its own stock" }, { v: 1, t: "Yes", s: "Hospitals rebalance stock between each other", off: needBuf }], LAB.share,
    (v) => { LAB.share = v; if (!v && !FX) LAB.source = "single"; updateLab(); });
  const needShare = (LAB.share && LAB.buffer) || FX ? null : `this source without extra stock and sharing was ${nt}`;
  opt("#lab-source", [
    { v: "single", t: "One distributor", s: "Each medicine has one local distributor" },
    { v: "dual", t: "Add a second distributor", s: "Split 50/50; both buy from the same factories", off: needShare },
    { v: "indep", t: "Add an independent manufacturer", s: "30% from another factory, 8% dearer, for 60% of medicines", off: needShare }], LAB.source,
    (v) => { LAB.source = v; updateLab(); });
  d3.selectAll("#lab .waterfall, #lab .lab-more").style("display", FX ? "none" : null);
  if (FX) return updateFactorial();
  const P = policyOf();
  $("#lab-policy").innerHTML = `This plan is <b>${P}</b> in the research: ${esc(POLICY[P].line)}`;
  const base = L[LAB.scn].P0, cur = L[LAB.scn][P];
  const cut = 1 - cur.uncovered_dde / base.uncovered_dde;
  const WHY = {
    P1: "More stock waits at the central warehouse, so when supply slows or demand jumps there is more to draw on.",
    P2: "Hospitals can also move stock to where it is needed. On top of the extra stock, this adds little, because the warehouse already rebalances supply.",
    P3: "A second distributor covers the times the first one has an outage. Both buy from the same factories, so it cannot replace the supply of a factory that stops.",
    P4: "Part of the supply comes from a different manufacturer. That keeps flowing when the main factory has a problem, at an 8% price premium.",
  };
  const SHUT_P3 = Object.fromEntries(["S1", "S6"].filter((k) => STP[k]?.["P3-P2"]).map((k) => [k, `Here it still cuts unmet demand by a further ${n0(-STP[k]["P3-P2"].uncovered_dde.mean)} demand-day equivalents on top of sharing, about the same as in normal operations (${n0(-STP.S0["P3-P2"].uncovered_dde.mean)}). The stopped factory supplies both distributors, so this cut points to the ordinary distributor outages that also happen during the shutdown run.`]));
  const SCN_WHY = {
    S2: "In a quality hold, the held factory's stock is blocked wherever it sits, including the extra stock built from it.",
    S5: "With short-dated deliveries, extra stock arrives already old, so it cannot be held long before it expires.",
  };
  const change = cut >= 0.005 ? `cuts unmet demand by <b>${pct(cut)}</b>` : cut <= -0.005 ? `<b>increases</b> unmet demand by <b>${pct(-cut)}</b>` : "leaves unmet demand about the same";
  $("#lab-verdict").innerHTML = `<span class="v-scn"><b>${esc(SCN[LAB.scn])}.</b> ${esc(SCN_LINE[LAB.scn])}</span>` + (P === "P0"
    ? `<span class="v-main">This is the baseline plan. Add a step on the left to see what it changes.</span>`
    : `<span class="v-main">Compared with the baseline, this plan ${change} and holds <b>${aedM(cur.avg_inventory_aed - base.avg_inventory_aed)}</b> more stock on average.</span>
       <span class="v-why"><b>Why:</b> ${esc(WHY[P])}${SCN_WHY[LAB.scn] && P !== "P4" ? ` ${esc(SCN_WHY[LAB.scn])}` : ""}${P === "P3" && SHUT_P3[LAB.scn] ? ` ${esc(SHUT_P3[LAB.scn])}` : ""}</span>`);
  const pair = (bv, pv, f, cap) => {
    const mx = Math.max(bv, pv) || 1, w = (v) => `${Math.max(1.5, 100 * v / mx).toFixed(1)}%`, k = LAB.bi = (LAB.bi || 0) + 1;
    return `<div class="pair" role="img" aria-label="${esc(cap)}: baseline ${esc(f(bv))}, ${P === "P0" ? "same plan" : `this plan ${esc(f(pv))}`}">
      <div class="pr"><span class="pl">Baseline</span><span class="pb base" data-k="b${k}" data-w="${w(bv)}"></span><span class="pv">${esc(f(bv))}</span></div>
      <div class="pr"><span class="pl">This plan</span><span class="pb plan" data-k="p${k}" data-w="${w(pv)}"></span><span class="pv">${esc(f(pv))}</span></div></div>`;
  };
  LAB.bi = 0;
  const yr = [["Carrying cost of stock", "annual_carrying_cost_aed", "10% of stock value, assumed"], ["Expired and written off", "expiry_per_year_aed", "simulated"], ["Emergency and premium buying", "premium_per_year_aed", "simulated"]];
  const RISK = {
    P0: "The baseline holds standard safety stock only.",
    P1: "More stock on the shelf means more can expire if demand is lower than planned.",
    P2: "Transfers of near-expiry or high-value stock need approval in the model. Controlled medicines are never moved.",
    P3: "Its benefit rests mostly on an assumed outage rate of about one a year. Read finding 05 before relying on it.",
    P4: "Only 60% of medicines have an independent manufacturer, and it takes 120 days to qualify one.",
  };
  $("#lab-q").innerHTML = `
    <section class="q"><h3><span class="qn">1</span>How much demand can we meet?</h3>
      <p class="qv">${d3.format(".2%")(base.fill_rate)}${P === "P0" ? "" : ` <small>→</small> ${d3.format(".2%")(cur.fill_rate)}`}</p><p class="qs">of demand met on the day</p>
      ${pair(base.uncovered_dde, cur.uncovered_dde, n0, "Unmet demand")}
      <p class="qn-note">Unmet demand over two years, in <abbr title="One day of average demand for one medicine at one hospital that could not be met">demand-day equivalents</abbr>: one day of average demand for one medicine at one hospital. Not a count of patients or calendar days.</p></section>
    <section class="q"><h3><span class="qn">2</span>How much money must we invest in inventory?</h3>
      <p class="qv">${aedM(cur.avg_inventory_aed)}</p><p class="qs">average value of stock on hand, warehouse and hospitals</p>
      ${pair(base.avg_inventory_aed, cur.avg_inventory_aed, (v) => `AED ${d3.format(",.2f")(v / 1e6)}M`, "Average stock value")}
      ${P === "P0" ? "" : `<p class="qv-sub">Extra working capital tied up: <b>${aedM(cur.avg_inventory_aed - base.avg_inventory_aed)}</b></p>`}
      <p class="qn-note">A level that is held all the time, like money in a savings account. It is not spent each year.</p></section>
    <section class="q"><h3><span class="qn">3</span>What additional costs and risks does that decision create?</h3>
      <table class="yr"><caption class="sr">Yearly costs, baseline and this plan</caption><thead><tr><th scope="col">Per year</th><th scope="col" class="num">Baseline</th><th scope="col" class="num">This plan</th></tr></thead><tbody>
      ${yr.map(([t, k, n]) => `<tr><th scope="row">${t}<span>${n}</span></th><td class="num">${aedShort(base[k])}</td><td class="num">${P === "P0" ? "same" : aedShort(cur[k])}</td></tr>`).join("")}</tbody></table>
      <p class="qn-note"><b>Risk:</b> ${esc(RISK[P])}</p></section>`;
  LAB.w = LAB.w || {};
  const bars = [...document.querySelectorAll("#lab-q .pb")];
  bars.forEach((b) => { b.style.width = LAB.w[b.dataset.k] || (reduced() ? b.dataset.w : "0%"); });
  requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b) => { b.style.width = b.dataset.w; LAB.w[b.dataset.k] = b.dataset.w; })));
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
    `<p><b>Stock value is not a yearly cost.</b> The cost of carrying stock is estimated here at an assumed 10% of its value a year, an opportunity cost rather than cash spent. Expiry and buying costs are simulated over two years and shown per year.</p>`,
  ];
  if (["P0", "P1", "P2", "P3"].includes(P) && L[LAB.scn].P0.premium_per_year_aed > 0) notes.push(`<p><b>Emergency buying is the same for P0 to P3</b> by design: when a disruption is announced, every plan places the same emergency order. Only the independent manufacturer adds a price premium.</p>`);
  if (P === "P3") notes.push(`<p><b>Read with care:</b> the second distributor's added benefit depends almost entirely on the assumed distributor outages (about one a year). In a six-run check of normal operations, its further cut on top of sharing fell from about ${n0(-(D.diagnostics?.outages?.results?.with_outages?.P3_minus_P2?.mean ?? 0))} to ${n0(-(D.diagnostics?.outages?.results?.outages_off?.P3_minus_P2?.mean ?? 0))} demand-day equivalents when those outages were switched off (finding 05). Both distributors buy from the same factories, so it does not help when a factory stops.</p>`);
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

// Exploratory mode: the smaller every-combination experiment (40 medicines, 3 runs). Kept apart from the main experiment.
const FSRC = { single: "single", dual: "dual_agent", indep: "independent" };
const fKey = (b, r, s) => `F-B${b}-R${r}-${FSRC[s]}`;
const MAIN_OF = { "F-B0-R0-single": "P0", "F-B1-R0-single": "P1", "F-B1-R1-single": "P2", "F-B1-R1-dual_agent": "P3", "F-B1-R1-independent": "P4" };
const fCell = (s, k) => (D.factorial?.cells || []).find((c) => c.scenario === s && c.policy === k);

function labMode() {
  const seg = d3.select("#lab-mode");
  seg.selectAll("button").data([["main", "Main experiment", "150 medicines · 6 runs"], ["fact", "Exploratory: every combination", "40 medicines · 3 runs"]]).join("button").attr("type", "button")
    .attr("aria-pressed", (d) => String(d[0] === LAB.mode)).html((d) => `<b>${d[1]}</b><span>${d[2]}</span>`)
    .on("click", (e, d) => { LAB.mode = d[0]; seg.selectAll("button").attr("aria-pressed", (q) => String(q[0] === LAB.mode)); updateLab(); });
}

function updateFactorial() {
  const S = LAB.scn, k = fKey(LAB.buffer, LAB.share, LAB.source), base = fCell(S, "F-B0-R0-single"), cur = fCell(S, k);
  const inMain = MAIN_OF[k];
  $("#lab-policy").innerHTML = `Exploratory combination <b>${esc(k)}</b>${inMain ? `, the same plan as <b>${inMain}</b> in the main experiment` : ", not tested at the main experiment's scope"}.`;
  if (!base || !cur) { $("#lab-verdict").innerHTML = `<span class="v-main">This combination was not run.</span>`; $("#lab-q").innerHTML = ""; return; }
  const cut = 1 - cur.uncovered_dde / base.uncovered_dde;
  const change = cut >= 0.005 ? `cuts unmet demand by <b>${pct(cut)}</b>` : cut <= -0.005 ? `<b>increases</b> unmet demand by <b>${pct(-cut)}</b>` : "leaves unmet demand about the same";
  $("#lab-verdict").innerHTML = `<span class="v-scn"><b>${esc(SCN[S])}.</b> ${esc(SCN_LINE[S])}</span><span class="v-main">${k === "F-B0-R0-single" ? "This is the starting combination: no extra stock, no sharing, one distributor." : `Compared with the starting combination in the same smaller experiment, this one ${change} and holds <b>${aedShort(cur.avg_inventory_aed - base.avg_inventory_aed)}</b> more stock on average.`}</span>
    <span class="v-why"><b>Read with care:</b> 40 medicines and 3 runs per combination, with no paired intervals. Compare these numbers only with each other, never with the main experiment's.</span>`;
  const sdN = (c, m) => `${n0(c[m])} <small>± ${n0(c[m + "_sd"] || 0)}</small>`;
  const rows = ["single", "dual", "indep"].flatMap((src) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([b, r]) => ({ b, r, src, k: fKey(b, r, src) })));
  const cells = rows.map((q) => ({ ...q, c: fCell(S, q.k) })).filter((q) => q.c);
  const mx = d3.max(cells, (q) => q.c.uncovered_dde);
  $("#lab-q").innerHTML = `<section class="q q-wide"><h3><span class="qn">1</span>Unmet demand for every combination, ${esc(SCN[S].toLowerCase())}</h3>
    <p class="qs">Demand-day equivalents over two years, mean of 3 runs ± standard deviation. Your combination is outlined.</p>
    <div class="fx">${cells.map((q) => `<div class="fx-row${q.k === k ? " on" : ""}"><span class="fx-l">${q.b ? "Extra stock" : "Standard stock"} · ${q.r ? "sharing" : "no sharing"} · ${{ single: "one distributor", dual: "two distributors", indep: "independent maker" }[q.src]}${MAIN_OF[q.k] ? ` <span class="badge sim">also ${MAIN_OF[q.k]}</span>` : ""}</span>
      <span class="fx-b"><span style="width:${Math.max(1, 100 * q.c.uncovered_dde / mx).toFixed(1)}%"></span></span><span class="fx-v">${sdN(q.c, "uncovered_dde")}</span></div>`).join("")}</div></section>
    <section class="q"><h3><span class="qn">2</span>Money held in stock</h3><p class="qv">${aedM(cur.avg_inventory_aed)}</p><p class="qs">average value, warehouse and hospitals (40 medicines)</p><p class="qn-note">Starting combination: ${aedM(base.avg_inventory_aed)}. A level, not a yearly cost.</p></section>
    <section class="q"><h3><span class="qn">3</span>Expiry</h3><p class="qv">${aedShort(cur.expiry_aed / 2)} <small>a year</small></p><p class="qs">written off at the warehouse and hospitals</p><p class="qn-note">Starting combination: ${aedShort(base.expiry_aed / 2)} a year.</p></section>`;
}

// Text colour for a coloured cell: white or ink, whichever contrasts more (null if neither reaches 4.5:1).
function inkOn(bg) {
  const c = d3.rgb(bg), lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b), Li = 0.0315;
  const cw = 1.05 / (L + 0.05), ci = (L + 0.05) / (Li + 0.05);
  // neither reaches 4.5:1 on mid-tones: the caller then puts the number on a light label
  return Math.max(cw, ci) < 4.5 ? null : cw >= ci ? "#fff" : "#24333B";
}
// 9.9 · plan by situation matrix. An untested cell is hatched and says so; it never reads as zero.
const MX = { mode: "main" };
function chartMatrix(el) {
  if (!el) return;
  MX.el = el;
  const SC = Object.keys(SCN), rows = ["single", "dual", "indep"].flatMap((src) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([b, r]) => ({ b, r, src, k: fKey(b, r, src) })));
  const host = d3.select(el).html(`<h3>Every combination in every situation</h3><p class="note">Change in unmet demand compared with the starting plan (standard stock, no sharing, one distributor) in the same situation and the same experiment. Hatched cells were not tested at that scope: they are not zero.</p>`);
  const seg = host.append("div").attr("class", "seg").attr("role", "group").attr("aria-label", "Experiment");
  seg.selectAll("button").data([["main", "Main experiment (150 medicines, 6 runs)"], ["fact", "Exploratory (40 medicines, 3 runs)"]]).join("button").attr("type", "button").attr("aria-pressed", (d) => String(d[0] === MX.mode)).text((d) => d[1]).on("click", (e, d) => { MX.mode = d[0]; chartMatrix(el); });
  const val = (q, s) => {
    if (MX.mode === "main") { const p = MAIN_OF[q.k]; return p ? { v: L[s][p].uncovered_dde / L[s].P0.uncovered_dde - 1 } : null; }
    const c = fCell(s, q.k), b = fCell(s, "F-B0-R0-single"); return c && b ? { v: c.uncovered_dde / b.uncovered_dde - 1 } : null;
  };
  const col = d3.scaleLinear().domain([-0.8, 0, 0.8]).range(["#167D83", "#F5F7F8", "#7A2546"]).clamp(true);
  const label = (q) => `${q.b ? "Extra stock" : "Standard"} · ${q.r ? "sharing" : "no sharing"} · ${{ single: "one dist.", dual: "two dist.", indep: "indep. maker" }[q.src]}`;
  host.append("p").attr("class", "note mx-hint").text("Swipe the table sideways to see all eight situations. The first column stays in place.");
  host.append("div").attr("class", "tablewrap").html(`<table class="mx"><caption class="sr">Change in unmet demand by combination and situation, ${MX.mode === "main" ? "main experiment" : "exploratory experiment"}</caption><thead><tr><th scope="col">Combination</th>${SC.map((s) => `<th scope="col" class="num">${esc(SCN[s])}</th>`).join("")}</tr></thead><tbody>${rows.map((q) => `<tr><th scope="row">${esc(label(q))}${MAIN_OF[q.k] ? ` <span class="note">${MAIN_OF[q.k]}</span>` : ""}</th>${SC.map((s) => {
    const v = val(q, s);
    if (!v) return `<td class="mx-nt"><span>not tested here</span></td>`;
    const t = Math.abs(v.v) < 0.005 ? "±0%" : `${v.v > 0 ? "+" : "−"}${Math.round(Math.abs(v.v) * 100)}%`;
    const ink = inkOn(col(v.v));
    return `<td class="num" style="background:${col(v.v)};color:${ink || "#24333B"}">${ink ? t : `<span class="mx-v">${t}</span>`}</td>`;
  }).join("")}</tr>`).join("")}</tbody></table>`);
  host.append("p").attr("class", "note").text("Negative = less unmet demand than the starting plan. Each cell's sign and number carry the meaning; the shading only repeats it.");
}

// ---------------------------------------------------------------- D · findings
function findings() {
  const S = Object.keys(L), DG = D.diagnostics || {}, VN = story.vs_normal || {};
  const red = S.map((s) => ({ s, r: 1 - L[s].P1.uncovered_dde / L[s].P0.uncovered_dde, clear: STP[s]["P1-P0"].uncovered_dde.clear }));
  const big = red.filter((d) => d.r >= 0.4), small = red.filter((d) => d.r < 0.4);
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const expY = S.map((s) => L[s].P1.expiry_per_year_aed - L[s].P0.expiry_per_year_aed);
  const share = S.map((s) => ({ s, r: -STP[s]["P2-P1"].uncovered_dde.mean / L[s].P1.uncovered_dde, clear: STP[s]["P2-P1"].uncovered_dde.clear }));
  const dual = S.map((s) => ({ s, r: -STP[s]["P3-P2"].uncovered_dde.mean / L[s].P2.uncovered_dde, clear: STP[s]["P3-P2"].uncovered_dde.clear }));
  const prem = L.S0.P4.premium_aed - L.S0.P0.premium_aed;
  const p4better = S.filter((s) => STP[s]["P4-P3"].uncovered_dde.mean < 0 && STP[s]["P4-P3"].uncovered_dde.clear);
  const p4worse = S.filter((s) => STP[s]["P4-P3"].uncovered_dde.mean > 0 && STP[s]["P4-P3"].uncovered_dde.clear);
  const rng = (arr) => `${pct(d3.min(arr))} to ${pct(d3.max(arr))}`;
  const rng1 = (arr) => `${d3.format(".1%")(d3.min(arr))} to ${d3.format(".1%")(d3.max(arr))}`;
  const conf = (t, k) => `<span class="badge ${k}">${t}</span>`;
  const shareC = share.filter((d) => d.clear), dualC = dual.filter((d) => d.clear);
  const lc = (x) => x.toLowerCase();
  const vn = VN.P0 || {}, dis = S.filter((s) => s !== "S0");
  const up = dis.filter((s) => vn[s]?.clear && vn[s].mean > 0), flat = dis.filter((s) => vn[s] && !vn[s].clear), down = dis.filter((s) => vn[s]?.clear && vn[s].mean < 0);
  const nm = (arr) => arr.map((s) => lc(SCN[s])).join(", ").replace(/, ([^,]*)$/, " and $1");
  const e0v = L.S0.P0.avg_e0_inventory_aed;
  const out = DG.outages?.results, ow = out?.with_outages?.P3_minus_P2, oo = out?.outages_off?.P3_minus_P2, cw = out?.with_outages?.P3_minus_P1, co = out?.outages_off?.P3_minus_P1;
  const outageLine = ow && oo
    ? `Measured as its own step, on top of extra stock and sharing, in six paired runs of normal operations: with the assumed outages, the second distributor cut unmet demand by a further <b>${n0(-ow.mean)}</b> demand-day equivalents (95% interval ${n0(-ow.hi)} to ${n0(-ow.lo)}). With outages switched off, the further cut was <b>${n0(-oo.mean)}</b> (${n0(-oo.hi)} to ${n0(-oo.lo)}).${cw && co ? ` For sharing and the second distributor together, the figures are ${n0(-cw.mean)} and ${n0(-co.mean)}.` : ""}`
    : "The replicated outage check could not be loaded.";
  const outShare = ow && oo ? 1 - oo.mean / ow.mean : null;
  const d1s = STP.S1?.["P3-P2"]?.uncovered_dde, d0s = STP.S0?.["P3-P2"]?.uncovered_dde;
  const shutLine = d1s && d0s
    ? `In the factory shutdown situation it still cut unmet demand by a further <b>${n0(-d1s.mean)}</b>, about the same as the ${n0(-d0s.mean)} in normal operations (main experiment). That is consistent with it covering the ordinary distributor outages that also happen during those two years, not the shutdown: both distributors buy from the stopped factory, and the size of the cut barely changes. The outage test itself was run in normal operations only.`
    : "";
  const F = [
    { id: "f1", lay: "stack", tag: "Resilience", h: "Disruptions that stopped new supply barely changed total unmet demand, because the model holds six months of stock upstream.",
      e: "A factory that stops for three to six months should cause widespread shortages.",
      f: `Under the baseline plan, unmet demand rose clearly in ${nm(up)} compared with normal operations. In ${nm(flat)} there was no clear change. In the model, local distributors always hold about six months of Abu Dhabi demand, worth about <b>${aedM(e0v)}</b>, against ${aedM(p0.avg_inventory_aed)} at the warehouse and hospitals.${down.length ? ` Unexpectedly, the ${nm(down)} came out slightly <b>lower</b> than normal operations (see finding 07).` : ""}`,
      w: "In the model, the disruptions that hurt are the ones that block or age stock already in the system, not the ones that stop new supply. This is a result about total unmet demand across 150 medicines, under the model's assumptions; individual medicines can still run short. A planner should know how much stock sits upstream, who owns it, and whether it is really there.",
      l: "Three different things: the requirement (DoH Abu Dhabi Circular 58/2026, 1 April 2026: agents, suppliers and distributors keep at least six months of stock, based on average Abu Dhabi demand, and report monthly); the model's assumption that every distributor always complies in full (180 days); and real compliance, which was not measured. Where distributors hold less, hospitals are more exposed than this model shows.",
      c: conf("Model rule drives this result", "warn") + " " + conf(`${D.meta.replications} paired runs`, "sim") },
    { id: "f2", lay: "stack", tag: "Trade-off", h: `Extra warehouse stock roughly halves unmet demand in ${big.length} of ${S.length} situations.`,
      e: "More stock means fewer shortages, whatever goes wrong.",
      f: `Up to 60 extra days of stock at the central warehouse cut unmet demand by <b>${rng(big.map((d) => d.r))}</b> in ${big.length} situations. It did much less in ${small.map((d) => `${lc(SCN[d.s])} (<b>${pct(d.r)}</b>)`).join(" and ")}.`,
      w: "Extra stock is the strongest single lever tested, but not a universal one. It cannot help when the stock itself is blocked, or arrives already close to expiry.",
      l: `${D.meta.replications} paired runs per situation on a fictional network. Percentages are relative cuts in unmet demand, not percentage points.`,
      c: (red.every((d) => d.clear) ? conf("Clear in all situations", "sim") : conf("Clear in most situations", "sim")) },
    { id: "f3", lay: "stack", tag: "Price of protection", h: "That protection nearly doubles the money held in stock.",
      e: "If the extra stock is used eventually, protection should cost little.",
      f: `In normal operations the average value of stock on hand rose from <b>${aedM(p0.avg_inventory_aed)}</b> to <b>${aedM(p1.avg_inventory_aed)}</b>. Carrying the extra ${aedM(p1.avg_inventory_aed - p0.avg_inventory_aed)} costs about <b>${aedShort(p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed)} a year</b> at an assumed 10%. Expiry write-offs rose by ${aedShort(d3.min(expY))} to ${aedShort(d3.max(expY))} a year, depending on the situation.`,
      w: `The ${aedM(p1.avg_inventory_aed - p0.avg_inventory_aed)} is extra working capital tied up while the stock is held, not money spent every year. The carrying cost is an opportunity cost on that money, at an assumed rate. Expiry write-offs are a real loss of stock value. A finance team would weigh both against the shortages avoided.`,
      l: "The 10% yearly cost of capital is an assumption. The model puts no money value on a shortage, so it cannot say whether the trade is worth making.",
      c: conf("Clear in all situations", "sim") + " " + conf("10% rate is an assumption", "assume") },
    { id: "f4", lay: "stack", tag: "What actually worked", h: "Credit each step with its own change, and most of the gain belongs to the extra stock.",
      e: "Every added measure should add a similar share of protection.",
      f: `On top of extra stock, hospital sharing cut unmet demand by only another <b>${rng1(shareC.map((d) => d.r))}</b> of what remained (a relative cut, clear in ${shareC.length} of ${S.length} situations). A second distributor cut it by another <b>${rng(dualC.map((d) => d.r))}</b> in ${dualC.length} situations. The independent manufacturer is a different branch from the same starting point, not a further step.`,
      w: "A plan can look strong when its last step is credited with everything before it. Measuring each step against the plan just before it shows which decisions actually earn their cost.",
      l: "Sharing and the two sourcing options were only simulated on top of extra stock in the main experiment. Other orders were tested only in a smaller exploratory experiment (40 medicines, 3 runs).",
      c: conf("Paired, 95% intervals", "sim") },
    { id: "f5", lay: "stack", tag: "Supplier dependency", h: "A second distributor's added benefit depends almost entirely on an assumed rate of distributor outages.",
      e: "Two distributors mean two supply routes, so they should protect against most disruptions.",
      f: `Both distributors buy from the same factories, so a second one cannot replace the supply of a factory that stops. ${outageLine} ${shutLine}`,
      w: `${outShare !== null ? `With outages switched off, its added benefit was about ${pct(outShare)} smaller. ` : "With outages switched off, most of its added benefit disappeared. "}So in this model it protects mainly against a distributor failing, which is assumed to happen about once a year. That rate is not estimated from data. Real outage history should be checked before paying for a second distributor.`,
      l: "Normal operations only, 150 medicines, six paired runs. The outage rate and length are assumptions. An earlier one-run check of sharing and the second distributor together (947 with outages, 74 without) is reproduced exactly as the first of these six runs.",
      c: conf("Depends on an assumption", "warn") + " " + conf("Replicated: 6 paired runs", "sim") },
    { id: "f6", lay: "split", tag: "Conditional", h: "An independent manufacturer protects against one specific risk, and costs more.",
      e: "A different manufacturer should be the best protection, because it does not share the main factory's problems.",
      f: `It added about <b>${aedM(prem)} over two years</b> in price premiums in normal operations. Compared with a second distributor it did ${p4worse.length ? "worse" : "no better"} on unmet demand in ${p4worse.length} situations and better only in ${p4better.map((s) => lc(SCN[s])).join(", ") || "none"}, where every batch from the main factory is blocked.`,
      w: "Two kinds of diversification cover different risks. A second distributor covers a distributor failing; an independent manufacturer covers a factory's batches being blocked. A second distributor buying from the same factory cannot cover that second risk.",
      l: "It does not guarantee availability: it is available for only 60% of medicines in this model and still left unmet demand in every situation. Better availability in a quality hold does not show that it pays for itself, because the model does not value shortages in money.",
      c: conf("Clear across runs", "sim") + " " + conf("8% premium is an assumption", "assume") },
  ];
  const part = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  $("#find-list").innerHTML = F.map((f, i) => `<li class="finding ${f.lay}" id="${f.id}"><div class="f-text"><p class="f-num">Finding ${String(i + 1).padStart(2, "0")} · ${f.tag}</p><h3>${f.h}</h3>
      <dl class="f-grid">${part("You might expect", f.e)}${part("What the simulation found", f.f)}${part("Why it matters", f.w)}${part("Limits", f.l)}</dl><div class="conf">${f.c}</div></div><div class="viz" id="${f.id}-viz"></div></li>`).join("") + nullFindings();
  findingsViz();
}

// Finding 07: results that are null, unexplained, counterintuitive or corrected, each with its status in words.
function nullFindings() {
  const DG = D.diagnostics || {}, R = DG.recovery_null, VN = story.vs_normal?.P0 || {}, s7 = VN.S7;
  const st2 = STP.S0["P3-P2"].expiry_aed, par = DG.paradox, ms = DG.marketshare;
  const pg = par ? par.gains_corrected : [], worst = pg.length ? pg.reduce((a, b) => (b.availability_gain_pp < a.availability_gain_pp ? b : a)) : null;
  const nNeg = pg.filter((g) => g.availability_gain_pp < 0).length;
  const msr = ms ? ms.rows : [], cc = DG.checks?.compound_vs_shutdown, pe = DG.checks?.p3_vs_p2_expiry_S0 || {};
  const K = {
    null: ["Null result", "null"], uncertain: ["Mechanism not identified", "uncertain"], counter: ["Counterintuitive", "uncertain"],
    inactive: ["Never triggered", "null"], corrected: ["Corrected in v1.0.2", "corrected"], scope: ["Scope note", "scope"],
  };
  const items = [
    ["null", "A recovery rush of late and duplicate orders did not cause oversupply.", R ? `Across ${R.variants} rule variants, the stock position peaked at ${R.peak_ip_over_s_min.toFixed(2)} to ${R.peak_ip_over_s_max.toFixed(2)} times its target, with ${R.excess_cover_days_min.toFixed(1)} to ${R.excess_cover_days_max.toFixed(1)} days of excess cover per medicine. The situation is kept under its research name, but nothing in the results shows an oversupply.` : ""],
    ["inactive", "Moving near-expiry stock between hospitals almost never happened.", `In normal operations there was ${pe.transfers_expiry ? `about one such transfer in ${Math.round(1 / pe.transfers_expiry.P2)} runs` : "almost no such transfer"}: most candidates were blocked because the sending hospital had to keep a reserve, the rest by the 30-day margin. This is why extra stock, and extra stock plus sharing, show the same expiry, and why changing the transfer settings changed nothing.`],
    ["uncertain", "The second-distributor plan had lower expiry than the sharing plan.", `In normal operations its expiry was ${aedShort(-st2.mean)} lower over two years (95% interval ${aedShort(-st2.hi)} to ${aedShort(-st2.lo)}). The usual explanations were checked and ruled out: remaining shelf life at issue and the share of near-expiry deliveries were the same. The cause has not been identified, so no mechanism is claimed.`],
    ["counter", "The compound disruption came out slightly better than normal operations.", s7 && cc ? `Under the baseline plan its unmet demand was ${n0(-s7.mean)} demand-day equivalents lower than in normal operations (95% interval ${n0(-s7.hi)} to ${n0(-s7.lo)}). In these runs the planner placed about ${n0(cc.spot_orders.S7)} emergency orders per run, against ${n0(cc.spot_orders.S1)} in a single factory shutdown, and average stock rose to ${aedM(cc.avg_inventory_aed.S7)} from ${aedM(cc.avg_inventory_aed.S0)}. That extra stock is a plausible reason, not a proven one.` : ""],
    ["corrected", "Resilience paradox at the two-thirds arrival level: the original cells were invalid, and the corrected rerun shows a real effect.", par ? `In the original run a whole-day rounding step rejected every import arriving exactly at the two-thirds rule, so ${par.original_invalid_cells} cells read as failures for a technical reason. Only those cells were rerun with the rounding fixed. In the corrected rerun, a six-month distributor floor lowered availability in ${nNeg} of ${pg.length} comparisons${worst ? `, by up to ${Math.round(-worst.availability_gain_pp)} percentage points for a one-year shelf-life medicine` : ""}: stock aged upstream and arrived with little life left. This is one synthetic medicine with ${par.reps} runs per cell, so it is a question for further work, not a finding about real medicines.` : ""],
    ["corrected", "Market-share sensitivity: the setting now reaches the model, and it changes little.", msr.length ? `The original sensitivity rows for market share were inactive. Rerun with the catalogue rebuilt at each level: the effect of extra stock plus sharing on unmet demand was ${n0(msr[0].p2_minus_p0_dde)} at a ${pct(msr[0].value)} share and ${n0(msr[1].p2_minus_p0_dde)} at ${pct(msr[1].value)}, against ${n0(ms.baseline_p2_minus_p0_dde)} at the default ${pct(ms.baseline_share)}. Its effect on expiry was larger: ${signed(aedShort)(msr[0].p2_minus_p0_expiry_aed)} at the low share and ${signed(aedShort)(msr[1].p2_minus_p0_expiry_aed)} at the high share, over two years. ${ms.reps} runs, ${ms.n_skus} medicines.` : ""],
    ["scope", "The every-combination experiment is smaller than the main one.", "All twelve combinations of extra stock, sharing and sourcing were tested on 40 medicines with 3 runs each. Those results answer different questions and are kept separate from the main experiment (150 medicines, 6 runs). The planning laboratory shows them in a clearly marked exploratory mode."],
  ].filter((x) => x[2]);
  return `<li class="finding nulls" id="f7"><div class="f-text"><p class="f-num">Finding 07 · Null, uncertain and corrected results</p>
    <h3>What did not happen, what is not explained, and what was corrected.</h3>
    <p class="nulls-intro">Reported as found. A result that did not appear is kept, and each one is labelled by what it is: a null result, a mechanism not identified, or a correction made in this version.</p>
    <ul class="null-list">${items.map(([k, h, t]) => `<li class="nl-${K[k][1]}"><span class="badge ${K[k][1]}">${K[k][0]}</span><h4>${esc(h)}</h4><p>${t}</p></li>`).join("")}</ul></div></li>`;
}

function miniBars(el, data, { fmtV, max, label, hatch, note }) {
  if (!el) return;
  const W = Math.max(260, el.clientWidth || 380), rh = 24, lw = Math.min(170, W * 0.44), H = data.length * rh + (note ? 24 : 6);
  const room = 12 + 7.4 * d3.max(data, (d) => fmtV(d.v).length);
  const x = d3.scaleLinear().domain([0, max ?? d3.max(data, (d) => Math.abs(d.v))]).range([0, Math.max(40, W - lw - room)]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", `${label}: ${data.map((d) => `${d.k} ${fmtV(d.v)}`).join(", ")}`);
  const pat = svg.append("defs").append("pattern").attr("id", `h-${el.id}`).attr("width", 5).attr("height", 5).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 5).attr("height", 5).attr("fill", "#fff"); pat.append("line").attr("y2", 5).attr("stroke", "#5B6B73").attr("stroke-width", 2);
  data.forEach((d, i) => {
    const y = i * rh + 2;
    svg.append("text").attr("x", lw - 8).attr("y", y + 15).attr("text-anchor", "end").attr("font-size", 12.5).attr("fill", "#52626A").text(d.k);
    svg.append("rect").attr("x", lw).attr("y", y + 4).attr("width", Math.max(1.5, x(Math.abs(d.v)))).attr("height", 15).attr("rx", 2).attr("fill", hatch && hatch(d) ? `url(#h-${el.id})` : d.c || "#167D83").attr("stroke", hatch && hatch(d) ? "#5B6B73" : null);
    svg.append("text").attr("x", lw + x(Math.abs(d.v)) + 6).attr("y", y + 15).attr("font-size", 12.5).attr("font-weight", 500).text(fmtV(d.v));
  });
  if (note) svg.append("text").attr("x", 0).attr("y", H - 4).attr("font-size", 12).attr("fill", "#52626A").text(note);
}

const vizHead = (t, sub, badge) => `<div class="vh"><div><h4>${t}</h4>${sub ? `<p>${sub}</p>` : ""}</div>${badge || ""}</div>`;

// C · all eight situations: baseline vs extra stock (dumbbell)
function chartScenarios(el) {
  if (!el) return;
  const S = Object.keys(L), W = Math.max(300, el.clientWidth || 900), narrow = W < 620;
  const lw = narrow ? 128 : 200, rw = narrow ? 54 : 120, rh = narrow ? 36 : 34, top = 34, H = top + S.length * rh + 34;
  const x = d3.scaleLinear().domain([0, d3.max(S, (s) => L[s].P0.uncovered_dde) * 1.04]).range([lw, W - rw]).nice();
  const host = d3.select(el).html(vizHead("Unmet demand in every situation, before and after extra stock", "Demand-day equivalents over two years, mean of six runs. Shorter is better.", `<span class="badge sim">Simulation output</span>`));
  const svg = host.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", "Unmet demand by situation, baseline and extra stock: " + S.map((s) => `${SCN[s]} ${n0(L[s].P0.uncovered_dde)} to ${n0(L[s].P1.uncovered_dde)}`).join("; "));
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 26})`).call(d3.axisBottom(x).ticks(narrow ? 3 : 6).tickFormat(d3.format(",")));
  x.ticks(narrow ? 3 : 6).forEach((t) => svg.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", top - 6).attr("y2", H - 26).attr("stroke", "#E4EAEC"));
  const lg = svg.append("g").attr("transform", `translate(${lw},12)`);
  lg.append("circle").attr("cx", 5).attr("cy", 0).attr("r", 5.5).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", 2);
  lg.append("text").attr("x", 15).attr("y", 4).attr("font-size", 12).text("Baseline");
  lg.append("rect").attr("x", 86).attr("y", -5.5).attr("width", 11).attr("height", 11).attr("transform", "rotate(45 91.5 0)").attr("fill", "#167D83");
  lg.append("text").attr("x", 104).attr("y", 4).attr("font-size", 12).text("Up to 60 extra days of warehouse stock");
  S.forEach((s, i) => {
    const y = top + i * rh + rh / 2, a = L[s].P0.uncovered_dde, b = L[s].P1.uncovered_dde, r = 1 - b / a, weak = r < 0.4;
    if (weak) svg.append("rect").attr("x", 0).attr("y", y - rh / 2 + 2).attr("width", W).attr("height", rh - 4).attr("fill", "#F7EEF1");
    svg.append("text").attr("x", lw - 12).attr("y", y + 4).attr("text-anchor", "end").attr("font-size", narrow ? 12 : 13).attr("font-weight", weak ? 600 : 400).attr("fill", "#24333B").text(SCN[s]);
    svg.append("line").attr("x1", x(b)).attr("x2", x(a)).attr("y1", y).attr("y2", y).attr("stroke", "#9AAAB1").attr("stroke-width", 3);
    svg.append("circle").attr("cx", x(a)).attr("cy", y).attr("r", 6).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", 2);
    svg.append("rect").attr("x", x(b) - 6).attr("y", y - 6).attr("width", 12).attr("height", 12).attr("transform", `rotate(45 ${x(b)} ${y})`).attr("fill", "#167D83");
    svg.append("text").attr("x", W - rw + 10).attr("y", y + 4).attr("font-size", 13).attr("font-weight", 600).attr("fill", weak ? "#7A2546" : "#0F5F64").text(`−${pct(r)}${weak && !narrow ? " · weaker" : ""}`);
  });
  host.append("div").attr("class", "viz-notes").html(`<p><b>Quality hold:</b> the held factory's batches are blocked wherever they sit, including the extra stock built from them.</p><p><b>Short-dated deliveries:</b> extra stock arrives close to expiry too, so it cannot be held long enough to help.</p>`);
}

// A · the availability and inventory trade-off, every plan in one situation (animates between situations)
const TRADE = { scn: "S0" };
function chartTradeoff(el) {
  if (!el) return;
  const W = Math.max(300, el.clientWidth || 600), narrow = W < 520, H = narrow ? 310 : 350, m = { l: narrow ? 46 : 62, r: narrow ? 96 : 168, t: 22, b: 46 };
  const host = d3.select(el).html(vizHead("What each plan buys, and what it holds", "Each point is one plan. Further left holds less money in stock; lower means less unmet demand. Both scales stay fixed, so you can watch the plans move between situations.", `<span class="badge sim">Simulation output</span>`));
  const chips = host.append("div").attr("class", "chips mini").attr("role", "group").attr("aria-label", "Situation for this chart");
  const svg = host.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img");
  const P = ["P0", "P1", "P2", "P3", "P4"];
  const allInv = Object.values(L).flatMap((r) => P.map((p) => r[p].avg_inventory_aed));
  const x = d3.scaleLinear().domain([d3.min(allInv) * 0.92, d3.max(allInv) * 1.04]).range([m.l, W - m.r]).nice();
  const y = d3.scaleLinear().range([H - m.b, m.t]);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 6).tickFormat((v) => `${d3.format(",.0f")(v / 1e6)}M`));
  const gy = svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`);
  svg.append("text").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").attr("font-size", 12).attr("fill", "#52626A").text(narrow ? "Stock value, AED (a level) →" : "Average stock value, AED (a level, not a yearly cost) →");
  svg.append("text").attr("x", m.l + 6).attr("y", m.t - 8).attr("font-size", 12).attr("fill", "#52626A").text(narrow ? "↑ Unmet demand, DDE over two years" : "↑ Unmet demand, demand-day equivalents over two years");
  const links = [["P0", "P1"], ["P1", "P2"], ["P2", "P3"], ["P2", "P4"]];
  const ln = svg.selectAll("line.lk").data(links).join("line").attr("class", "lk").attr("stroke", "#9AAAB1").attr("stroke-width", 1.5).attr("stroke-dasharray", (d) => (d[1] === "P4" ? "4 4" : null));
  const SY = { P0: d3.symbolCircle, P1: d3.symbolDiamond, P2: d3.symbolSquare, P3: d3.symbolTriangle, P4: d3.symbolStar };
  const lab = { P0: "Baseline", P1: "Extra stock", P2: "+ sharing", P3: "+ 2nd distributor", P4: "+ independent maker" };
  const full = { ...lab };
  if (narrow) Object.assign(lab, { P3: "+ 2nd dist.", P4: "+ indep." });
  // labels for the four plans sit in a column on the right, joined to their points by leader lines,
  // because the plans cluster closely and labels beside the points would overlap
  const LX = W - m.r + 16;
  const leads = svg.selectAll("polyline.lead").data(P.slice(1)).join("polyline").attr("class", "lead").attr("fill", "none").attr("stroke", "#B7C3C8").attr("stroke-width", 1);
  const pts = svg.selectAll("g.pt").data(P).join("g").attr("class", "pt");
  pts.append("path").attr("d", (p) => d3.symbol(SY[p], 120)()).attr("fill", (p) => (p === "P0" ? "#fff" : "#167D83")).attr("stroke", "#24333B").attr("stroke-width", 1.5);
  pts.filter((p) => p === "P0").append("text").attr("x", 10).attr("y", 4).attr("font-size", 12).attr("font-weight", 600).attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).attr("fill", "#24333B").text(lab.P0);
  const tags = svg.selectAll("g.tag").data(P.slice(1)).join("g").attr("class", "tag");
  tags.append("path").attr("d", (p) => d3.symbol(SY[p], 60)()).attr("fill", "#167D83").attr("stroke", "#24333B").attr("stroke-width", 1.2).attr("transform", "translate(6,-4)");
  tags.append("text").attr("x", 16).attr("font-size", 12).attr("font-weight", 600).attr("fill", "#24333B").text((p) => lab[p]);
  const read = host.append("p").attr("class", "note").attr("aria-live", "polite");
  const update = (first) => {
    const R = L[TRADE.scn], dur = first || reduced() ? 0 : 900;
    chips.selectAll("button").attr("aria-pressed", (s) => String(s === TRADE.scn));
    y.domain([0, d3.max(Object.values(L).flatMap((r) => P.map((p) => r[p].uncovered_dde))) * 1.08]).nice();
    gy.transition().duration(dur).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(",")));
    const px = (p) => x(R[p].avg_inventory_aed), py = (p) => y(R[p].uncovered_dde);
    ln.transition().duration(dur).ease(d3.easeCubicInOut).attr("x1", (d) => px(d[0])).attr("y1", (d) => py(d[0])).attr("x2", (d) => px(d[1])).attr("y2", (d) => py(d[1]));
    pts.transition().duration(dur).ease(d3.easeCubicInOut).attr("transform", (p) => `translate(${px(p)},${py(p)})`);
    const order = P.slice(1).sort((a, b) => py(a) - py(b)), ty = {};
    let last = -Infinity;
    order.forEach((p) => { ty[p] = Math.max(py(p) + 4, last + 17); last = ty[p]; });
    const over = last - (H - m.b + 4);
    if (over > 0) order.forEach((p) => { ty[p] -= over; });
    tags.transition().duration(dur).ease(d3.easeCubicInOut).attr("transform", (p) => `translate(${LX},${ty[p]})`);
    leads.transition().duration(dur).ease(d3.easeCubicInOut).attr("points", (p) => `${px(p) + 8},${py(p)} ${LX - 10},${ty[p] - 4} ${LX - 2},${ty[p] - 4}`);
    svg.attr("aria-label", `${SCN[TRADE.scn]}: ` + P.map((p) => `${POLICY[p].name}, stock ${aedM(R[p].avg_inventory_aed)}, unmet demand ${n0(R[p].uncovered_dde)}`).join("; "));
    read.html(`<b>${esc(SCN[TRADE.scn])}:</b> extra stock takes unmet demand from ${n0(R.P0.uncovered_dde)} to ${n0(R.P1.uncovered_dde)} and stock from ${aedM(R.P0.avg_inventory_aed)} to ${aedM(R.P1.avg_inventory_aed)}. The lowest point is ${esc(full[P.reduce((a, b) => (R[b].uncovered_dde < R[a].uncovered_dde ? b : a))].toLowerCase())}.`);
  };
  chips.selectAll("button").data(Object.keys(SCN)).join("button").attr("type", "button").attr("class", "chip").text((s) => SCN[s]).on("click", (e, s) => { TRADE.scn = s; update(); });
  update(true);
}

// F · money: a stock level and yearly costs, on separate scales
function chartFinance(el) {
  if (!el) return;
  const a = L.S0.P0, b = L.S0.P1, W = Math.max(300, el.clientWidth || 600);
  const host = d3.select(el).html(vizHead("Two different kinds of money", "Normal operations, baseline compared with extra stock. The two panels use separate scales on purpose.", `<span class="badge sim">Simulation output</span> <span class="badge assume">10% assumed</span>`));
  const box = host.append("div").attr("class", "fin");
  const bar = (v, mx) => `${Math.max(1, 100 * v / mx).toFixed(1)}%`;
  const mx1 = b.avg_inventory_aed;
  box.append("div").attr("class", "fin-p").html(`<h5>Stock held <span>an average level, held all year</span></h5>
    <div class="fr"><span class="fl">Baseline</span><span class="fb base" style="width:${bar(a.avg_inventory_aed, mx1)}"></span><span class="fv">${aedM(a.avg_inventory_aed)}</span></div>
    <div class="fr"><span class="fl">Extra stock</span><span class="fb plan" style="width:${bar(b.avg_inventory_aed, mx1)}"></span><span class="fv">${aedM(b.avg_inventory_aed)}</span></div>
    <p class="fn">${aedM(b.avg_inventory_aed - a.avg_inventory_aed)} more money tied up. It is not spent each year.</p>`);
  const rows = [["Carrying cost", "annual_carrying_cost_aed"], ["Expired stock", "expiry_per_year_aed"], ["Emergency and premium buying", "premium_per_year_aed"]];
  const mx2 = d3.max(rows, ([, k]) => Math.max(a[k], b[k]));
  box.append("div").attr("class", "fin-p").html(`<h5>Costs each year <span>money spent or written off per year</span></h5>
    ${rows.map(([t, k]) => `<div class="fg"><span class="ft">${t}</span>
      <div class="fr"><span class="fl">Baseline</span><span class="fb base" style="width:${bar(a[k], mx2)}"></span><span class="fv">${aedShort(a[k])}</span></div>
      <div class="fr"><span class="fl">Extra stock</span><span class="fb plan" style="width:${bar(b[k], mx2)}"></span><span class="fv">${aedShort(b[k])}</span></div></div>`).join("")}
    <p class="fn">Carrying cost is 10% of the stock held, an assumed cost of capital. Expiry and emergency buying are simulated over 730 days and halved.</p>`);
  void W;
}

// D · supplier dependency: which routes survive which event (model logic, not results)
const NET = { ev: "normal" };
function chartNetwork(el) {
  if (!el) return;
  const EV = { normal: "Everything normal", stop: "Main factory stops", out: "Distributor outage", hold: "Quality hold at main factory" };
  const nets = [
    { k: "one", t: "One distributor", p: "Baseline, extra stock, sharing", f: ["A"], d: [["1", "A"]] },
    { k: "two", t: "Two distributors, same factory", p: "Second distributor plan", f: ["A"], d: [["1", "A"], ["2", "A"]] },
    { k: "ind", t: "Independent manufacturer", p: "Independent manufacturer plan", f: ["A", "B"], d: [["1", "A"], ["2", "B"]] },
  ];
  const OUT = {
    normal: { one: "Supply flows normally.", two: "Supply flows, split between two distributors.", ind: "Supply flows: about 70% from the main factory, 30% from the other." },
    stop: { one: "Runs on the distributor's stored stock until the factory restarts.", two: "Both distributors run on stored stock. The second adds no new source.", ind: "The 30% from the other manufacturer keeps flowing, plus stored stock." },
    out: { one: "Nothing arrives until the distributor recovers. Warehouse stock has to cover the gap.", two: "The other distributor keeps supplying.", ind: "The independent route keeps supplying its share." },
    hold: { one: "Every batch from the held factory is blocked, including the distributor's stock.", two: "Both distributors hold the same factory's batches. Both are blocked.", ind: "Only the other manufacturer's batches stay usable." },
  };
  const host = d3.select(el).html(vizHead("Who depends on whom", "Choose an event to see which supply routes keep working. This diagram explains the model's logic; the measured results are in the table below it.", `<span class="badge ill">Diagram of model logic</span>`));
  host.append("div").attr("class", "seg").attr("role", "group").attr("aria-label", "Event").selectAll("button").data(Object.keys(EV)).join("button").attr("type", "button")
    .attr("aria-pressed", (e) => String(e === NET.ev)).text((e) => EV[e]).on("click", (e, k) => { NET.ev = k; chartNetwork(el); });
  const grid = host.append("div").attr("class", "nets");
  const ev = NET.ev;
  nets.forEach((n) => {
    const Wn = 300, Hn = 210, fx = 46, dx = 150, wx = 256;
    const fy = n.f.length === 1 ? { A: 105 } : { A: 62, B: 150 }, dy = n.d.length === 1 ? { 1: 105 } : { 1: 62, 2: 150 };
    const fState = (f) => (f === "A" && ev === "stop" ? "stop" : f === "A" && ev === "hold" ? "hold" : "ok");
    const dState = ([id, f]) => (id === "1" && ev === "out" ? "out" : fState(f) === "hold" ? "hold" : fState(f) === "stop" ? "stock" : "ok");
    const card = grid.append("figure").attr("class", "net");
    card.append("figcaption").html(`<b>${n.t}</b><span>${n.p}</span>`);
    const svg = card.append("svg").attr("viewBox", `0 30 ${Wn} ${Hn - 40}`).attr("role", "img").attr("aria-label", `${n.t}, ${EV[ev]}: ${OUT[ev][n.k]}`);
    const edge = (x1, y1, x2, y2, st) => {
      svg.append("line").attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2).attr("stroke", st === "ok" ? "#167D83" : st === "stock" ? "#5B6B73" : "#7A2546").attr("stroke-width", st === "ok" ? 3 : 2.2).attr("stroke-dasharray", st === "ok" ? null : st === "stock" ? "7 4" : "2 4");
      if (st === "ok" || st === "stock") svg.append("line").attr("class", `flowing${st === "stock" ? " slow" : ""}`).attr("x1", x1).attr("y1", y1).attr("x2", x2).attr("y2", y2);
      if (st === "cut") svg.append("text").attr("x", (x1 + x2) / 2).attr("y", (y1 + y2) / 2 + 5).attr("text-anchor", "middle").attr("font-size", 15).attr("font-weight", 700).attr("fill", "#7A2546").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).text("✕");
    };
    n.d.forEach((d) => {
      const fs = fState(d[1]), ds = dState(d);
      edge(fx + 26, fy[d[1]], dx - 26, dy[d[0]], fs === "ok" ? "ok" : "cut");
      edge(dx + 26, dy[d[0]], wx - 24, 105, ds === "ok" ? "ok" : ds === "stock" ? "stock" : "cut");
    });
    const node = (x, y, t, sub, st, shape) => {
      const g = svg.append("g").attr("transform", `translate(${x},${y})`);
      const fill = st === "ok" ? "#fff" : st === "stock" ? "#EEF2F3" : "#F4E9ED", stroke = st === "ok" ? "#24333B" : st === "stock" ? "#5B6B73" : "#7A2546";
      if (shape === "sq") g.append("rect").attr("x", -24).attr("y", -20).attr("width", 48).attr("height", 40).attr("rx", 6).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 1.6).attr("stroke-dasharray", st === "ok" ? null : "4 3");
      else g.append("circle").attr("r", 22).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 1.6).attr("stroke-dasharray", st === "ok" ? null : "4 3");
      g.append("text").attr("y", 4).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 700).attr("fill", "#24333B").text(t);
      if (sub) g.append("text").attr("y", 38).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600).attr("letter-spacing", ".04em").attr("fill", st === "ok" ? "#52626A" : stroke).text(sub);
    };
    n.f.forEach((f) => { const st = fState(f); node(fx, fy[f], `F-${f}`, st === "stop" ? "STOPPED" : st === "hold" ? "ON HOLD" : f === "A" ? "MAIN" : "OTHER", st, "sq"); });
    n.d.forEach((d) => { const st = dState(d); node(dx, dy[d[0]], `D${d[0]}`, st === "out" ? "OUTAGE" : st === "hold" ? "BLOCKED" : st === "stock" ? "OWN STOCK" : "", st === "out" ? "hold" : st, "c"); });
    node(wx, 105, "W", "WAREHOUSE", "ok", "c");
    card.append("p").attr("class", "net-out").text(OUT[ev][n.k]);
  });
  host.append("div").attr("class", "legend").html(`<span><i style="background:#167D83;height:3px;vertical-align:3px"></i>Supplying (solid)</span><span><i style="border-top:2px dashed #5B6B73;height:0;vertical-align:4px"></i>Running on stored stock (long dashes)</span><span><i style="border-top:2px dotted #7A2546;height:0;vertical-align:4px"></i>Cut, marked ✕ (dots)</span><span>F = factory · D = distributor · W = central warehouse</span>`);
  const row = (s) => `<tr><th scope="row">${esc(SCN[s])}</th>${["P2", "P3", "P4"].map((p) => { const v = L[s][p].uncovered_dde, best = v === d3.min(["P2", "P3", "P4"], (q) => L[s][q].uncovered_dde); return `<td class="num">${best ? `<b>${n0(v)}</b> <span class="best">lowest</span>` : n0(v)}</td>`; }).join("")}</tr>`;
  host.append("div").attr("class", "tablewrap").html(`<table class="net-res"><caption>Measured: unmet demand, demand-day equivalents over two years (mean of six runs)</caption><thead><tr><th scope="col">Situation</th><th scope="col" class="num">One distrib&shy;utor<span>extra stock + sharing</span></th><th scope="col" class="num">Two distrib&shy;utors</th><th scope="col" class="num">Indepen&shy;dent maker</th></tr></thead><tbody>${["S0", "S1", "S2"].map(row).join("")}</tbody></table>`);
}

// Shared marks for state, so no state is carried by colour alone: each has its own shape and its own word.
const STATE = {
  up: { word: "clear rise", sym: d3.symbolSquare, fill: "#7A2546", stroke: "#7A2546" },
  flat: { word: "no clear change", sym: d3.symbolCircle, fill: "#fff", stroke: "#24333B" },
  down: { word: "clear fall", sym: d3.symbolDiamond, fill: "#167D83", stroke: "#0F5F64" },
};

// 9.1 · each disruption compared with normal operations, baseline plan, with 95% intervals
function chartResilience(el) {
  if (!el) return;
  const VN = story.vs_normal?.P0; if (!VN) { el.innerHTML = ""; return; }
  const S = Object.keys(SCN).filter((s) => s !== "S0" && VN[s]);
  const W = Math.max(300, el.clientWidth || 700), narrow = W < 600;
  const lw = narrow ? 0 : 196, rw = narrow ? 0 : 150, rh = narrow ? 58 : 36, top = 30, H = top + S.length * rh + 40;
  const lo = d3.min(S, (s) => VN[s].lo), hi = d3.max(S, (s) => VN[s].hi);
  const x = d3.scaleLinear().domain([Math.min(lo, -800), hi * 1.05]).range([lw + 8, W - rw - (narrow ? 26 : 8)]).nice();
  const host = d3.select(el).html(vizHead("How much each disruption added to unmet demand", "Baseline plan, each disruption minus normal operations, in demand-day equivalents over two years. Lines are 95% intervals from six paired runs.", `<span class="badge sim">Simulation output</span>`));
  const svg = host.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", "Change in unmet demand compared with normal operations, baseline plan: " + S.map((s) => `${SCN[s]} ${signed(n0)(VN[s].mean)} (${VN[s].clear ? (VN[s].mean > 0 ? "clear rise" : "clear fall") : "no clear change"})`).join("; "));
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 30})`).call(d3.axisBottom(x).ticks(Math.max(3, Math.floor((x.range()[1] - x.range()[0]) / 70))).tickFormat((v) => (v > 0 ? "+" : "") + d3.format(",")(v)));
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", top - 12).attr("y2", H - 30).attr("stroke", "#24333B").attr("stroke-width", 1.2);
  svg.append("text").attr("x", x(0) + 6).attr("y", top - 14).attr("font-size", 12).attr("fill", "#52626A").text("0 = same as normal operations");
  S.forEach((s, i) => {
    const v = VN[s], k = !v.clear ? "flat" : v.mean > 0 ? "up" : "down", st = STATE[k];
    const y = top + i * rh + (narrow ? 38 : rh / 2);
    if (narrow) svg.append("text").attr("x", 0).attr("y", y - 18).attr("font-size", 13).attr("font-weight", 600).attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 5).attr("stroke-linejoin", "round").text(`${SCN[s]} · ${signed(n0)(v.mean)} · ${st.word}`);
    else {
      svg.append("text").attr("x", lw - 10).attr("y", y + 4).attr("text-anchor", "end").attr("font-size", 13).attr("font-weight", k === "up" ? 600 : 400).text(SCN[s]);
      svg.append("text").attr("x", W - rw + 6).attr("y", y + 4).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", k === "up" ? "#7A2546" : k === "down" ? "#0F5F64" : "#52626A").text(`${signed(n0)(v.mean)} · ${st.word}`);
    }
    svg.append("line").attr("x1", x(v.lo)).attr("x2", x(v.hi)).attr("y1", y).attr("y2", y).attr("stroke", "#5B6B73").attr("stroke-width", 2);
    [v.lo, v.hi].forEach((q) => svg.append("line").attr("x1", x(q)).attr("x2", x(q)).attr("y1", y - 5).attr("y2", y + 5).attr("stroke", "#5B6B73").attr("stroke-width", 1.5));
    svg.append("path").attr("d", d3.symbol(st.sym, 110)()).attr("transform", `translate(${x(v.mean)},${y})`).attr("fill", st.fill).attr("stroke", st.stroke).attr("stroke-width", 2);
  });
  host.append("div").attr("class", "legend").html(Object.values(STATE).map((st) => `<span><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path d="${d3.symbol(st.sym, 70)()}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.6"/></svg>${st.word}</span>`).join("") + `<span>Line = 95% interval</span>`);
  // where the stock sits: levels, not yearly costs
  const e0 = L.S0.P0.avg_e0_inventory_aed, h0 = L.S0.P0.avg_inventory_aed, h1 = L.S0.P1.avg_inventory_aed;
  const bars = [["Local distributors (six months, every plan)", e0, "dist"], ["Warehouse and hospitals, baseline", h0, "base"], ["Warehouse and hospitals, extra stock", h1, "plan"]];
  host.append("div").attr("class", "sits").html(`<h5>Where the stock sits <span>average value held, normal operations · a level, not a yearly cost</span></h5>` +
    bars.map(([t, v, c]) => `<div class="fr"><span class="fl">${t}</span><span class="fb ${c}" style="width:${Math.max(1.2, 100 * v / e0).toFixed(1)}%"></span><span class="fv">${aedM(v)}</span></div>`).join("") +
    `<p class="fn">The distributors' stock is about ${Math.round(e0 / h0)} times the stock held by the warehouse and hospitals under the baseline plan. It belongs to the distributors and is not counted in the stock value shown elsewhere on this page.</p>`);
}

// 9.2 / experience 6 · what actually worked: a step-by-step bridge with intervals; the independent maker is a separate branch from P2
const WF = { scn: "S0", played: false };
function chartSteps(el) {
  if (!el) return;
  const W = Math.max(300, el.clientWidth || 700), narrow = W < 600;
  const host = d3.select(el).html(vizHead("What actually worked, step by step", "Unmet demand, demand-day equivalents over two years. Each step is measured against the plan just before it, with its 95% interval.", `<span class="badge sim">Simulation output</span>`));
  const bar = host.append("div").attr("class", "wf-bar");
  const chips = bar.append("div").attr("class", "chips mini").attr("role", "group").attr("aria-label", "Situation for this chart");
  const btn = bar.append("button").attr("type", "button").attr("class", "btn small ghost").text("Play the steps");
  const box = host.append("div");
  const read = host.append("p").attr("class", "note").attr("aria-live", "polite");
  const draw = (animate) => {
    const S = WF.scn, R = L[S], T = STP[S];
    chips.selectAll("button").attr("aria-pressed", (s) => String(s === S));
    const rows = [
      { name: "Baseline plan", kind: "level", a: 0, b: R.P0.uncovered_dde },
      { name: "+ extra warehouse stock", kind: "step", s: T["P1-P0"].uncovered_dde, a: R.P0.uncovered_dde },
      { name: "+ hospital sharing", kind: "step", s: T["P2-P1"].uncovered_dde, a: R.P1.uncovered_dde },
      { name: "+ second distributor", kind: "step", s: T["P3-P2"].uncovered_dde, a: R.P2.uncovered_dde },
      { name: "= second-distributor plan", kind: "level", a: 0, b: R.P3.uncovered_dde },
      { name: "Branch: independent maker instead", kind: "step", branch: true, s: T["P4-P2"].uncovered_dde, a: R.P2.uncovered_dde },
      { name: "= independent-maker plan", kind: "level", branch: true, a: 0, b: R.P4.uncovered_dde },
    ];
    rows.forEach((r) => { if (r.kind === "step") { r.b = r.a + r.s.mean; r.lo = r.a + r.s.lo; r.hi = r.a + r.s.hi; } });
    const lw = narrow ? 0 : 230, rh = narrow ? 50 : 34, H = rows.length * rh + 40, rr = narrow ? 8 : 190;
    const mx = d3.max(rows, (r) => Math.max(r.a, r.b, r.hi ?? 0)) * 1.04;
    const x = d3.scaleLinear().domain([0, mx]).range([lw + 4, W - rr]).nice();
    const svg = d3.select(box.node()).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
      .attr("aria-label", `${SCN[S]}: baseline ${n0(R.P0.uncovered_dde)}; extra stock ${signed(n0)(T["P1-P0"].uncovered_dde.mean)}; sharing ${signed(n0)(T["P2-P1"].uncovered_dde.mean)}; second distributor ${signed(n0)(T["P3-P2"].uncovered_dde.mean)}; or instead independent maker ${signed(n0)(T["P4-P2"].uncovered_dde.mean)}.`);
    const pat = svg.append("defs").append("pattern").attr("id", "wfh2").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
    pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"); pat.append("line").attr("y2", 6).attr("stroke", "#5B6B73").attr("stroke-width", 2.2);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 28})`).call(d3.axisBottom(x).ticks(narrow ? 3 : 6).tickFormat(d3.format(",")));
    const dur = animate && !reduced() ? 650 : 0;
    rows.forEach((r, i) => {
      const y = 4 + i * rh, by = narrow ? y + 20 : y + 7, bh = narrow ? 16 : 20;
      if (r.branch && rows[i - 1] && !rows[i - 1].branch) svg.append("line").attr("x1", 0).attr("x2", W).attr("y1", y - 2).attr("y2", y - 2).attr("stroke", "#C9D3D7").attr("stroke-dasharray", "3 4");
      svg.append("text").attr("x", narrow ? lw + 4 : 0).attr("y", narrow ? y + 14 : y + 22).attr("font-size", 13).attr("font-weight", r.kind === "level" ? 600 : 400).attr("font-style", r.branch ? "italic" : null).text(r.name);
      const x0 = x(Math.min(r.a, r.b)), x1 = x(Math.max(r.a, r.b));
      const clear = r.kind === "level" || r.s.clear, good = r.b < r.a;
      const fill = r.kind === "level" ? (r.branch ? "#5B6B73" : "#24333B") : !clear ? "url(#wfh2)" : good ? "#167D83" : "#7A2546";
      const rect = svg.append("rect").attr("y", by).attr("height", bh).attr("rx", 2).attr("fill", fill).attr("stroke", clear ? null : "#5B6B73");
      if (r.kind === "step") rect.attr("x", x(r.a)).attr("width", 0).transition().delay(dur * i * 0.8).duration(dur).attr("x", x0).attr("width", Math.max(2, x1 - x0));
      else rect.attr("x", x0).attr("width", 0).transition().delay(dur * i * 0.8).duration(dur).attr("width", Math.max(2, x1 - x0));
      if (r.kind === "step") {
        const g = svg.append("g").attr("opacity", dur ? 0 : 1);
        g.append("line").attr("x1", x(r.lo)).attr("x2", x(r.hi)).attr("y1", by + bh / 2).attr("y2", by + bh / 2).attr("stroke", "#24333B").attr("stroke-width", 1.3);
        [r.lo, r.hi].forEach((v) => g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", by + 3).attr("y2", by + bh - 3).attr("stroke", "#24333B").attr("stroke-width", 1.3));
        if (dur) g.transition().delay(dur * i * 0.8 + dur).duration(200).attr("opacity", 1);
      }
      const txt = r.kind === "level" ? n0(r.b) : `${signed(n0)(r.s.mean)}${r.s.clear ? "" : " · not clear"}`;
      const tx = narrow ? W - 4 : x(Math.max(r.a, r.b, r.hi ?? 0)) + 8;
      svg.append("text").attr("x", tx).attr("y", narrow ? y + 14 : by + bh - 5).attr("text-anchor", narrow ? "end" : "start").attr("font-size", 12.5).attr("font-weight", 600)
        .attr("fill", r.kind === "step" && !r.s.clear ? "#52626A" : "#24333B").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 4).text(txt);
    });
    const tot = R.P0.uncovered_dde - R.P3.uncovered_dde, s1 = -T["P1-P0"].uncovered_dde.mean;
    read.html(`<b>${esc(SCN[S])}:</b> of the ${n0(tot)} demand-day equivalents removed by the full second-distributor plan, extra warehouse stock accounts for <b>${pct(s1 / tot)}</b>, sharing for ${pct(-T["P2-P1"].uncovered_dde.mean / tot)} and the second distributor for ${pct(-T["P3-P2"].uncovered_dde.mean / tot)}. Hatched bars are not clearly different from zero.`);
  };
  chips.selectAll("button").data(Object.keys(SCN)).join("button").attr("type", "button").attr("class", "chip").text((s) => SCN[s]).on("click", (e, s) => { WF.scn = s; draw(true); });
  btn.on("click", () => draw(true));
  draw(false);
}

// 9.7 (measured part) · the replicated outage test
function chartOutages(el) {
  if (!el) return;
  const o = D.diagnostics?.outages?.results; if (!o) { el.innerHTML = `<p class="note">Replicated outage test not found.</p>`; return; }
  const rows = [["With assumed distributor outages", o.with_outages.P3_minus_P2], ["Outages switched off", o.outages_off.P3_minus_P2]];
  const W = Math.max(280, el.clientWidth || 420), lw = W < 520 ? 0 : 240, rh = W < 480 ? 46 : 34, H = rows.length * rh + 34;
  const mx = d3.max(rows, ([, r]) => -r.lo) * 1.1, x = d3.scaleLinear().domain([0, mx]).range([lw + 4, W - 90]).nice();
  const host = d3.select(el).html(vizHead("The outage test, repeated six times", "Normal operations. Further cut in unmet demand from the second distributor alone, on top of extra stock and sharing, in demand-day equivalents over two years.", `<span class="badge sim">6 paired runs · 95% intervals</span>`));
  const svg = host.append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", rows.map(([k, r]) => `${k}: ${n0(-r.mean)} fewer (95% interval ${n0(-r.hi)} to ${n0(-r.lo)})`).join("; "));
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(",")));
  rows.forEach(([k, r], i) => {
    const y = 4 + i * rh, by = lw ? y + 6 : y + 20;
    svg.append("text").attr("x", 0).attr("y", lw ? y + 20 : y + 13).attr("font-size", 13).text(k);
    svg.append("rect").attr("x", x(0)).attr("y", by).attr("width", Math.max(2, x(-r.mean) - x(0))).attr("height", 18).attr("rx", 2).attr("fill", i ? "#9AAAB1" : "#167D83");
    svg.append("line").attr("x1", x(-r.hi)).attr("x2", x(-r.lo)).attr("y1", by + 9).attr("y2", by + 9).attr("stroke", "#24333B").attr("stroke-width", 1.3);
    [-r.hi, -r.lo].forEach((v) => svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", by + 3).attr("y2", by + 15).attr("stroke", "#24333B").attr("stroke-width", 1.3));
    svg.append("text").attr("x", x(-r.lo) + 8).attr("y", by + 14).attr("font-size", 12.5).attr("font-weight", 600).text(`${n0(-r.mean)} fewer`);
  });
}

function findingsViz() {
  if (!L) return;
  const S = Object.keys(L);
  const f1 = $("#f1-viz");
  if (f1) {
    if (!f1.querySelector("#replay-x")) f1.innerHTML = `<div class="viz-pair"><div id="f1-a"></div><div id="replay-x" class="trace"></div></div>`;
    chartResilience($("#f1-a")); replayExperience($("#replay-x"));
  }
  const f2 = $("#f2-viz"); if (f2) { if (!f2.querySelector("#f2-a")) f2.innerHTML = `<div class="diag" id="f2-a"></div>`; chartScenarios($("#f2-a")); }
  const f3 = $("#f3-viz");
  if (f3) { f3.innerHTML = `<div class="viz-pair"><div id="f3-a"></div><div id="f3-b"></div></div>`; chartTradeoff($("#f3-a")); chartFinance($("#f3-b")); }
  const f4 = $("#f4-viz"); if (f4) { if (!f4.querySelector("#f4-a")) f4.innerHTML = `<div class="diag" id="f4-a"></div>`; chartSteps($("#f4-a")); }
  const f5 = $("#f5-viz");
  if (f5) { f5.innerHTML = `<div id="f5-net"></div><div class="diag" id="f5-out"></div>`; chartNetwork($("#f5-net")); chartOutages($("#f5-out")); }
  const f6 = $("#f6-viz");
  if (f6) { f6.innerHTML = `<div class="diag">` + vizHead("Independent maker compared with a second distributor", "Difference in unmet demand, by situation. Demand-day equivalents over two years.") + `<div id="f6-bars"></div></div>`;
    miniBars($("#f6-bars"), S.map((s) => ({ k: SCN[s], v: STP[s]["P4-P3"].uncovered_dde.mean, c: STP[s]["P4-P3"].uncovered_dde.mean < 0 ? "#167D83" : "#7A2546", clear: STP[s]["P4-P3"].uncovered_dde.clear })), { fmtV: (v) => `${v > 0 ? "worse by" : "better by"} ${n0(Math.abs(v))}`, label: "Independent manufacturer compared with a second distributor, unmet demand", hatch: (d) => !d.clear, note: "Hatched = not clearly different from zero. Words give the direction." }); }
}

// ---------------------------------------------------------------- E · evidence room
function evidenceRoom() {
  const a = D.config.assumptions, m = D.meta;
  const cells = [
    ["Research question", `<p>How can hospitals keep the right medicines available, in the right place, at the right time, without tying up unnecessary capital or letting stock expire?</p>`],
    ["Data sources", `<p>Every item on this page is one of five kinds: <b>real</b> (published rules and shortage evidence, linked), <b>fictional</b> (the network, medicines and suppliers), <b>assumption</b> (rates such as outages and the 10% cost of capital), <b>simulated</b> (all results) or <b>illustrative</b> (the batch examples and animations). No real organisation supplied data.</p><p>The six-month distributor stock is based on a DoH requirement. The model applies it as 180 days, met in full by every distributor; real compliance was not measured.</p>`],
    ["Rule, assumption and reality", `<p><b>The rule.</b> <a href="https://www.doh.gov.ae/-/media/Feature/Resources/Circulars/2026/58--2026.ashx" target="_blank" rel="noopener">DoH Abu Dhabi Circular 58/2026</a> (1 April 2026) requires authorised pharmaceutical agents, suppliers and distributors to keep at least six months of stock of registered products, based on average Abu Dhabi demand, and to report monthly. Import permits require at least two-thirds of a product's shelf life left (<a href="https://mohap.gov.ae/en/services/issue-of-permit-to-import-medicines-from-a-local-agent" target="_blank" rel="noopener">MoHAP permit service</a>).</p><p><b>The assumption.</b> The model sets 180 days at every distributor and assumes it is always met in full. <b>Reality</b> is not measured here: no compliance data was available. <b>The result</b> is simulated under that assumption.</p>`],
    ["Method", `<p>Daily, batch-level simulation with first-expiry-first-out issuing and order-up-to replenishment. ${m.replications} paired runs per plan and situation, ${m.warmup_days} warm-up days then ${m.eval_days} evaluated days, common random numbers across plans.</p>`],
    ["Key assumptions", `<ul><li>Distributors hold ${a.upstream.e0_floor_days} days of stock in every plan</li><li>Distributor outages about ${a.upstream.background_agent_outage_rate_per_year} a year</li><li>Cost of capital ${Math.round(a.finance.holding_rate_per_year * 100)}% a year</li><li>Emergency price premium ${Math.round(a.finance.spot_premium * 100)}%</li></ul>`],
    ["Limitations", `<ul><li>Portfolio profile: ${m.replications} paired runs, not the full research design</li><li>No clinical, procurement or regulatory validation</li><li>Distributors' six-month stock assumed always met in full</li><li>Shortages are not valued in money</li><li>Batch replay recorded for one medicine only</li></ul>`],
    ["Version history", `<ul><li><b>v1.0.0</b> (Nov 2026): portfolio run, 150 medicines, 6 runs</li><li><b>v1.0.1</b>: label and display fixes; invalid analyses withheld</li><li><b>v1.0.2</b> (Dec 2026): narrow corrected reruns of the paradox cells and the market-share setting; outage check repeated with 6 paired runs. The main experiment was not rerun and its results are unchanged.</li><li><b>v1.0.3</b> (Dec 2026): no reruns. The second distributor's benefit is now reported on its own (on top of extra stock and sharing), not combined with sharing; regulatory wording separates the rule from the model's assumption; finance wording separates money tied up from yearly costs; a decision brief replaces the recommendations.</li><li><b>v1.0.4</b> (Dec 2026): no reruns, results unchanged. Presentation and accessibility fixes after the published review: direct section links, journey icons and labels, hero readability, replay buttons, table keyboard access and contrast; the factory-shutdown wording now explains that the second distributor's cut there comes from ordinary distributor outages.</li></ul>`],
    ["Downloads", `<ul><li><a href="./data/story.json" download>Headline figures</a> (story.json)</li><li><a href="./data/main.json" download>Main results</a> (main.json)</li><li><a href="./data/diagnostics.json" download>Diagnostics and claim registry</a></li><li><a href="./data/factorial.json" download>Exploratory combinations</a></li></ul>`],
    ["Reproducibility", `<p>Python 3, automated tests, fixed seeds. <code>python run_project.py --profile portfolio</code> rebuilds the main results; <code>scripts/derive_story_data.py</code> the headline figures; <code>scripts/diagnostics_v102.py</code> the v1.0.2 checks; <code>scripts/verify_claims.py</code> checks ${D.diagnostics?.claims?.length ?? "every"} headline numbers against the saved results.${D.diagnostics?.repro ? ` Two main runs were rerun from scratch in v1.0.2 and matched the saved results exactly.` : ""}</p>`],
    ["Who did what", `<ul><li><b>Akash Gajjar</b> chose the question, the Abu Dhabi setting, the plans and the situations, directed the research and design, and reviewed each version.</li><li><b>AI assistants</b> (Claude by Anthropic and ChatGPT by OpenAI) did much of the coding, testing, analysis and site building under his direction, and checked the figures against the simulation outputs.</li><li><b>Not done:</b> no review by a pharmacist, hospital supply chain team or regulator, and no real hospital data.</li></ul>`],
    ["Methods used", `<ul><li>Inventory and replenishment policy</li><li>Discrete-time simulation with repeated, paired runs</li><li>Python, SQL (DuckDB), D3</li><li>Paired bootstrap intervals for uncertainty</li></ul>`],
    ["Code and data", `<p><a href="${repo}" target="_blank" rel="noopener">github.com/akashgajjar07-hue/the-last-dose</a><br>Code under MIT. Simulated outputs under CC BY 4.0.</p>`],
  ];
  $("#ev-grid").innerHTML = cells.map(([h, b]) => `<div><h3>${h}</h3>${b}</div>`).join("");
  const jump = $("#ev-jump");
  if (jump && !jump.childElementCount) {
    jump.innerHTML = `<span>Go to</span>` + [...document.querySelectorAll("#evidence details.drawer")].map((d) => `<a href="#${d.id}">${esc(d.querySelector("summary h3")?.textContent || d.id)}</a>`).join("");
    jump.addEventListener("click", (e) => { const a = e.target.closest("a"); if (!a) return; const d = document.querySelector(a.getAttribute("href")); if (d) d.open = true; });
  }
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
    <p class="note">${esc(story.method.interval)}. Negative means less unmet demand. "Not clear" means the interval includes zero. Each step is measured against the plan before it, so no step is credited with another step's improvement.</p></div>
    <div class="panel" id="mx-panel"></div>`;
  chartMatrix($("#mx-panel"));
}

// ---------------------------------------------------------------- F · executive conclusion
function conclusion() {
  const el = $("#concl-body"); if (!el) return;
  const p0 = L.S0.P0, p1 = L.S0.P1, o = D.diagnostics?.outages?.results;
  const cut = 1 - p1.uncovered_dde / p0.uncovered_dde, carry = p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed;
  const outShare = o ? 1 - o.outages_off.P3_minus_P2.mean / o.with_outages.P3_minus_P2.mean : null;
  const e0v = p0.avg_e0_inventory_aed, dInv = p1.avg_inventory_aed - p0.avg_inventory_aed;
  const tiers = d3.rollup(D.catalog?.skus || [], (v) => v.length, (d) => d.planning_priority);
  const expUp = d3.extent(Object.keys(L), (s) => (L[s].P1.expiry_aed - L[s].P0.expiry_aed) / 2);
  const recs = [
    ["Actual upstream stock", "How much stock do our distributors really hold for each medicine, and is it in date?", `The model assumes six months, worth about ${aedM(e0v)}, which is about ${Math.round(e0v / p0.avg_inventory_aed)} times the warehouse and hospitals' own stock. Disruptions that stopped new supply barely changed total unmet demand because of it.`, "f1"],
    ["Distributor compliance and reliability", "Do distributors meet the six-month requirement in practice, and how often do they fail to deliver?", `The requirement exists (DoH Circular 58/2026); compliance was not measured. The model assumes full compliance and about one distributor outage a year.`, "f5"],
    ["Manufacturer dependencies", "Which medicines depend on one factory, even when bought from two distributors?", "In the model, a second distributor buying from the same factories could not replace a stopped factory's supply; its benefit came from covering ordinary distributor outages. Only an independent manufacturer covered blocked batches, for 60% of medicines.", "f6"],
    ["Working capital", "How much extra money can be tied up in stock, and at what cost of capital?", `Extra warehouse stock tied up about ${aedM(dInv)} more, and its carrying cost was about ${aedShort(carry)} a year at an assumed 10%, an opportunity cost rather than cash spent.`, "f3"],
    ["Medicine criticality", "Which medicines must never run short, and which can wait for the next delivery?", `The model used a synthetic priority list: 60 extra days for ${tiers.get(1) ?? 27} medicines, 30 for ${tiers.get(2) ?? 67}, none for ${tiers.get(3) ?? 56}. A hospital would set this from its own clinical priorities.`, "f2"],
    ["Shelf life and expiry", "Which medicines arrive with little life left, and how much would expire if we held more?", `Extra stock raised expiry write-offs by about ${aedShort(expUp[0])} to ${aedShort(expUp[1])} a year in the model. Short shelf-life medicines held long upstream can arrive close to expiry.`, "f7"],
    ["Real disruption history", "How often have our medicines actually been held, delayed, recalled or short-dated?", `In the model, quality holds and short-dated deliveries hurt most, and extra stock cut unmet demand by about ${pct(cut)} in normal operations. Those effects depend on assumed disruption rates.`, "f2"],
  ];
  el.innerHTML = `<p class="concl-lead">For this fictional network, <b>most of the protection came from stock: the six months that the model assumes distributors hold, and up to 60 extra days at the central warehouse for the most exposed medicines</b>. Each added safeguard after that earned less than it appeared to, and the money it ties up should be decided openly.</p>
    <h3 class="brief-h">Decision brief: what to investigate before considering these plans</h3>
    <p class="brief-note">Questions raised by a simulation of a fictional network. They are not pharmaceutical, clinical or procurement recommendations.</p>
    <ol class="recs brief">${recs.map(([h, q, t, f]) => `<li><h3>${esc(h)}</h3><p class="q">${esc(q)}</p><p>${esc(t)} <a href="#${f}">See finding ${f.slice(1).padStart(2, "0")}</a></p></li>`).join("")}</ol>
    <div class="concl-grid">
      <div><h3>What this project does not show</h3><ul><li>Whether any plan is worth its cost: shortages are not valued in money.</li><li>How real Abu Dhabi hospitals or distributors perform: the network and its data are fictional.</li><li>Clinical consequences: unmet demand is not a count of patients or missed treatments.</li></ul></div>
      <div><h3>What I would do next</h3><ul><li>Replace the assumed outage rate with real distributor outage history.</li><li>Put a money value on shortages, so the trade-off can be priced.</li><li>Test the short shelf-life paradox with real medicines and real distributor stock rotation.</li></ul></div>
      <div><h3>Who did what</h3><p>Akash Gajjar set the question, setting and design and reviewed every version. AI assistants (Claude and ChatGPT) did much of the coding, analysis and site building under his direction. No pharmacist, hospital or regulator has reviewed it.</p></div>
    </div>`;
}

function navSpy() {
  const links = [...document.querySelectorAll(".nav a")];
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id))); }), { rootMargin: "-45% 0px -50% 0px" });
  ["top", "journey", "lab", "findings", "evidence", "conclusion"].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
