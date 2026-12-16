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
  hero(); summary60(); journey(); runInit(); batches(); lab(); findings(); simStrip(); evidenceRoom(); navSpy();
  let t; window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { batchRun(); drawWaterfall(); findingsViz(); simStrip(); }, 200); });
}

// ---------------------------------------------------------------- A · Behind every dose
function hero() {
  const p0 = L.S0.P0, p1 = L.S0.P1;
  const cut = 1 - p1.uncovered_dde / p0.uncovered_dde;
  const dInv = p1.avg_inventory_aed - p0.avg_inventory_aed;
  const dCarry = p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed;
  const m = D.meta, w = (v) => `${(100 * v / p1.avg_inventory_aed).toFixed(1)}%`;
  $("#hero-facts").innerHTML = `
    <div class="to-head"><span class="badge sim">Simulation result</span><p><b>The trade-off, in normal operations.</b> Baseline plan compared with up to 60 extra days of stock at the central warehouse. Means of ${m.replications} runs of ${m.eval_days} days.</p></div>
    <div class="to-grid">
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">1</i>Demand met</span><span class="v">≈ ${pct(cut)} <small>less unmet demand</small></span><span class="t">${n0(p0.uncovered_dde)} → ${n0(p1.uncovered_dde)} demand-day equivalents over two years</span></div>
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">2</i>Money held in stock</span><span class="v">${aedM(p0.avg_inventory_aed)} <small>→</small> ${d3.format(",.1f")(p1.avg_inventory_aed / 1e6)}M</span>
        <span class="to-bars" aria-hidden="true"><span style="width:${w(p0.avg_inventory_aed)}"></span><span style="width:100%"></span></span>
        <span class="t">Average value of stock on hand. <b>A level, not a yearly bill.</b></span></div>
      <div class="to-cell"><span class="to-q"><i aria-hidden="true">3</i>Yearly cost of holding the extra</span><span class="v">≈ ${aedShort(dCarry)} <small>a year</small></span><span class="t">10% of the extra ${aedM(dInv)} held. The 10% cost of capital is an assumption.</span></div>
    </div>`;
}

function summary60() {
  const p0 = L.S0.P0, p1 = L.S0.P1, m = D.meta, nSku = D.catalog?.skus?.length ?? 150;
  const stats = [[nSku, "medicines", "fictional, in six forms"], [6, "hospitals", "fictional, in Abu Dhabi"], [m.eval_days, "days", "simulated per run, after warm-up"], ["5 × 8", "plans × situations", `each run ${m.replications} times`]];
  $("#ov-stats").innerHTML = stats.map(([v, k, t]) => `<div><span class="v">${v}</span><span class="k">${k}</span><span class="t">${t}</span></div>`).join("");
  const share = -STP.S0["P2-P1"].uncovered_dde.mean / p1.uncovered_dde;
  const items = [
    ["The problem", "Running out of a medicine is costly. So is holding too much: every extra box ties up money and can expire. How much stock is enough, and where should it sit?"],
    ["The discovery", `Extra warehouse stock roughly halved unmet demand in most situations, but raised the stock held from ${aedM(p0.avg_inventory_aed)} to ${aedM(p1.avg_inventory_aed)}. Sharing between hospitals added about ${pct(share)} more. A second distributor's benefit rests mostly on one assumption.`],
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
    say: "The factory restarts and the distributor rebuilds its stock. In this example the stoppage never reached the hospital, because stock upstream absorbed it." },
  { at: 4, day: 150, tag: "Used for patients", use: "Used, with time to spare", f: "on", pile: 6,
    say: "The batch is used with about 19 months of shelf life to spare. Left too long in the wrong place, it would have expired and been written off." },
];
const STATIONS = ["factory", "agent", "warehouse", "hospital", "dose"];
const ST_NAME = { factory: "Manufacturer", agent: "Local distributor", warehouse: "Central warehouse", hospital: "Hospital", dose: "Available" };

function batchRun() {
  const el = $("#run-svg"); if (!el) return;
  const W = Math.max(300, el.clientWidth || 900), vert = W < 640;
  const H = vert ? 600 : 268;
  const pos = STATIONS.map((k, i) => vert ? { x: 46, y: 46 + i * 120 } : { x: 70 + i * (W - 140) / 4, y: 128 });
  const tok = (i) => (vert ? { x: Math.min(W - 120, 250), y: pos[i].y } : { x: pos[i].x, y: 44 });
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
  g.append("svg").attr("x", -17).attr("y", -17).attr("width", 34).attr("height", 34).attr("viewBox", "0 0 34 34").html((d) => ICON[d].replace(/^<svg[^>]*>|<\/svg>$/g, ""));
  const nameAt = vert ? { x: 44, y: -2, a: "start" } : { x: 0, y: 52, a: "middle" };
  g.append("text").attr("x", nameAt.x).attr("y", nameAt.y).attr("text-anchor", nameAt.a).attr("font-size", 14).attr("font-weight", 600).attr("fill", "#24333B").text((d) => ST_NAME[d]);
  // factory state and distributor stock pile
  const fs = svg.append("g").attr("class", "fstate").attr("transform", vert ? `translate(${pos[0].x + 44},${pos[0].y + 10})` : `translate(${pos[0].x - 44},${pos[0].y + 66})`);
  fs.append("rect").attr("width", 88).attr("height", 22).attr("rx", 4);
  fs.append("text").attr("x", 44).attr("y", 15).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("letter-spacing", ".05em");
  const pile = svg.append("g").attr("class", "pile").attr("transform", vert ? `translate(${pos[1].x + 44},${pos[1].y + 10})` : `translate(${pos[1].x - 45},${pos[1].y + 66})`);
  pile.selectAll("rect").data(d3.range(6)).join("rect").attr("x", (d) => d * 15).attr("width", 12).attr("height", 14).attr("rx", 2);
  pile.append("text").attr("class", "pile-t").attr("x", 0).attr("y", 30).attr("font-size", 11.5).attr("fill", "#52626A");
  // the batch token
  const t = svg.append("g").attr("class", "token").attr("transform", `translate(${tok(0).x},${tok(0).y})`);
  t.append("rect").attr("class", "halo").attr("x", -26).attr("y", -24).attr("width", 52).attr("height", 48).attr("rx", 10).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", 1.5);
  t.append("rect").attr("x", -8).attr("y", -15).attr("width", 16).attr("height", 7).attr("rx", 1.5).attr("fill", "#167D83");
  t.append("rect").attr("x", -10).attr("y", -9).attr("width", 20).attr("height", 24).attr("rx", 3).attr("fill", "#E9F0F2").attr("stroke", "#24333B").attr("stroke-width", 1.2);
  t.append("rect").attr("x", -10).attr("y", -1).attr("width", 20).attr("height", 9).attr("fill", "#fff").attr("stroke", "#24333B").attr("stroke-width", .8);
  t.append("text").attr("class", "tok-lot").attr("x", 32).attr("y", -6).attr("font-size", 12).attr("font-weight", 600).attr("fill", "#24333B").text("Lot B-2041");
  t.append("text").attr("class", "tok-tag").attr("x", 32).attr("y", 11).attr("font-size", 12).attr("fill", "#52626A");
  t.append("text").attr("class", "tok-hold").attr("x", 0).attr("y", 5).attr("text-anchor", "middle").attr("font-size", 10).attr("font-weight", 700).attr("fill", "#7A2546");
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
  d3.select("#run-play").attr("aria-pressed", String(on)).text(on ? "Pause" : RUN.i === RUN_STEPS.length - 1 ? "Replay" : "Play");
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
  const W = Math.max(300, el.clientWidth || 900), narrow = W < 600, H = narrow ? 330 : 300, m = { l: 52, r: narrow ? 14 : 16, t: 24, b: 26 };
  const gap = 34, h1 = narrow ? 80 : 86, top2 = m.t + h1 + gap, h2 = H - top2 - m.b - 20;
  const x = d3.scaleLinear().domain(d3.extent(a.days)).range([m.l, W - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img")
    .attr("aria-label", `Simulation trace for one medicine over two years. Distributor stock dips during the factory shutdown but hospitals stay supplied. Days with unmet demand: ${ua.length} in the baseline, ${ub.length} with extra warehouse stock.`);
  const pat = svg.append("defs").append("pattern").attr("id", "evhatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#F4E9ED"); pat.append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 6).attr("stroke", "#7A2546").attr("stroke-opacity", .25).attr("stroke-width", 2);
  if (ev) {
    svg.append("rect").attr("x", x(ev.onset)).attr("width", x(ev.end) - x(ev.onset)).attr("y", m.t).attr("height", top2 + h2 - m.t).attr("fill", "url(#evhatch)");
    svg.append("text").attr("x", x(ev.onset) + 4).attr("y", m.t + 12).attr("font-size", 11).attr("fill", "#7A2546").text(narrow ? "factory stopped" : `factory stopped, days ${ev.onset}–${ev.end}`);
  }
  if (ev && !narrow) svg.append("text").attr("x", x(ev.end) + 8).attr("y", top2 + 22).attr("font-size", 11).attr("fill", "#52626A").call((t) => { t.append("tspan").text("← spike: an emergency order,"); t.append("tspan").attr("x", x(ev.end) + 20).attr("dy", 14).text("placed once the planner is told"); });
  // panel 1: distributor stock
  const y1 = d3.scaleLinear().domain([0, d3.max(a.e0_stock) * 1.05]).range([m.t + h1, m.t + 18]);
  const clipR = svg.select("defs").append("clipPath").attr("id", "revclip").append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", H);
  const rv = svg.append("g").attr("clip-path", "url(#revclip)");
  rv.append("path").attr("d", d3.area().x((d, i) => x(a.days[i])).y0(y1(0)).y1((d) => y1(d))(a.e0_stock)).attr("fill", "#DCE6E9");
  rv.append("path").attr("d", d3.line().x((d, i) => x(a.days[i])).y((d) => y1(d))(a.e0_stock)).attr("fill", "none").attr("stroke", "#5B6B73").attr("stroke-width", 1.5);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y1).ticks(2).tickFormat(d3.format("~s")));
  const lab1 = [m.l, m.t - 8];
  svg.append("text").attr("x", lab1[0]).attr("y", lab1[1]).attr("font-size", 12).attr("font-weight", 600).text("Distributor's stock, units (baseline run)");
  // panel 2: usable network stock, two plans
  const sa = avail(a), sb = avail(b);
  const y2 = d3.scaleLinear().domain([0, d3.max([...sa, ...sb]) * 1.08]).range([top2 + h2, top2 + 4]);
  const ln = (arr) => d3.line().x((d, i) => x(a.days[i])).y((d) => y2(d))(arr);
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y2).ticks(3).tickFormat(d3.format("~s")));
  rv.append("path").attr("d", ln(sb)).attr("fill", "none").attr("stroke", "#167D83").attr("stroke-width", 1.8);
  rv.append("path").attr("d", ln(sa)).attr("fill", "none").attr("stroke", "#24333B").attr("stroke-width", 1.2).attr("stroke-dasharray", "4 3");
  const tickY = top2 + h2 + 4;
  rv.selectAll("rect.ua").data(ua).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY).attr("width", 2).attr("height", 7).attr("fill", "#24333B");
  rv.selectAll("rect.ub").data(ub).join("rect").attr("x", (d) => x(d) - 1).attr("y", tickY + 9).attr("width", 2).attr("height", 7).attr("fill", "#167D83");
  const lab2 = [m.l, top2 - 8];
  svg.append("text").attr("x", lab2[0]).attr("y", lab2[1]).attr("font-size", 12).attr("font-weight", 600).text(narrow ? "Usable stock, units" : "Usable stock at the warehouse and hospitals, units");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickFormat((d) => `day ${d}`));
  const ph = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", "#24333B").attr("stroke-width", 1.5).attr("opacity", 0);
  const d0 = a.days[0], d1 = a.days[a.days.length - 1];
  const say = (day) => {
    const k = Math.max(0, a.days.findIndex((d) => d >= day)), inShut = ev && day >= ev.onset && day <= ev.end;
    $("#replay-read").innerHTML = `<b>Day ${day}</b>${inShut ? ` · <span class="shut">factory stopped</span>` : ""} · distributor stock ${n0(a.e0_stock[k])} units · days short so far: baseline <b>${ua.filter((d) => d <= day).length}</b>, extra stock <b>${ub.filter((d) => d <= day).length}</b>`;
  };
  $("#replay-read").innerHTML = `Press replay to watch the ${d1 - d0 + 1} evaluated days play out.`;
  d3.select("#trace-replay").on("click", () => {
    const dur = reduced() ? 0 : 10000;
    ph.attr("opacity", 1);
    clipR.interrupt().attr("width", x(d0)).transition().duration(dur).ease(d3.easeLinear).attr("width", W)
      .tween("read", () => (t) => { const day = Math.round(d0 + t * (d1 - d0)); ph.attr("x1", x(day)).attr("x2", x(day)); say(day); })
      .on("end", () => { ph.attr("opacity", 0); say(d1); });
  });
  d3.select(el).append("div").attr("class", "legend").html(`<span><i style="background:#24333B;height:2px;vertical-align:4px"></i>Baseline (dashed line)</span><span><i style="background:#167D83;height:3px;vertical-align:3px"></i>Extra warehouse stock (solid line)</span><span>Short marks under the chart = a day with unmet demand (top row baseline, bottom row extra stock)</span><span><i style="background:#F4E9ED;border:1px solid #7A2546"></i>Shutdown (hatched)</span>`);
}

// ---------------------------------------------------------------- C · planning laboratory
const LAB = { scn: "S1", buffer: 1, share: 0, source: "single", metric: "uncovered_dde" };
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
  const WHY = {
    P1: "More stock waits at the central warehouse, so when supply slows or demand jumps there is more to draw on.",
    P2: "Hospitals can also move stock to where it is needed. On top of the extra stock, this adds little, because the warehouse already rebalances supply.",
    P3: "A second distributor covers the times the first one has an outage. Both buy from the same factories, so it does not help when a factory stops.",
    P4: "Part of the supply comes from a different manufacturer. That keeps flowing when the main factory has a problem, at an 8% price premium.",
  };
  const SCN_WHY = {
    S2: "In a quality hold, the held factory's stock is blocked wherever it sits, including the extra stock built from it.",
    S5: "With short-dated deliveries, extra stock arrives already old, so it cannot be held long before it expires.",
  };
  const change = cut >= 0.005 ? `cuts unmet demand by <b>${pct(cut)}</b>` : cut <= -0.005 ? `<b>increases</b> unmet demand by <b>${pct(-cut)}</b>` : "leaves unmet demand about the same";
  $("#lab-verdict").innerHTML = `<span class="v-scn"><b>${esc(SCN[LAB.scn])}.</b> ${esc(SCN_LINE[LAB.scn])}</span>` + (P === "P0"
    ? `<span class="v-main">This is the baseline plan. Add a step on the left to see what it changes.</span>`
    : `<span class="v-main">Compared with the baseline, this plan ${change} and holds <b>${aedM(cur.avg_inventory_aed - base.avg_inventory_aed)}</b> more stock on average.</span>
       <span class="v-why"><b>Why:</b> ${esc(WHY[P])}${SCN_WHY[LAB.scn] && P !== "P4" ? ` ${esc(SCN_WHY[LAB.scn])}` : ""}</span>`);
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
    P3: "Its benefit rests mostly on an assumed outage rate of about one a year. Read finding 04 before relying on it.",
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
  const shareC = share.filter((d) => d.clear), dualC = dual.filter((d) => d.clear);
  const lc = (x) => x.toLowerCase();
  const F = [
    { id: "f1", lay: "stack", h: `Extra warehouse stock roughly halves unmet demand in ${big.length} of ${S.length} situations.`,
      e: "More stock means fewer shortages, more or less in proportion to how much is added, whatever goes wrong.",
      f: `Up to 60 extra days of stock at the central warehouse cut unmet demand by <b>${rng(big.map((d) => d.r))}</b> in ${big.length} situations. It did much less in ${small.map((d) => `${lc(SCN[d.s])} (<b>${pct(d.r)}</b>)`).join(" and ")}.`,
      w: "Extra stock is the strongest single lever tested, but not a universal one. It cannot help when the stock itself is blocked, or arrives already close to expiry.",
      l: `${D.meta.replications} paired runs per situation on a fictional network. Percentages are relative cuts in unmet demand, not percentage points.`,
      c: (red.every((d) => d.clear) ? conf("Clear in all situations", "sim") : conf("Clear in most situations", "sim")) },
    { id: "f2", lay: "stack", h: "That protection nearly doubles the money held in stock.",
      e: "If the extra stock is used eventually, protection should cost little.",
      f: `In normal operations the average value of stock on hand rose from <b>${aedM(p0.avg_inventory_aed)}</b> to <b>${aedM(p1.avg_inventory_aed)}</b>. Carrying the extra ${aedM(p1.avg_inventory_aed - p0.avg_inventory_aed)} costs about <b>${aedShort(p1.annual_carrying_cost_aed - p0.annual_carrying_cost_aed)} a year</b>. Expiry write-offs rose by ${aedShort(d3.min(expY))} to ${aedShort(d3.max(expY))} a year, depending on the situation.`,
      w: `The ${aedM(p1.avg_inventory_aed - p0.avg_inventory_aed)} is money tied up, not spent every year. The yearly cost is the carrying cost plus extra expiry, which a finance team would weigh against the shortages avoided.`,
      l: "The 10% yearly cost of capital is an assumption. The model puts no money value on a shortage, so it cannot say whether the trade is worth making.",
      c: conf("Clear in all situations", "sim") + " " + conf("10% rate is an assumption", "assume") },
    { id: "f3", lay: "split", h: "Sharing stock between hospitals adds little on top.",
      e: "One hospital's surplus should cover another's shortage, so sharing should save a lot.",
      f: `On top of extra stock, sharing cut unmet demand by only another <b>${rng1(shareC.map((d) => d.r))}</b> (clear in ${shareC.length} of ${S.length} situations). Changing the setting for transfers of near-expiry stock never changed the results.`,
      w: "Most of the improvement belongs to the extra stock. Each step on this site is credited only with its own change, so sharing does not get credit for what the stock did.",
      l: "Sharing was only simulated on top of extra stock, never on its own.",
      c: conf("Small but consistent", "sim") },
    { id: "f4", lay: "stack", h: "A second distributor looks strong, but its benefit rests on one assumption.",
      e: "Two distributors mean two supply routes, so they should protect against most disruptions.",
      f: `A second distributor cut unmet demand by another <b>${rng(dualC.map((d) => d.r))}</b> in ${dualC.length} of ${S.length} situations. But both distributors buy from the same factories. In a separate one-run check of normal operations, the combined gain from sharing and a second distributor fell from <b>947 to 74</b> demand-day equivalents when distributor outages were switched off.`,
      w: "About 92% of that gain comes from covering distributor outages, which the model assumes happen about once a year. That rate is not estimated from data. Real outage history should be checked before paying for a second distributor.",
      l: "The outage check is a single run of one situation, with no confidence interval. Treat it as a warning sign, not a measurement.",
      c: conf("Depends on an assumption", "warn") + " " + conf("One-run check", "assume") },
    { id: "f5", lay: "split", h: "An independent manufacturer protects differently, and costs more.",
      e: "A different manufacturer should be the best protection, because it does not share the main factory's problems.",
      f: `It added about <b>${aedM(prem)} over two years</b> in price premiums in normal operations. Compared with a second distributor it did ${p4worse.length ? "worse" : "no better"} on unmet demand in ${p4worse.length} situations and better only in ${p4better.map((s) => lc(SCN[s])).join(", ") || "none"}, where every batch from the main factory is blocked.`,
      w: "It is insurance against one specific risk: a quality problem that blocks a factory's batches. A second distributor buying from the same factory cannot cover that risk.",
      l: "Better availability in a quality hold does not show that it pays for itself, because the model does not value shortages in money. It is available for 60% of medicines in this model.",
      c: conf("Clear across runs", "sim") },
    { id: "f6", lay: "stack", h: "Unexpected: the distributors' own six months of stock absorbs most disruptions.",
      e: "A factory shutdown of three to six months should cause widespread shortages.",
      f: `Under the baseline plan, unmet demand rose clearly only in ${moved.map((s) => `${lc(SCN[s])} (${signed(pct)(L[s].P0.uncovered_dde / base0 - 1)})`).join(" and ")}. In a factory shutdown it barely moved, because distributors hold about six months of stock in every plan.`,
      w: "Where real distributors hold less, hospitals are more exposed than this model shows. A planner should know how much stock sits upstream, and who owns it.",
      l: "Six months of distributor stock is a rule of the model, not a measurement. It is separate from the 'up to 60 extra days' at the warehouse. Its cost sits with the distributors and is not in the hospitals' stock value.",
      c: conf("Model rule drives this result", "warn") },
  ];
  const part = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  $("#find-list").innerHTML = F.map((f, i) => `<li class="finding ${f.lay}" id="${f.id}"><div class="f-text"><p class="f-num">Finding ${String(i + 1).padStart(2, "0")}</p><h3>${f.h}</h3>
      <dl class="f-grid">${part("You might expect", f.e)}${part("What the simulation found", f.f)}${part("Why it matters", f.w)}${part("Limits", f.l)}</dl><div class="conf">${f.c}</div></div><div class="viz" id="${f.id}-viz"></div></li>`).join("") +
    `<li class="finding open-q" id="f7"><div class="f-text"><p class="f-num">Not shown</p><h3>Two analyses need a corrected rerun before they can be used.</h3><p>The resilience paradox grid has invalid cells at the two-thirds freshness level: a whole-day rounding step rejected every import there, so those cells read zero for a technical reason. One sensitivity setting (market share) was never applied in the run. Both are labelled in the Evidence Room and left out of the findings until a corrected rerun is approved.</p><div class="conf">${conf("Inconclusive", "warn")}</div></div></li>`;
  findingsViz();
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
  if (note) svg.append("text").attr("x", 0).attr("y", H - 4).attr("font-size", 11.5).attr("fill", "#52626A").text(note);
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
  tags.append("text").attr("x", 16).attr("font-size", narrow ? 11 : 12).attr("font-weight", 600).attr("fill", "#24333B").text((p) => lab[p]);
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
      if (sub) g.append("text").attr("y", 38).attr("text-anchor", "middle").attr("font-size", 10.5).attr("font-weight", 600).attr("letter-spacing", ".04em").attr("fill", st === "ok" ? "#52626A" : stroke).text(sub);
    };
    n.f.forEach((f) => { const st = fState(f); node(fx, fy[f], `F-${f}`, st === "stop" ? "STOPPED" : st === "hold" ? "ON HOLD" : f === "A" ? "MAIN" : "OTHER", st, "sq"); });
    n.d.forEach((d) => { const st = dState(d); node(dx, dy[d[0]], `D${d[0]}`, st === "out" ? "OUTAGE" : st === "hold" ? "BLOCKED" : st === "stock" ? "OWN STOCK" : "", st === "out" ? "hold" : st, "c"); });
    node(wx, 105, "W", "WAREHOUSE", "ok", "c");
    card.append("p").attr("class", "net-out").text(OUT[ev][n.k]);
  });
  host.append("div").attr("class", "legend").html(`<span><i style="background:#167D83;height:3px;vertical-align:3px"></i>Supplying (solid)</span><span><i style="border-top:2px dashed #5B6B73;height:0;vertical-align:4px"></i>Running on stored stock (long dashes)</span><span><i style="border-top:2px dotted #7A2546;height:0;vertical-align:4px"></i>Cut, marked ✕ (dots)</span><span>F = factory · D = distributor · W = central warehouse</span>`);
  const row = (s) => `<tr><th scope="row">${esc(SCN[s])}</th>${["P2", "P3", "P4"].map((p) => { const v = L[s][p].uncovered_dde, best = v === d3.min(["P2", "P3", "P4"], (q) => L[s][q].uncovered_dde); return `<td class="num">${best ? `<b>${n0(v)}</b> <span class="best">lowest</span>` : n0(v)}</td>`; }).join("")}</tr>`;
  host.append("div").attr("class", "tablewrap").html(`<table class="net-res"><caption>Measured: unmet demand, demand-day equivalents over two years (mean of six runs)</caption><thead><tr><th scope="col">Situation</th><th scope="col" class="num">One distributor<span>extra stock + sharing</span></th><th scope="col" class="num">Two distributors</th><th scope="col" class="num">Independent maker</th></tr></thead><tbody>${["S0", "S1", "S2"].map(row).join("")}</tbody></table>`);
}

function findingsViz() {
  if (!L) return;
  const S = Object.keys(L);
  chartScenarios($("#f1-viz"));
  const f2 = $("#f2-viz");
  if (f2) { f2.innerHTML = `<div class="viz-pair"><div id="f2-a"></div><div id="f2-b"></div></div>`; chartTradeoff($("#f2-a")); chartFinance($("#f2-b")); }
  const S0 = STP.S0, tot = -(L.S0.P3.uncovered_dde - L.S0.P0.uncovered_dde);
  const f3 = $("#f3-viz");
  if (f3) { f3.innerHTML = vizHead("Each step credited with its own change", "Normal operations. Demand-day equivalents removed, and share of the total.") + `<div id="f3-bars"></div>`;
    miniBars($("#f3-bars"), [{ k: "Extra stock", v: -S0["P1-P0"].uncovered_dde.mean, c: "#167D83" }, { k: "+ hospital sharing", v: -S0["P2-P1"].uncovered_dde.mean, c: "#6FB3B7" }, { k: "+ second distributor", v: -S0["P3-P2"].uncovered_dde.mean, c: "#5B6B73" }], { fmtV: (v) => `${n0(v)} · ${pct(v / tot)}`, label: "Contribution of each step to the cut in unmet demand, normal operations" }); }
  const f4 = $("#f4-viz");
  if (f4) { f4.innerHTML = `<div id="f4-net"></div><div class="diag">${vizHead("The one-run outage check", "Gain from sharing plus a second distributor, normal operations.", `<span class="badge assume">Single run · no interval</span>`)}<div id="f4-bars"></div></div>`;
    chartNetwork($("#f4-net"));
    miniBars($("#f4-bars"), [{ k: "With assumed outages", v: 947 }, { k: "Outages switched off", v: 74 }], { fmtV: (v) => `${n0(v)} fewer`, label: "Cut in unmet demand from sharing plus a second distributor, with and without assumed distributor outages, one run", hatch: () => true, note: "Hatched bars: one run, so no confidence interval." }); }
  const f5 = $("#f5-viz");
  if (f5) { f5.innerHTML = vizHead("Independent maker compared with a second distributor", "Difference in unmet demand, by situation.") + `<div id="f5-bars"></div>`;
    miniBars($("#f5-bars"), S.map((s) => ({ k: SCN[s], v: STP[s]["P4-P3"].uncovered_dde.mean, c: STP[s]["P4-P3"].uncovered_dde.mean < 0 ? "#167D83" : "#7A2546", clear: STP[s]["P4-P3"].uncovered_dde.clear })), { fmtV: (v) => `${v > 0 ? "worse by" : "better by"} ${n0(Math.abs(v))}`, label: "Independent manufacturer compared with a second distributor, unmet demand", hatch: (d) => !d.clear, note: "Hatched = not clearly different from zero." }); }
  const f6 = $("#f6-viz");
  if (f6) {
    if (!f6.querySelector("#sim-strip")) f6.innerHTML = `<div class="viz-pair wide-r"><div id="f6-bars"></div><div class="trace">${vizHead("Replay: one medicine through a factory shutdown", "", `<span class="badge sim">Simulation output · one run</span>`)}<div class="replay-bar"><button type="button" class="btn small" id="trace-replay">Replay the two years</button><p id="replay-read" class="replay-read" aria-live="polite"></p></div><p class="note" id="sim-strip-sub"></p><div id="sim-strip"></div></div></div>`;
    const fb = $("#f6-bars"); fb.innerHTML = vizHead("Baseline plan, every situation", "Unmet demand, demand-day equivalents over two years.") + `<div id="f6-b"></div>`;
    miniBars($("#f6-b"), S.map((s) => ({ k: SCN[s], v: L[s].P0.uncovered_dde, c: L[s].P0.uncovered_dde / L.S0.P0.uncovered_dde > 1.25 ? "#7A2546" : "#5B6B73" })), { fmtV: (v) => (v / L.S0.P0.uncovered_dde > 1.25 ? `${n0(v)} · much higher` : n0(v)), label: "Unmet demand under the baseline plan, by situation" });
  }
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
    <p class="note">${esc(story.method.interval)}. Negative means less unmet demand. "Not clear" means the interval includes zero. Each step is measured against the plan before it, so no step is credited with another step's improvement.</p></div>`;
}

function navSpy() {
  const links = [...document.querySelectorAll(".nav a")];
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + en.target.id))); }), { rootMargin: "-45% 0px -50% 0px" });
  ["top", "journey", "lab", "findings", "evidence"].forEach((id) => { const s = document.getElementById(id); if (s) io.observe(s); });
}
