import * as d3 from "d3";
import "./style.css";
import { renderStory } from "./story.js";

// ---------------------------------------------------------------- utilities
const $ = (s) => document.querySelector(s);
const fmt = { n0: d3.format(",.0f"), n1: d3.format(",.1f"), p1: d3.format(".1%"), p2: d3.format(".2%"), aed: (v) => "AED " + d3.format(",.0f")(v) };
const safe = (f, v) => (v === null || v === undefined || Number.isNaN(v) ? "—" : f(v));
// Clinical Modern palette. "burgundy" etc. are legacy role names kept so the research views did not need rewriting:
// burgundy = primary data series (teal), muted = secondary series, rose = light fill, plum = ink, berry = risk/notice (wine).
const C = { burgundy: "#167D83", ivory: "#F5F7F8", rose: "#DCE6E9", muted: "#8A9AA1", plum: "#24333B", berry: "#7A2546", ok: "#0F676C", warn: "#8A6A1F", wine: "#7A2546" };
const POL_COL = { P0: "#24333B", P1: "#5B6B73", P2: "#6FB3B7", P3: "#167D83", P4: "#7A2546" };
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const tip = $("#tooltip");
function showTip(e, html) { tip.innerHTML = html; tip.hidden = false; tip.style.left = Math.min(e.clientX + 14, innerWidth - 300) + "px"; tip.style.top = e.clientY + 14 + "px"; }
function hideTip() { tip.hidden = true; }
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const empty = (el, msg) => { d3.select(el).html(`<p class="empty">${esc(msg)}</p>`); };
const width = (el) => Math.max(320, (typeof el === "string" ? $(el) : el).clientWidth || 600);
// Writes text as wrapped lines inside maxW (approximate glyph width); returns the baseline y of the next line.
function wrapText(svg, str, x, y, maxW, fs = 12, fill) {
  const per = Math.max(10, Math.floor(maxW / (fs * 0.56))), words = String(str).split(" "), lines = [];
  let cur = "";
  words.forEach((wd) => { if ((cur + " " + wd).trim().length > per && cur) { lines.push(cur); cur = wd; } else cur = (cur + " " + wd).trim(); });
  if (cur) lines.push(cur);
  const t = svg.append("text").attr("x", x).attr("y", y).attr("font-size", fs);
  if (fill) t.attr("fill", fill);
  lines.forEach((ln, i) => t.append("tspan").attr("x", x).attr("dy", i ? fs * 1.35 : 0).text(ln));
  return y + lines.length * fs * 1.35;
}

async function load(name, optional = true) {
  try { const r = await fetch(`./data/${name}`); if (!r.ok) throw new Error(r.status); return await r.json(); }
  catch (e) { if (!optional) throw e; return null; }
}

// ---------------------------------------------------------------- state
const S = { scn: null, pol: "P0", site: 0, day: 0, sku: null, mode: "single", trace: null, cache: {} };
let D = {};

async function init() {
  const names = ["meta", "catalog", "dependency", "evidence", "config", "main", "paired", "pareto", "factorial", "recovery", "paradox", "sensitivity", "budget", "site_fill", "traces_index", "validation", "openfda_snapshot", "story", "diagnostics"];
  const vals = await Promise.all(names.map((n) => load(n + ".json")));
  names.forEach((n, i) => (D[n] = vals[i]));
  if (!D.meta || !D.catalog) { document.body.insertAdjacentHTML("beforeend", `<p class="empty" style="padding:2rem">Simulation assets not found. Run <code>python run_project.py --profile quick</code> first.</p>`); return; }
  $("#runlabel").textContent = `Results: ${D.meta.profile_label.replace(" - ", ", ")}. ${D.meta.n_hospitals} hospitals, ${D.meta.n_skus} medicines, ${D.meta.eval_days} evaluated days. Run on ${new Date(D.meta.generated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}.`;
  $("#foot-text").textContent = `${D.meta.disclosure} ${String(D.meta.professional_validation || "").replace(/^Not obtained\.\s*/, "")} Code: MIT. Simulated outputs: CC BY 4.0. ${D.diagnostics?.version ? `Release v${D.diagnostics.version} (site, wording and checks). ` : ""}Main simulation results: run version ${D.meta.version}, with the labelled v1.0.2 corrected reruns.`;
  renderStory(D);
  chapter1();
  setupControls();
  await refresh();
  // Charts size themselves to their container, so the Evidence Room drawers redraw when opened.
  document.querySelectorAll("details.drawer").forEach((d) => d.addEventListener("toggle", () => { if (d.open && d.querySelector("#us-chart, #replay")) { chapter1(); refresh(false); } }));
  window.addEventListener("resize", debounce(() => refresh(false), 250));
  // Wide tables: label and make focusable whenever the page redraws them.
  new MutationObserver(debounce(labelScrollers, 200)).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", debounce(labelScrollers, 300));
  labelScrollers();
  landOnHash();
}

// A direct link such as /#journey: the browser jumps before the charts above it are drawn,
// so the section ends up far below the header. Jump again once the page has its full height,
// unless the reader has already started scrolling.
function landOnHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id || !document.getElementById(id)) return;
  let moved = false;
  const off = () => { moved = true; };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => window.addEventListener(e, off, { once: true, passive: true }));
  const go = () => { const t = document.getElementById(id); if (t && !moved) t.scrollIntoView({ block: "start", behavior: "instant" }); };
  requestAnimationFrame(go);
  [400, 1200, 2500].forEach((ms) => setTimeout(go, ms));
}

// A table wider than its box scrolls sideways. Keyboard users need to reach it and screen
// readers need a name for it, so each such box becomes a focusable, labelled region.
function labelScrollers() {
  document.querySelectorAll(".tablewrap").forEach((el) => {
    const scrolls = el.scrollWidth > el.clientWidth + 1;
    if (scrolls && !el.dataset.sx) {
      const cap = el.querySelector("caption")?.textContent?.trim();
      const head = el.closest(".panel, .diag, section, details")?.querySelector("h3, h4, summary")?.textContent?.trim();
      el.dataset.sx = "1"; el.tabIndex = 0; el.setAttribute("role", "region");
      el.setAttribute("aria-label", `${cap || head || "Table"}, scrolls sideways`);
    } else if (!scrolls && el.dataset.sx) {
      delete el.dataset.sx; el.removeAttribute("tabindex"); el.removeAttribute("role"); el.removeAttribute("aria-label");
    }
  });
}
function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }

// ---------------------------------------------------------------- Chapter I
function chapter1() {
  const ev = D.evidence; if (!ev) return;
  d3.select("#us-chart").html(""); d3.select("#echelons").html("");
  // US shortages (categorical, gaps acknowledged)
  const el = $("#us-chart"), w = width(el), h = 240, m = { t: 20, r: 10, b: 30, l: 40 };
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Bar chart of selected US active shortage counts");
  const x = d3.scaleBand().domain(ev.us_shortages.points.map((p) => p.period)).range([m.l, w - m.r]).padding(.35);
  const y = d3.scaleLinear().domain([0, 340]).range([h - m.b, m.t]);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4));
  svg.selectAll("rect.b").data(ev.us_shortages.points).join("rect").attr("x", (d) => x(d.period)).attr("width", x.bandwidth()).attr("y", (d) => y(d.value)).attr("height", (d) => y(0) - y(d.value)).attr("fill", (d, i) => (i === 4 ? C.muted : C.burgundy))
    .on("mousemove", (e, d) => showTip(e, `${d.period}: ${d.value}${d.note ? " — " + d.note : ""}`)).on("mouseleave", hideTip);
  svg.selectAll("text.v").data(ev.us_shortages.points).join("text").attr("x", (d) => x(d.period) + x.bandwidth() / 2).attr("y", (d) => y(d.value) - 4).attr("text-anchor", "middle").attr("font-size", 12).text((d) => d.value);
  $("#us-note").innerHTML = `${esc(ev.us_shortages.note)} <a href="${ev.us_shortages.source}" target="_blank" rel="noopener">Source</a>`;
  // cases
  const cases = d3.select("#cases").selectAll("button").data(ev.cases).join("button").attr("class", "case").attr("type", "button").attr("aria-pressed", "false")
    .html((d) => `<b>${esc(d.title)}</b>${esc(d.when)}`).on("click", function (e, d) {
      cases.attr("aria-pressed", "false"); d3.select(this).attr("aria-pressed", "true");
      $("#case-detail").innerHTML = `<p>${esc(d.what)}</p><p><b>Mechanism in model:</b> ${esc(d.mechanism)}</p><p><span class="tag real">${d.label}</span> <a href="${d.source}" target="_blank" rel="noopener">Source</a></p>`;
    });
  // echelons
  echelonDiagram();
  // regulatory table
  $("#regtable").innerHTML = `<table><thead><tr><th>Rule</th><th>Scope</th><th>Evidence</th><th>How the model uses it</th></tr></thead><tbody>${ev.regulatory.map((r) => `<tr><td>${esc(r.rule)} <a href="${r.source}" target="_blank" rel="noopener">↗</a></td><td>${esc(r.scope)}</td><td><span class="tag real">${esc(r.status)}</span></td><td>${esc(r.model)}</td></tr>`).join("")}</tbody></table>`;
  $("#industry").innerHTML = ev.industry.map((i) => `<p><b>${esc(i.name)}</b> — <i>${esc(i.status)}</i> <span class="tag real">${esc(i.label)}</span><br><span class="note">${esc(i.text)}</span></p>`).join("") + `<p class="note">No real organisation supplied data to, or endorsed, this project.</p>`;
  // segmentation
  const pp = d3.rollup(D.catalog.skus, (v) => v.length, (d) => d.planning_priority);
  $("#segmentation").innerHTML = `<table><tbody>
    <tr><th>Essentiality</th><td>Population priority (WHO EML). Here only a <b>synthetic</b> reference flag <span class="tag assumed">ASSUMED</span>.</td></tr>
    <tr><th>Clinical criticality</th><td>Patient consequence of absence. Decided by clinicians and P&amp;T committees — <b>outside model authority</b>.</td></tr>
    <tr><th>Supply vulnerability</th><td>Likelihood and recovery of supply failure — the dependency graph's independence score <span class="tag sim">SIMULATED</span>.</td></tr></tbody></table>
    <p>Planning Priority in this catalogue: PP-1 <b>${pp.get(1) || 0}</b> · PP-2 <b>${pp.get(2) || 0}</b> · PP-3 <b>${pp.get(3) || 0}</b>. <span class="note">Planning priority is a supply-planning label, not a clinical classification.</span></p>`;
  $("#provenance").innerHTML = `<div class="legend"><span><span class="tag real">REAL</span> published records and rules</span><span><span class="tag derived">DERIVED</span> computed from documented sources</span><span><span class="tag assumed">ASSUMED</span> declared modelling parameters</span><span><span class="tag sim">SIMULATED</span> fictional operational transactions</span><span><span class="tag unavail">UNAVAILABLE</span> could not be established</span></div>
    <p class="note">openFDA snapshot status: <b>${esc(D.openfda_snapshot?.status || "UNAVAILABLE")}</b>${D.openfda_snapshot?.records ? ` — ${D.openfda_snapshot.records} package-level rows, snapshot descriptives only` : " — not used for any estimate"}. Health Product Shortages Canada and TGA data are not used (schema/licence unresolved; TGA reproduction restricted).</p>`;
}

function echelonDiagram() {
  const el = $("#echelons"), w = width(el), h = 190;
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Three echelons: upstream agents, central warehouse, hospitals");
  const boxes = [
    { x: .03, t: "E0 · Authorised agents", s: "Agent-owned · ≥6-month floor (Abu Dhabi market demand)", s2: "Not visible to the network planner" },
    { x: .37, t: "E1 · Central warehouse", s: "Network-owned · receipt quarantine", s2: "Expiry-aware replenishment, allocation" },
    { x: .71, t: "E2 · Hospitals", s: "Network-owned · FEFO issuing", s2: "Transfers under approval rules" }];
  const bw = w * .26;
  boxes.forEach((b, i) => {
    const g = svg.append("g").attr("transform", `translate(${b.x * w},30)`);
    g.append("rect").attr("width", bw).attr("height", 110).attr("fill", i === 0 ? C.ivory : "#fff").attr("stroke", C.plum).attr("stroke-dasharray", i === 0 ? "4 3" : null);
    g.append("text").attr("x", 12).attr("y", 28).attr("font-size", 15).attr("font-weight", 600).text(b.t);
    g.append("text").attr("x", 12).attr("y", 58).attr("font-size", 12).text(b.s);
    g.append("text").attr("x", 12).attr("y", 80).attr("font-size", 12).attr("fill", C.berry).text(b.s2);
    if (i < 2) svg.append("path").attr("d", `M${b.x * w + bw + 6},85 L${boxes[i + 1].x * w - 6},85`).attr("stroke", C.burgundy).attr("marker-end", "url(#arr)");
  });
  svg.append("defs").append("marker").attr("id", "arr").attr("viewBox", "0 0 10 10").attr("refX", 9).attr("refY", 5).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto").append("path").attr("d", "M0,0L10,5L0,10z").attr("fill", C.burgundy);
  svg.append("text").attr("x", 10).attr("y", 178).attr("font-size", 12).attr("fill", C.plum).text("Inventory value metrics count E1 + E2 only. E0 stock and expiry are the agents' and are reported separately.");
}

// ---------------------------------------------------------------- controls
function setupControls() {
  const idx = D.traces_index || [];
  const scns = [...new Set(idx.map((d) => d.scenario))];
  const pols = [...new Set(idx.map((d) => d.policy))];
  const SCN_PLAIN = { S0: "Normal operations", S1: "Factory shutdown", S2: "Quality hold", S3: "Shipping route disrupted", S4: "Demand surge", S5: "Short-dated deliveries", S6: "Recovery oversupply", S7: "Compound disruption" };
  const scnName = (s) => `${s} · ${SCN_PLAIN[s] || D.config?.scenarios?.[s]?.name || ""}`;
  const polName = (p) => `${p} · ${D.config?.policies?.[p]?.name || ""}`;
  $("#sel-scn").innerHTML = scns.map((s) => `<option value="${s}">${esc(scnName(s))}</option>`).join("");
  $("#sel-pol").innerHTML = pols.map((p) => `<option value="${p}">${esc(polName(p))}</option>`).join("");
  $("#sel-site").innerHTML = D.catalog.sites.map((s) => `<option value="${s.site_id}">${esc(s.name)}</option>`).join("");
  S.scn = scns.includes("S1") ? "S1" : scns[0]; S.pol = pols[0];
  $("#sel-scn").value = S.scn; $("#sel-pol").value = S.pol;
  $("#sel-scn").onchange = (e) => { S.scn = e.target.value; refresh(); };
  $("#sel-pol").onchange = (e) => { S.pol = e.target.value; refresh(); };
  $("#sel-site").onchange = (e) => { S.site = +e.target.value; refreshDay(); };
  $("#sel-day").oninput = (e) => { S.day = +e.target.value; refreshDay(); };
  $("#btn-reset").onclick = () => { S.site = 0; $("#sel-site").value = 0; S.day = defaultDay(); $("#sel-day").value = S.day; refreshDay(); };
  const ts = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku);
  $("#trace-sku-name").textContent = ts ? ts.name : "—";
  $("#sel-sku").innerHTML = D.catalog.skus.map((s) => `<option value="${s.sku}">${esc(s.code)} · ${esc(s.therapeutic_class)} · PP-${s.planning_priority}</option>`).join("");
  S.sku = D.meta.trace_sku; $("#sel-sku").value = S.sku;
  $("#sel-sku").onchange = (e) => { S.sku = +e.target.value; atlas(); };
  document.querySelectorAll("#atlas-seg button").forEach((b) => (b.onclick = () => { document.querySelectorAll("#atlas-seg button").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); S.mode = b.dataset.mode; atlas(); }));
  $("#sel-metric").onchange = () => paired();
  $("#btn-export").onclick = exportCsv;
}

async function getTrace(s, p) {
  const key = `${s}_${p}`;
  if (!S.cache[key]) S.cache[key] = await load(`traces/${key}.json`);
  return S.cache[key];
}
function defaultDay() {
  const e = (S.trace?.events || []).find((x) => x.type !== "freshness" && x.type !== "demand");
  const days = Object.keys(S.trace?.snapshots || {}).map(Number);
  if (!days.length) return 0;
  const target = e ? e.onset + Math.round(e.duration / 2) : days[Math.floor(days.length / 2)];
  return days.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a), days[0]);
}

async function refresh(resetDay = true) {
  S.trace = await getTrace(S.scn, S.pol);
  const sl = $("#sel-day");
  if (S.trace) { sl.max = S.trace.days.length - 1; if (resetDay) { S.day = defaultDay(); } sl.value = S.day; }
  atlas(); paradox(); replay(); matrix(); frontier(); paired(); sites(); recovery(); sensitivity(); negatives(); method();
  refreshDay();
}
function nearestKey(obj, day) { const ks = Object.keys(obj || {}).map(Number).filter((k) => k <= day); return ks.length ? Math.max(...ks) : null; }
function refreshDay() {
  $("#day-out").textContent = `day ${S.day}`;
  usableGap(); expiryClock(); countdown(); poTimeline(); desk(); replayCursor();
}

// ---------------------------------------------------------------- Chapter II
function snapshot() { const k = nearestKey(S.trace?.snapshots, S.day); return k === null ? null : S.trace.snapshots[k]; }

function usableGap() {
  const snap = snapshot(); const el = "#usable-gap";
  if (!snap) return empty(el, "No snapshot available for this day.");
  const rows = snap.locations.map((L) => {
    let usable = 0, exposed = 0, quar = 0;
    L.batches.forEach((b) => { if (b.hold !== "released") quar += b.qty; else { exposed += Math.min(b.qty, b.hard_exposure); usable += b.qty - Math.min(b.qty, b.hard_exposure); } });
    return { site: L.site, name: D.catalog.sites[L.site]?.name, usable, exposed, quar, total: usable + exposed + quar };
  });
  const w = width(el), narrow = w < 560, bh = 22, h = rows.length * (bh + 10) + (narrow ? 84 : 50), m = { l: narrow ? 104 : 140, r: narrow ? 92 : 120 };
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.total) || 1]).range([m.l, w - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Physical versus usable inventory by site");
  const pd = svg.append("defs").append("pattern").attr("id", "ug-exp").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
  pd.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.wine); pd.append("line").attr("y2", 6).attr("stroke", "#fff").attr("stroke-width", 2);
  const keys = [["usable", C.burgundy, "Projected usable locally (solid)"], ["exposed", "url(#ug-exp)", "Projected hard-expiry exposure (striped)"], ["quar", C.rose, "Quarantined (pale)"]];
  rows.forEach((r, i) => {
    const y = 10 + i * (bh + 10); let x0 = m.l;
    svg.append("text").attr("x", 0).attr("y", y + 15).attr("font-size", 12).attr("font-weight", r.site === S.site ? 700 : 400).text(narrow && r.name && r.name.length > 16 ? r.name.slice(0, 15) + "…" : r.name);
    keys.forEach(([k, col, lab]) => { const wv = x(r[k]) - x(0); svg.append("rect").attr("x", x0).attr("y", y).attr("width", Math.max(0, wv)).attr("height", bh).attr("fill", col).on("mousemove", (e) => showTip(e, `${r.name}<br>${lab}: ${fmt.n0(r[k])} units`)).on("mouseleave", hideTip); x0 += wv; });
    svg.append("text").attr("x", x0 + 6).attr("y", y + 15).attr("font-size", 12).text(`${fmt.n0(r.total)} physical`);
  });
  const lg = svg.append("g").attr("transform", narrow ? `translate(0,${h - 64})` : `translate(${m.l},${h - 18})`);
  keys.forEach(([k, col, lab], i) => { const lx = narrow ? 0 : i * 250, ly = narrow ? i * 20 : 0; lg.append("rect").attr("x", lx).attr("y", ly).attr("width", 12).attr("height", 12).attr("fill", col).attr("stroke", "#5B6B73").attr("stroke-width", .5); lg.append("text").attr("x", lx + 16).attr("y", ly + 10).attr("font-size", 12).text(lab); });
}

function expiryClock() {
  const snap = snapshot(), el = "#expiry-clock";
  if (!snap) return empty(el, "No snapshot available.");
  const t = snap.t, batches = [];
  snap.locations.forEach((L) => L.batches.forEach((b) => batches.push({ ...b, site: L.site, mu: L.mu })));
  if (!batches.length) return empty(el, "No stock held on this day.");
  const w = width(el), sites = snap.locations.map((l) => l.site), h = sites.length * 40 + 60, m = { l: 140, r: 20, t: 20, b: 30 };
  const x = d3.scaleLinear().domain([t, Math.max(t + 120, d3.max(batches, (b) => b.exp))]).range([m.l, w - m.r]);
  const y = d3.scaleBand().domain(sites).range([m.t, h - m.b]).padding(.3);
  const r = d3.scaleSqrt().domain([0, d3.max(batches, (b) => b.qty)]).range([3, 16]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "group").attr("aria-label", "Batches by expiry date and site");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(8).tickFormat((d) => `day ${d}`));
  svg.append("line").attr("x1", x(t + 90)).attr("x2", x(t + 90)).attr("y1", m.t).attr("y2", h - m.b).attr("stroke", C.muted).attr("stroke-dasharray", "3 3");
  svg.append("text").attr("x", x(t + 90) + 4).attr("y", m.t + 8).attr("font-size", 12).attr("fill", C.berry).text("near-expiry threshold (90 days)");
  sites.forEach((s) => svg.append("text").attr("x", 0).attr("y", y(s) + y.bandwidth() / 2 + 4).attr("font-size", 12).attr("font-weight", s === S.site ? 700 : 400).text(D.catalog.sites[s]?.name));
  svg.selectAll("circle").data(batches).join("circle").attr("cx", (b) => x(b.exp)).attr("cy", (b) => y(b.site) + y.bandwidth() / 2).attr("r", (b) => r(b.qty))
    .attr("fill", (b) => (b.hold !== "released" ? C.rose : b.hard_exposure > 0 ? C.wine : C.burgundy)).attr("stroke", C.plum).attr("stroke-width", .5).attr("tabindex", 0).attr("role", "button")
    .attr("aria-label", (b) => `Batch ${b.bid}, ${b.qty} units, expires day ${b.exp}`)
    .on("mousemove", (e, b) => showTip(e, `Batch ${b.bid} · ${b.qty} units<br>${b.remaining} days left · ${b.hold}`)).on("mouseleave", hideTip)
    .on("click", (e, b) => batchDetail(b, snap)).on("keydown", (e, b) => { if (e.key === "Enter") batchDetail(b, snap); });
}

function batchDetail(b, snap) {
  const cfg = D.config.assumptions, m = cfg.transfers.margin_days, tau = 1;
  const sku = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku);
  const expected = Math.min(b.qty, Math.round(b.mu * Math.max(0, b.remaining)));
  const recips = b.site === 0 ? [] : snap.locations.filter((L) => L.site !== 0 && L.site !== b.site && L.mu > 0).map((L) => {
    const ahead = L.batches.filter((x) => x.hold === "released" && x.exp <= b.exp).reduce((a, x) => a + x.qty, 0);
    const cap = Math.floor(L.mu * (b.remaining - tau - m) - ahead); return { name: D.catalog.sites[L.site].name, cap };
  }).filter((r) => r.cap > 0);
  const reasons = [];
  if (b.site === 0) reasons.push("Warehouse stock is allocated through requisitions, not lateral transfer.");
  if (b.hold !== "released") reasons.push(`Batch is in ${b.hold} quarantine — not transferable or issuable.`);
  if (sku?.controlled) reasons.push("Controlled medicine — never transferred (conservative rule).");
  if (b.remaining - tau - m <= 0) reasons.push(`Less than ${tau + m} days of usable life after transit and margin.`);
  if (b.remaining <= 90) reasons.push("Near-expiry: any transfer requires simulated governance approval.");
  $("#batch-detail").innerHTML = `<b>Batch ${b.bid}</b> at ${esc(D.catalog.sites[b.site].name)} — ${b.qty} units, manufactured day ${b.mfg}, expires day ${b.exp} (${b.remaining} days left).<br>
    Local demand forecast ${fmt.n1(b.mu)} units/day → expected local consumption before expiry (after earlier batches): <b>${fmt.n0(b.qty - b.hard_exposure)}</b> units.
    Projected hard-expiry exposure <b>${fmt.n0(b.hard_exposure)}</b> units (potential write-off ${fmt.aed(b.write_off_aed)}); projected near-expiry exposure ${fmt.n0(b.near_exposure)} units.
    <span class="note">Projections, not realised write-off. Realised expiry is recorded only at hard expiry in the batch ledger.</span><br>
    <b>Eligible recipients:</b> ${recips.length ? recips.map((r) => `${esc(r.name)} (can use ≤ ${fmt.n0(r.cap)})`).join(", ") : "none"}.
    ${reasons.length ? `<br><b>Constraints:</b> ${reasons.map(esc).join(" ")}` : ""}`;
}

function atlas() {
  const dep = D.dependency?.skus?.[S.sku]?.[S.mode]; const el = "#atlas";
  if (!dep) return empty(el, "Dependency data unavailable.");
  const levels = ["agent", "mah", "manufacturer", "facility", "api", "route"], labels = ["Authorised agent", "MAH", "Manufacturer", "Facility", "API source", "Logistics route"];
  const w = width(el), h = 300, colX = (i) => 70 + i * ((w - 140) / (levels.length - 1));
  const nodes = levels.map((l) => [...new Set(dep.paths.map((p) => p[l]))]);
  const pos = {}; nodes.forEach((ns, i) => ns.forEach((n, j) => (pos[levels[i] + n] = [colX(i), 60 + (j + 1) * ((h - 80) / (ns.length + 1))])));
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "group").attr("aria-label", "Supply dependency graph");
  labels.forEach((l, i) => svg.append("text").attr("x", colX(i)).attr("y", 24).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600).text(l));
  dep.paths.forEach((p) => { for (let i = 0; i < levels.length - 1; i++) { const a = pos[levels[i] + p[levels[i]]], b = pos[levels[i + 1] + p[levels[i + 1]]]; svg.append("line").attr("class", "edge").attr("data-n", JSON.stringify(levels.map((l) => l + p[l]))).attr("x1", a[0]).attr("y1", a[1]).attr("x2", b[0]).attr("y2", b[1]).attr("stroke", C.muted).attr("stroke-width", 1 + 5 * p.share); } });
  nodes.forEach((ns, i) => ns.forEach((n) => {
    const [x, y] = pos[levels[i] + n];
    const g = svg.append("g").attr("tabindex", 0).attr("role", "button").attr("aria-label", `${labels[i]} ${n}`).style("cursor", "pointer");
    g.append("circle").attr("cx", x).attr("cy", y).attr("r", 11).attr("fill", "#fff").attr("stroke", C.burgundy).attr("stroke-width", 1.5);
    g.append("text").attr("x", x).attr("y", y + 26).attr("text-anchor", "middle").attr("font-size", 12).text(n);
    const pick = () => {
      svg.selectAll("line.edge").attr("stroke", function () { return JSON.parse(this.dataset.n).includes(levels[i] + n) ? C.burgundy : C.rose; });
      const exposed = Object.entries(D.dependency.skus).filter(([, v]) => v[S.mode].paths.some((p) => p[levels[i]] === n)).map(([k]) => D.catalog.skus[+k]);
      $("#atlas-detail").innerHTML = `<b>${labels[i]} ${esc(n)}</b> supplies <b>${exposed.length}</b> simulated presentation(s) under this sourcing mode: ${exposed.slice(0, 30).map((s) => esc(s.code)).join(", ")}${exposed.length > 30 ? "…" : ""}.`;
    };
    g.on("click", pick).on("keydown", (e) => { if (e.key === "Enter") pick(); });
  }));
  const c = dep.concentration;
  $("#atlas-metrics").innerHTML = `<table><thead><tr><th>Level</th>${levels.map((l, i) => `<th class="num">${labels[i]}</th>`).join("")}</tr></thead><tbody>
    <tr><td>HHI</td>${levels.map((l) => `<td class="num">${c[l].hhi.toFixed(3)}</td>`).join("")}</tr>
    <tr><td>Effective sources (N<sub>eff</sub>)</td>${levels.map((l) => `<td class="num">${c[l].n_eff.toFixed(2)}</td>`).join("")}</tr></tbody></table>
    <p>Independence score <b>${c.independence_score.toFixed(2)}</b>, limited at the <b>${esc(c.limiting_level)}</b> level. ${S.mode === "dual_agent" && c.agent.n_eff > c.independence_score + .01 ? "Two agents look like two suppliers, but the narrowest level is unchanged: common-mode risk remains." : ""}</p>`;
}

function paradox() {
  const P = D.paradox, el = "#paradox";
  if (!P) { $("#paradox-controls").innerHTML = ""; return empty(el, "Resilience Paradox grid not run in this profile."); }
  const g = P.grid, ctl = $("#paradox-controls");
  if (!ctl.dataset.ready) {
    const sel = (id, lab, vals, f = (v) => v) => `<label>${lab} <select id="${id}">${vals.map((v) => `<option value="${v}">${f(v)}</option>`).join("")}</select></label>`;
    ctl.innerHTML = sel("px-metric", "Show", ["screening_margin", "near_expiry_receipt_rate", "expiry_aed", "e0_expiry_aed", "fill_rate", "mean_remaining_shelf_at_issue"]) + sel("px-f", "Arrival freshness", g.f, (v) => (+v).toFixed(2)) + sel("px-d", "Demand ×", g.d) + sel("px-h", "Hospital floor", g.hmin.map(String)) + sel("px-e1", "Warehouse floor", g.e1.map(String)) + sel("px-s", "Scenario", g.scn);
    ctl.dataset.ready = 1; ctl.querySelectorAll("select").forEach((s) => (s.onchange = paradox));
  }
  const v = (id) => $(id).value, metric = v("#px-metric");
  // v1.0.2: the two-thirds cells come from the corrected rerun (rounding fixed); the original cells stay in paradox.json, unchanged.
  const fix = D.diagnostics?.paradox, is23 = (c) => Math.abs(+c.f - 0.6667) < 1e-3;
  const allCells = fix ? P.cells.filter((c) => !is23(c)).concat(fix.cells_corrected) : P.cells;
  const allGains = fix ? (P.gains || []).filter((c) => !is23(c)).concat(fix.gains_corrected) : P.gains || [];
  const cells = allCells.filter((c) => String(c.f) === v("#px-f") && String(c.d) === v("#px-d") && String(c.hmin) === v("#px-h") && String(c.e1) === v("#px-e1") && c.scenario === v("#px-s"));
  // v1.0.1 check: at arrival freshness equal to the import minimum, the simulator floors expiry to whole days,
  // so every import falls just under the two-thirds rule and is rejected. Those cells are an artefact, not a result.
  const impMin = D.config?.assumptions?.shelf_life?.import_min_fraction ?? 2 / 3;
  const atMin = Math.abs(+v("#px-f") - impMin) < 1e-3, invalidF = atMin && !fix;
  const w = width(el), h = 260, m = { l: 90, r: 20, t: 20, b: 40 };
  const x = d3.scaleBand().domain(g.e0).range([m.l, w - m.r]).padding(.05), y = d3.scaleBand().domain(g.sl).range([m.t, h - m.b]).padding(.05);
  const vals = cells.map((c) => c[metric]).filter((q) => q !== null && q !== undefined);
  const div = metric === "screening_margin";
  const col = div ? null : d3.scaleSequential([d3.min(vals) || 0, d3.max(vals) || 1], d3.interpolateRgb("#fff", C.burgundy));
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Resilience Paradox heatmap");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickFormat((d) => `E0 floor ${d} d${d === 180 ? "" : " (counterfactual)"}`));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickFormat((d) => `SL ${d} d`));
  g.e0.forEach((e0) => g.sl.forEach((sl) => {
    const c = cells.find((q) => q.e0 === e0 && q.sl === sl); const val = c && !invalidF ? c[metric] : null;
    svg.append("rect").attr("x", x(e0)).attr("y", y(sl)).attr("width", x.bandwidth()).attr("height", y.bandwidth()).attr("fill", val === null ? "#eee" : div ? (val < 0 ? C.muted : C.rose) : col(val)).attr("stroke", "#fff");
    svg.append("text").attr("x", x(e0) + x.bandwidth() / 2).attr("y", y(sl) + y.bandwidth() / 2 + 4).attr("text-anchor", "middle").attr("font-size", 12)
      .text(val === null ? (c && invalidF ? "invalid" : "not run") : metric.includes("rate") || metric === "fill_rate" ? fmt.p1(val) : fmt.n0(val));
  }));
  const gains = invalidF ? [] : allGains.filter((q) => String(q.f) === v("#px-f") && String(q.d) === v("#px-d") && String(q.hmin) === v("#px-h") && String(q.e1) === v("#px-e1"));
  $("#paradox-gains").innerHTML = gains.length ? `<table><thead><tr><th>Shelf life</th><th>E0 floor</th><th class="num">Availability gain in outage (pp)</th><th class="num">Extra expiry in normal ops (AED, E0+E1+E2)</th><th class="num">Screening margin</th></tr></thead><tbody>${gains.map((q) => `<tr><td>${q.sl} d</td><td>${q.e0} d</td><td class="num">${fmt.n1(q.availability_gain_pp)}</td><td class="num">${fmt.n0(q.normal_ops_extra_expiry_aed_total)}</td><td class="num">${fmt.n0(q.screening_margin)}</td></tr>`).join("")}</tbody></table><p class="note">Single-presentation experiment. A positive screening margin is not proof of zero expiry risk under uncertainty.${atMin && fix ? " <b>Corrected rerun (v1.0.2)</b>: these cells were invalid in the original run and were rerun with the rounding fixed." : ""}</p>` : `<p class="empty">${invalidF ? "Not shown: at this arrival freshness every import was rejected by a whole-day rounding step in the simulator, so these cells are not valid results. A corrected rerun is pending approval." : "No outage-vs-counterfactual comparison for this combination."}</p>`;
}

// ---------------------------------------------------------------- Chapter III
let replayX = null;
function replay() {
  const tr = S.trace, el = "#replay";
  if (!tr) return empty(el, "No replay trace for this scenario/policy combination.");
  const w = width(el), h = 300, m = { l: 55, r: 20, t: 20, b: 30 };
  const usable = tr.days.map((d, i) => tr.w_avail[i] + d3.sum(tr.h_avail[i]));
  const x = d3.scaleLinear().domain(d3.extent(tr.days)).range([m.l, w - m.r]); replayX = x;
  const y = d3.scaleLinear().domain([0, d3.max([...usable, ...tr.w_ip, ...tr.w_s]) * 1.05 || 1]).range([h - m.b, m.t]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Inventory replay over the evaluation window");
  const narrow = w < 640;
  (tr.events || []).filter((e) => e.type !== "freshness").forEach((e, ei) => {
    svg.append("rect").attr("x", x(e.onset)).attr("width", Math.max(1, x(e.end) - x(e.onset))).attr("y", m.t).attr("height", h - m.t - m.b).attr("fill", C.rose).attr("opacity", .6);
    svg.append("line").attr("x1", x(e.planner_knows)).attr("x2", x(e.planner_knows)).attr("y1", m.t).attr("y2", h - m.b).attr("stroke", C.berry).attr("stroke-dasharray", "2 3");
    // Labels: staggered per event so they do not overlap; flipped left near the right edge; shortened on narrow screens.
    const ly = m.t + 12 + ei * 28, anchorAt = (px) => (px > w * 0.62 ? ["end", px - 3] : ["start", px + 3]);
    const [a1, x1] = anchorAt(x(e.onset)), [a2, x2] = anchorAt(x(e.planner_knows));
    svg.append("text").attr("x", x1).attr("y", ly).attr("text-anchor", a1).attr("font-size", 12).text(narrow ? `${e.type} · day ${e.onset}` : `${e.type} disruption (onset day ${e.onset})`);
    svg.append("text").attr("x", x2).attr("y", ly + 13).attr("text-anchor", a2).attr("font-size", 12).attr("fill", C.berry).text(narrow ? `notice · day ${e.planner_knows}` : `planner notice day ${e.planner_knows} (${e.notice_type})`);
  });
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(8));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5));
  const line = (arr) => d3.line().x((d, i) => x(tr.days[i])).y((d) => y(d))(arr);
  svg.append("path").attr("d", line(tr.w_s)).attr("fill", "none").attr("stroke", C.muted).attr("stroke-dasharray", "5 3");
  svg.append("path").attr("d", line(tr.w_ip)).attr("fill", "none").attr("stroke", C.plum).attr("stroke-width", 1);
  svg.append("path").attr("d", line(usable)).attr("fill", "none").attr("stroke", C.burgundy).attr("stroke-width", 2);
  tr.days.forEach((d, i) => { if (tr.issued[i] < tr.demand[i]) svg.append("rect").attr("x", x(d)).attr("y", h - m.b - 6).attr("width", Math.max(1, x(1) - x(0))).attr("height", 6).attr("fill", C.burgundy); });
  svg.append("line").attr("id", "cursor").attr("y1", m.t).attr("y2", h - m.b).attr("stroke", C.plum);
  svg.on("click", (e) => { const d = Math.round(x.invert(d3.pointer(e)[0])); S.day = Math.max(0, Math.min(tr.days.length - 1, d)); $("#sel-day").value = S.day; refreshDay(); });
  $("#replay-note").innerHTML = `<span class="legend"><span><i style="background:${C.burgundy}"></i>usable network stock (warehouse + hospitals)</span><span><i style="background:${C.plum}"></i>warehouse inventory position</span><span><i style="background:${C.muted}"></i>order-up-to target S</span><span><i style="background:${C.rose}"></i>physical disruption</span><span>ticks on axis = days with unmet demand</span></span> Run summary: fill ${safe(fmt.p2, tr.summary?.fill_rate)}, expiry ${safe(fmt.aed, tr.summary?.expiry_aed)}. Single presentation, replication 0. Click the chart to move the day.`;
  replayCursor();
}
function replayCursor() { if (replayX) d3.select("#cursor").attr("x1", replayX(S.day)).attr("x2", replayX(S.day)); }

function countdown() {
  const el = "#countdown", tr = S.trace; if (!tr) return empty(el, "No trace.");
  const k = nearestKey(tr.forecasts, S.day), fc = k === null ? null : tr.forecasts[k];
  if (!fc || !fc.available) return empty(el, `Forecast unavailable for day ${S.day}${fc?.reason ? " (" + fc.reason + ")" : ""}.`);
  const perCav = Math.max(5, Math.round(fc.mu / 5) * 5 || 5);
  const cav = 40, filled = Math.min(cav, Math.round(fc.usable / perCav));
  const w = width(el), narrow = w < 640, px = narrow ? 10 : 330, py = narrow ? 290 : 0, h = narrow ? 600 : 330, svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", `Usable inventory ${fc.usable} units; probability of depletion within 30 days ${fmt.p1(fc.p_deplete["30"])}`);
  svg.append("rect").attr("x", 10).attr("y", 10).attr("width", 300).attr("height", 200).attr("rx", 14).attr("fill", "#fff").attr("stroke", C.plum);
  for (let i = 0; i < cav; i++) { const cx = 38 + (i % 8) * 35, cy = 36 + Math.floor(i / 8) * 37;
    svg.append("rect").attr("x", cx - 14).attr("y", cy - 9).attr("width", 28).attr("height", 18).attr("rx", 9).attr("fill", C.ivory).attr("stroke", C.muted).attr("stroke-width", .7);
    if (i < filled) svg.append("rect").attr("x", cx - 11).attr("y", cy - 6).attr("width", 22).attr("height", 12).attr("rx", 6).attr("fill", C.burgundy).attr("opacity", 0).transition().duration(reduced ? 0 : 300).delay(reduced ? 0 : i * 8).attr("opacity", 1); }
  let cy0 = wrapText(svg, `Each cavity = ${perCav} inventory units (≈ one day of forecast demand). Not patient doses.`, 10, 228, narrow ? w - 20 : 310, 12);
  wrapText(svg, `Usable now: ${fmt.n0(fc.usable)} units${fc.usable / perCav > cav ? " (more than shown)" : ""} · forecast demand ${fmt.n1(fc.mu)}/day`, 10, cy0 + 4, narrow ? w - 20 : 310, 12);
  const ps = Object.entries(fc.p_deplete); const bx = d3.scaleLinear([0, 1], [0, Math.max(120, narrow ? w - 80 : w - 470)]);
  ps.forEach(([d, p], i) => { const y0 = py + 30 + i * 40;
    svg.append("text").attr("x", px).attr("y", y0).attr("font-size", 12).text(`P(depleted within ${d} days)`);
    svg.append("rect").attr("x", px).attr("y", y0 + 6).attr("width", bx(1)).attr("height", 10).attr("fill", C.rose);
    svg.append("rect").attr("x", px).attr("y", y0 + 6).attr("width", bx(p)).attr("height", 10).attr("fill", C.burgundy);
    svg.append("text").attr("x", px + 6 + bx(1)).attr("y", y0 + 15).attr("font-size", 12).text(fmt.p1(p)); });
  const q = fc.depletion_day_quantiles, tw = (narrow ? w : w - 330) - 20;
  let ty = wrapText(svg, q.p50 !== null ? `If depletion occurs: 10–90% range day +${q.p10} to +${q.p90} (median +${q.p50})` : "Too few depleting paths to state a range.", px, py + 200, tw, 12);
  wrapText(svg, `Known arrivals in horizon: ${fc.arrivals.length ? fc.arrivals.slice(0, 4).map((a) => `+${a[0]}d: ${a[1]}`).join(", ") : "none"}`, px, ty + 4, tw, 12);
  ty = narrow ? h - 48 : 272;
  ty = wrapText(svg, fc.planner_knows_disruption ? "Planner knows of a disruption: arrivals delayed to the estimated recovery date." : "No disruption known to the planner on this day.", 10, ty, w - 20, 12, C.berry);
  wrapText(svg, `Conditional forecast made on day ${k} with information available that day (300 simulated demand paths). Never a precise depletion date.`, 10, ty + 4, w - 20, 12, C.plum);
}

function matrix() {
  const rows = (D.main || []).filter((r) => r.scenario === S.scn), el = "#matrix";
  if (!rows.length) return empty(el, "No aggregated results for this scenario.");
  const cols = [["fill_rate", "Fill", fmt.p2, "max"], ["worst_site_fill", "Worst site", fmt.p2, "max"], ["uncovered_dde", "Uncovered DDE", fmt.n0, "min"], ["expiry_aed", "Expiry (AED)", fmt.n0, "min"], ["avg_inventory_aed", "Avg inventory (AED)", fmt.n0, "min"], ["premium_aed", "Premium (AED)", fmt.n0, "min"], ["transfers", "Transfers", fmt.n0, null], ["e0_expiry_aed", "Agent expiry (AED, E0)", fmt.n0, null]];
  const best = {}; cols.forEach(([k, , , dir]) => { if (!dir) return; const vs = rows.map((r) => r[k]).filter((v) => v !== null); best[k] = dir === "max" ? d3.max(vs) : d3.min(vs); });
  d3.select(el).html(`<table><thead><tr><th>Policy</th>${cols.map((c) => `<th class="num">${c[1]}</th>`).join("")}<th class="num">Reps</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.policy === S.pol ? "best" : ""}"><td>${r.policy} · ${esc(D.config?.policies?.[r.policy]?.name || "")}</td>${cols.map(([k, , f]) => `<td class="num" style="${r[k] === best[k] ? "font-weight:700" : ""}">${safe(f, r[k])}</td>`).join("")}<td class="num">${r.n_reps}</td></tr>`).join("")}</tbody></table><p class="note">Means over replications (${esc(D.meta.profile_label)}). Bold = best in column. Network economics only; E0 agent expiry shown separately. DDE = demand-day equivalents.</p>`);
}

function frontier() {
  const pts = (D.pareto || []).filter((p) => p.scenario === S.scn && p.source === "main"), el = "#frontier";
  if (!pts.length) return empty(el, "No frontier points for this scenario.");
  const f = $("#frontier-filters");
  const pols = [...new Set(pts.map((p) => p.policy))];
  if (f.dataset.scn !== S.scn) { f.innerHTML = pols.map((p) => `<label><input type="checkbox" value="${p}" checked> ${p}</label>`).join(" "); f.dataset.scn = S.scn; f.querySelectorAll("input").forEach((i) => (i.onchange = frontier)); }
  const on = new Set([...f.querySelectorAll("input:checked")].map((i) => i.value)); const sel = pts.filter((p) => on.has(p.policy));
  const w = width(el), h = 320, m = { l: 70, r: 30, t: 20, b: 45 };
  const x = d3.scaleLinear().domain([0, (d3.max(pts, (p) => p.expiry_aed) || 1) * 1.15]).range([m.l, w - m.r]).nice();
  const y = d3.scaleLinear().domain([0, (d3.max(pts, (p) => p.uncovered_dde) || 1) * 1.15]).range([h - m.b, m.t]).nice();
  const r = d3.scaleSqrt().domain([0, d3.max(pts, (p) => p.avg_inventory_aed) || 1]).range([4, 26]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Frontier of expiry write-off versus uncovered demand, bubble area = average inventory");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("~s")));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5));
  svg.append("text").attr("x", w / 2).attr("y", h - 8).attr("text-anchor", "middle").attr("font-size", 12).text("Expiry write-off, network (AED) →");
  svg.append("text").attr("transform", `translate(14,${h / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 12).text("Uncovered demand-day equivalents →");
  svg.selectAll("circle").data(sel).join("circle").attr("cx", (p) => x(p.expiry_aed)).attr("cy", (p) => y(p.uncovered_dde)).attr("r", (p) => r(p.avg_inventory_aed)).attr("fill", (p) => POL_COL[p.policy] || C.berry).attr("fill-opacity", .35).attr("stroke", (p) => POL_COL[p.policy] || C.berry).attr("stroke-width", (p) => (p.non_dominated ? 2.5 : .8))
    .on("mousemove", (e, p) => showTip(e, `${p.policy} ${p.non_dominated ? "(non-dominated)" : "(dominated)"}<br>Expiry ${fmt.aed(p.expiry_aed)}<br>Uncovered DDE ${fmt.n0(p.uncovered_dde)}<br>Avg inventory ${fmt.aed(p.avg_inventory_aed)}`)).on("mouseleave", hideTip);
  svg.selectAll("text.l").data(sel).join("text").attr("x", (p) => x(p.expiry_aed) + r(p.avg_inventory_aed) + 3).attr("y", (p) => y(p.uncovered_dde) + 4).attr("font-size", 12).text((p) => p.policy);
  const p0 = pts.find((p) => p.policy === "P0"); const notes = [];
  if (p0?.non_dominated) notes.push("The competent baseline P0 is itself non-dominated: no policy beats it on all three measures at once.");
  pts.filter((p) => p.policy !== "P0" && !p.non_dominated).forEach((p) => notes.push(`${p.policy} is dominated in this scenario.`));
  $("#frontier-table").innerHTML = `<table><thead><tr><th>Policy</th><th class="num">Expiry (AED)</th><th class="num">Uncovered DDE</th><th class="num">Avg inventory (AED)</th><th>Status</th></tr></thead><tbody>${pts.map((p) => `<tr><td>${p.policy}</td><td class="num">${fmt.n0(p.expiry_aed)}</td><td class="num">${fmt.n0(p.uncovered_dde)}</td><td class="num">${fmt.n0(p.avg_inventory_aed)}</td><td>${p.non_dominated ? "non-dominated" : "dominated"}</td></tr>`).join("")}</tbody></table><p class="note">Points are executed experiment means only; no curve is drawn between them. Bold outline = non-dominated on all three measures (minimised). ${notes.map(esc).join(" ")}</p>`;
}

function paired() {
  const metric = $("#sel-metric").value, rows = (D.paired || []).filter((r) => r.scenario === S.scn && r.metric === metric), el = "#paired";
  if (!rows.length) return empty(el, "No paired comparisons available.");
  const w = width(el), h = 60 + rows.length * 36, m = { l: 60, r: 30, t: 10, b: 30 };
  const lo = d3.min(rows, (r) => r.lo ?? r.mean), hi = d3.max(rows, (r) => r.hi ?? r.mean);
  const x = d3.scaleLinear().domain([Math.min(0, lo), Math.max(0, hi)]).nice().range([m.l, w - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", `Paired difference versus P0 for ${metric}`);
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t).attr("y2", h - m.b).attr("stroke", C.plum);
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.format("~s")));
  rows.forEach((r, i) => { const y = m.t + 20 + i * 36;
    svg.append("text").attr("x", 0).attr("y", y + 4).attr("font-size", 12).text(r.policy);
    if (r.lo !== null) svg.append("line").attr("x1", x(r.lo)).attr("x2", x(r.hi)).attr("y1", y).attr("y2", y).attr("stroke", C.muted).attr("stroke-width", 3);
    svg.append("circle").attr("cx", x(r.mean)).attr("cy", y).attr("r", 5).attr("fill", POL_COL[r.policy] || C.burgundy).on("mousemove", (e) => showTip(e, `${r.policy} − P0: ${d3.format(",.3~f")(r.mean)}<br>95% bootstrap CI ${r.lo === null ? "n/a" : d3.format(",.3~f")(r.lo) + " to " + d3.format(",.3~f")(r.hi)}<br>${r.n} paired replications`)).on("mouseleave", hideTip); });
  svg.append("text").attr("x", w - m.r).attr("y", h - 4).attr("text-anchor", "end").attr("font-size", 12).text("difference vs P0 (policy − P0), same demand and events");
}

function sites() {
  const rows = (D.site_fill || []).filter((r) => r.scenario === S.scn), el = "#sites";
  if (!rows.length) return empty(el, "No site-level results.");
  const pols = [...new Set(rows.map((r) => r.policy))], H = rows[0].site_fill.length;
  const mean = pols.map((p) => ({ p, v: d3.range(H).map((h) => d3.mean(rows.filter((r) => r.policy === p), (r) => r.site_fill[h])) }));
  const w = width(el), h = 260, m = { l: 50, r: 10, t: 10, b: 40 };
  const x0 = d3.scaleBand().domain(d3.range(H)).range([m.l, w - m.r]).padding(.2), x1 = d3.scaleBand().domain(pols).range([0, x0.bandwidth()]).padding(.08);
  const all = mean.flatMap((d) => d.v).filter((v) => v !== undefined);
  const y = d3.scaleLinear().domain([Math.max(0, (d3.min(all) || 0) - .02), 1]).range([h - m.b, m.t]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Fill rate by hospital and policy");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x0).tickFormat((d) => `H${d + 1}`));
  svg.append("g").attr("class", "axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".1%")));
  mean.forEach(({ p, v }) => v.forEach((val, hh) => { if (val === undefined) return; svg.append("rect").attr("x", x0(hh) + x1(p)).attr("width", x1.bandwidth()).attr("y", y(val)).attr("height", y(y.domain()[0]) - y(val)).attr("fill", POL_COL[p] || C.berry).on("mousemove", (e) => showTip(e, `H${hh + 1} ${p}: ${fmt.p2(val)}`)).on("mouseleave", hideTip); }));
  svg.append("text").attr("x", m.l).attr("y", h - 6).attr("font-size", 12).text(`Axis starts at ${fmt.p1(y.domain()[0])} (truncated to show differences). Colours: ${pols.join(", ")}.`);
}

function recovery() {
  const R = D.recovery, el = "#recovery-variants";
  if (!R) return empty(el, "Recovery variants not run in this profile.");
  // Parse "WD1-C0-D1" by part: a substring test for "D1" also matched "WD1", mislabelling WD1-*-D0 rows.
  const lab = (v) => { const [wd, c, d] = String(v).split("-"); return `${wd === "WD1" ? "write-down after 30 d" : "stuck orders kept in IP"} · ${c === "C1" ? "cancel allowed" : "no cancel"} · ${d === "D1" ? "defer allowed" : "no defer"}`; };
  d3.select(el).html(`<table><thead><tr><th>Variant (S6, P0)</th><th class="num">Peak IP/S</th><th class="num">Excess cover (days/SKU)</th><th class="num">Expiry (AED, realised)</th><th class="num">Premium (AED)</th><th class="num">Fees (AED)</th><th class="num">Fill</th><th class="num">Inventory recovered</th></tr></thead><tbody>${R.map((r) => `<tr><td>${esc(lab(r.variant))}</td><td class="num">${safe(fmt.n1, r.peak_ip_over_s)}</td><td class="num">${safe(fmt.n1, r.excess_cover_days)}</td><td class="num">${safe(fmt.n0, r.expiry_aed)}</td><td class="num">${safe(fmt.n0, r.premium_aed)}</td><td class="num">${safe(fmt.n0, r.fees_aed)}</td><td class="num">${safe(fmt.p2, r.fill_rate)}</td><td class="num">${safe(fmt.p1, r.inventory_recovered_share)}</td></tr>`).join("")}</tbody></table><p class="note">Unrecovered runs are kept (share recovered shown), never dropped. Expiry here is realised write-off from the batch ledger.</p>`);
}

function poTimeline() {
  const snap = snapshot(), el = "#po-timeline";
  if (!snap || !snap.pos.length) return empty(el, "No purchase orders around this day.");
  const pos = snap.pos.slice(-18), w = width(el), h = 40 + pos.length * 22, m = { l: 120, r: 20 };
  const x = d3.scaleLinear().domain([d3.min(pos, (p) => p.placed) - 5, Math.max(snap.t + 10, d3.max(pos, (p) => d3.max(p.history, (q) => q[0])))]).range([m.l, w - m.r]);
  const col = { open: C.plum, past_due: C.warn, written_down: C.muted, cancelled: "#999", shipped_complete: C.ok, partially_shipped: C.berry, deferred: C.berry };
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Purchase order status timeline");
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - 22})`).call(d3.axisBottom(x).ticks(6));
  svg.append("line").attr("x1", x(snap.t)).attr("x2", x(snap.t)).attr("y1", 0).attr("y2", h - 22).attr("stroke", C.plum).attr("stroke-dasharray", "2 2");
  pos.forEach((p, i) => { const y = 14 + i * 22;
    svg.append("text").attr("x", 0).attr("y", y + 4).attr("font-size", 12).text(`PO${p.po} ${p.kind} ${p.qty}`);
    const hs = p.history.concat([[Math.max(snap.t, p.history[p.history.length - 1][0]), null]]);
    for (let j = 0; j < hs.length - 1; j++) { const st = hs[j][1];
      svg.append("line").attr("x1", x(hs[j][0])).attr("x2", Math.max(x(hs[j][0]) + 2, x(hs[j + 1][0]))).attr("y1", y).attr("y2", y).attr("stroke", col[st] || C.plum).attr("stroke-width", 6).attr("stroke-dasharray", st === "written_down" ? "4 2" : null)
        .on("mousemove", (e) => showTip(e, `PO${p.po}: ${st} from day ${hs[j][0]}${st === "written_down" ? "<br>Removed from inventory position — NOT cancelled; the agent can still ship it." : ""}${st === "cancelled" ? "<br>Cancelled: will not ship (fee charged)." : ""}`)).on("mouseleave", hideTip); }
    svg.append("circle").attr("cx", x(p.promised)).attr("cy", y).attr("r", 3).attr("fill", "#fff").attr("stroke", C.plum); });
  d3.select(el).append("div").attr("class", "legend").html(Object.entries(col).map(([k, c]) => `<span><i style="background:${c}"></i>${k.replace("_", " ")}</span>`).join("") + `<span>○ promised date</span><span>dashed = written down (still open, not cancelled)</span>`);
}

function sensitivity() {
  const Sx = D.sensitivity, el = "#sensitivity";
  if (!Sx) return empty(el, "Sensitivity analysis not run in this profile (portfolio/research profiles only).");
  const params = [...new Set(Sx.oat.map((r) => r.param))];
  const rows = params.map((p) => { const lo = Sx.oat.find((r) => r.param === p && r.level === "low"), hi = Sx.oat.find((r) => r.param === p && r.level === "high"); return { p, lo: lo?.p2_minus_p0_dde, hi: hi?.p2_minus_p0_dde }; });
  // Baseline = the most frequent value (several settings leave the run unchanged). Rows that equal it are explained, not drawn as if they were findings.
  const counts = d3.rollup(Sx.oat, (v) => v.length, (r) => r.p2_minus_p0_dde.toFixed(6));
  const base = +[...counts].sort((a, b) => b[1] - a[1])[0][0];
  const same = (v) => v === undefined || Math.abs(v - base) < 1e-6;
  const WHY = { "network.share_of_abu_dhabi_market": "inactive in the original run; see corrected rerun below", "transfers.fixed_cost_aed": "cost-only, cannot change shortages", "finance.spot_premium": "cost-only, cannot change shortages", "transfers.margin_days": "expiry transfers almost never triggered" };
  rows.forEach((r) => { if (same(r.lo) && same(r.hi)) r.note = "no change: " + (WHY[r.p] || "equals baseline"); });
  const w = width(el), h = 40 + rows.length * 28, m = { l: 230, r: 20 };
  const ext = d3.extent(rows.flatMap((r) => [r.lo, r.hi]).filter((v) => v !== undefined).concat([0]));
  const x = d3.scaleLinear().domain(ext).nice().range([m.l, w - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Sensitivity of the P2 minus P0 effect");
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", 0).attr("y2", h - 20).attr("stroke", C.plum);
  svg.append("line").attr("x1", x(base)).attr("x2", x(base)).attr("y1", 0).attr("y2", h - 20).attr("stroke", C.plum).attr("stroke-dasharray", "3 3");
  rows.forEach((r, i) => { const y = 10 + i * 28; svg.append("text").attr("x", 0).attr("y", y + 12).attr("font-size", 12).text(r.p);
    if (r.note) { svg.append("text").attr("x", m.l).attr("y", y + 12).attr("font-size", 12).attr("fill", C.muted).text(r.note); return; }
    [["lo", C.muted], ["hi", C.burgundy]].forEach(([k, c]) => { if (r[k] === undefined) return; svg.append("rect").attr("x", Math.min(x(0), x(r[k]))).attr("y", y + (k === "lo" ? 0 : 9)).attr("width", Math.abs(x(r[k]) - x(0))).attr("height", 8).attr("fill", c); }); });
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - 20})`).call(d3.axisBottom(x).ticks(5));
  const ms = D.diagnostics?.marketshare;
  if (ms) d3.select(el).append("p").attr("class", "note").html(`<b>Corrected rerun (v1.0.2), market share:</b> ${ms.rows.map((r) => `${Math.round(r.value * 100)}% share: ${fmt.n0(r.p2_minus_p0_dde)}`).join("; ")}; default ${Math.round(ms.baseline_share * 100)}%: ${fmt.n0(ms.baseline_p2_minus_p0_dde)}. ${ms.reps} runs, ${ms.n_skus} medicines, catalogue rebuilt at each level.`);
  d3.select(el).append("p").attr("class", "note").text(`Effect of P2 vs P0 on uncovered demand-day equivalents in S1 (subset of presentations). Light = low setting, dark = high setting. One-at-a-time, 30 presentations, 3 replications. Dashed line = baseline run. Rows marked "no change" did not move the result and are labelled with the reason. ${Sx.lhs?.length ? "" : "The Latin-hypercube ranking was not run in this profile."}`);
}

function negatives() {
  const el = "#negative", P = (D.paired || []).filter((r) => r.n > 1);
  if (!P.length) return empty(el, "Not enough replications to classify findings.");
  const out = [];
  P.filter((r) => r.metric === "uncovered_dde" && r.lo !== null && r.lo <= 0 && r.hi >= 0).forEach((r) => out.push(`${r.scenario}: ${r.policy} did not reduce uncovered demand versus P0 beyond noise (95% CI ${fmt.n0(r.lo)} to ${fmt.n0(r.hi)}).`));
  P.filter((r) => r.metric === "expiry_aed" && r.lo !== null && r.lo > 0).forEach((r) => out.push(`${r.scenario}: ${r.policy} increased network expiry write-off versus P0 (mean +${fmt.aed(r.mean)}).`));
  P.filter((r) => r.metric === "avg_inventory_aed" && r.lo !== null && r.lo > 0).slice(0, 6).forEach((r) => out.push(`${r.scenario}: ${r.policy} tied up more working capital than P0 (mean +${fmt.aed(r.mean)}).`));
  d3.select(el).html(out.length ? `<ul>${out.slice(0, 18).map((t) => `<li>${esc(t)}</li>`).join("")}</ul><p class="note">Generated from executed paired replications; reported as found.</p>` : `<p class="empty">No negative findings met the classification rules in this run.</p>`);
}

// ---------------------------------------------------------------- Chapter IV
function desk() {
  const snap = snapshot(), tr = S.trace, el = "#exceptions";
  if (!snap) { empty(el, "No snapshot for this day."); empty("#window", "—"); return; }
  const k = nearestKey(tr.forecasts, S.day), fc = k === null ? null : tr.forecasts[k];
  const sku = D.catalog.skus.find((s) => s.sku === D.meta.trace_sku), cfg = D.config.assumptions;
  const trig = cfg.policy.esn_trigger_days[String(sku.planning_priority)] ?? 14;
  const ex = [];
  snap.locations.filter((L) => L.site > 0 && L.mu > 0).forEach((L) => { const avail = L.batches.filter((b) => b.hold === "released").reduce((a, b) => a + b.qty, 0); const cover = avail / L.mu;
    if (cover < trig) ex.push({ sev: cover < 3 ? "high" : "", k: "Early shortage notification", t: `${D.catalog.sites[L.site].name}: ${fmt.n1(cover)} days of cover (trigger ${trig} d, PP-${sku.planning_priority}).` }); });
  snap.locations.forEach((L) => L.batches.filter((b) => b.hard_exposure > 0).forEach((b) => ex.push({ sev: b.remaining < 60 ? "high" : "", k: "Expiry exposure", t: `${D.catalog.sites[L.site].name}: batch ${b.bid} — ${fmt.n0(b.hard_exposure)} units projected to expire (${fmt.aed(b.write_off_aed)}).` })));
  const dep = D.dependency.skus[sku.sku][S.pol === "P3" ? "dual_agent" : S.pol === "P4" ? "independent" : "single"].concentration;
  if (dep.independence_score < 1.5) ex.push({ sev: fc?.planner_knows_disruption ? "high" : "", k: "Supplier dependency", t: `Independence score ${dep.independence_score.toFixed(2)} (limited at ${dep.limiting_level}).${fc?.planner_knows_disruption ? " A disruption affecting this presentation is known." : ""}` });
  snap.pos.filter((p) => ["past_due", "written_down", "deferred"].includes(p.status)).forEach((p) => ex.push({ sev: "", k: "Pending purchase order", t: `PO${p.po} (${p.kind}) ${p.status.replace("_", " ")} — ${fmt.n0(p.outstanding)} units outstanding${p.status === "written_down" ? "; removed from inventory position but still open" : ""}.` }));
  if (snap.s > 0 && snap.ip / snap.s > 1.1) ex.push({ sev: snap.ip / snap.s > 1.5 ? "high" : "", k: "Recovery oversupply", t: `Inventory position ${fmt.n0(snap.ip)} is ${fmt.n1(snap.ip / snap.s)}× target ${fmt.n0(snap.s)}.` });
  ex.sort((a, b) => (b.sev === "high") - (a.sev === "high"));
  d3.select(el).html(ex.length ? ex.slice(0, 14).map((e) => `<div class="exc ${e.sev}"><span class="k">${esc(e.k)}</span><br>${esc(e.t)}</div>`).join("") : `<p class="empty">No exceptions on day ${snap.t}.</p>`);
  decisionWindow(snap, fc, sku, cfg, dep);
  const hist = (tr.decisions || []).filter((d) => d.t - D.meta.warmup_days <= S.day).slice(-25).reverse();
  $("#history").innerHTML = hist.length ? `<table><thead><tr><th>Day</th><th>Decision</th><th>Detail</th><th>Actor</th></tr></thead><tbody>${hist.map((d) => `<tr><td class="num">${d.t - D.meta.warmup_days}</td><td>${esc(d.type)}${d.purpose ? " · " + esc(d.purpose) : ""}</td><td>${d.units ? fmt.n0(d.units) + " units" : ""}${d.from ? ` H${d.from}→H${d.to}` : ""} ${esc(d.note || "")}</td><td>${esc(d.approval || d.actor)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">No simulated decisions recorded up to this day.</p>`;
}

function decisionWindow(snap, fc, sku, cfg, dep) {
  const el = "#window";
  if (!fc || !fc.available) return empty(el, "No depletion forecast available on this day, so intervention timing cannot be assessed.");
  const q = fc.depletion_day_quantiles, p10 = q.p10, p50 = q.p50;
  const qmean = (cfg.quarantine.receipt_days_range[0] + cfg.quarantine.receipt_days_range[1]) / 2;
  const disrupted = fc.planner_knows_disruption, over = snap.s > 0 && snap.ip / snap.s > 1.1;
  const donors = snap.locations.filter((L) => L.site > 0 && L.mu > 0).some((L) => L.batches.filter((b) => b.hold === "released").reduce((a, b) => a + b.qty, 0) / L.mu > (cfg.network.hospital_review_days + 1) * 1.5);
  const opts = [
    { o: "Routine replenishment", lead: cfg.lead_time.agent_to_w_median_days + qmean, cond: disrupted ? "Primary supplier disrupted: routine supply delayed to estimated recovery." : null, un: false },
    { o: "Expedited / spot procurement", lead: cfg.lead_time.expedite_days + qmean, cond: "Draws on the agent's wider stock at a premium; limited when the agent is short.", un: false },
    { o: "Internal stock transfer", lead: 1 + cfg.transfers.approval_delay_days, cond: sku.controlled ? null : donors ? "Requires donor stock above its reserve and simulated approval if near-expiry or high value." : null, un: sku.controlled || !donors, unReason: sku.controlled ? "Controlled medicine — transfers excluded." : "No hospital holds stock above its protected reserve.", approval: true },
    { o: "Qualify an independent source", lead: cfg.policy.qualification_days, cond: null, un: !(D.catalog.skus.find((s) => s.sku === sku.sku).independent_available), unReason: "No qualifiable independent source assumed for this presentation." },
    { o: "Simulated governance approval", lead: cfg.transfers.approval_delay_days, cond: "Needed for exceptional allocation or near-expiry transfers.", un: false, approval: true },
    { o: "Cancel or defer open orders", lead: 0, cond: over ? "Inventory position above target: cancellation fee or deferral fee applies." : null, un: !over, unReason: "Only relevant when oversupplied." },
  ];
  const status = (x) => { if (x.un) return ["unavailable", "st-unavailable"]; if (x.approval && x.o.startsWith("Simulated")) return ["requires simulated approval", "st-approval"];
    if (p10 === null) return [x.cond ? "conditional" : "feasible", x.cond ? "st-conditional" : "st-feasible"];
    if (x.lead > p50) return ["too late", "st-too-late"]; if (x.lead > p10 || x.cond) return ["conditional", "st-conditional"]; return ["feasible", "st-feasible"]; };
  const w = width(el), h = 40 + opts.length * 34, m = { l: 210, r: 30 };
  const maxd = Math.max(60, (q.p90 ?? 60) + 10, ...opts.filter((o) => o.lead < 200).map((o) => o.lead + 5));
  const x = d3.scaleLinear().domain([0, maxd]).range([m.l, w - m.r]);
  const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img").attr("aria-label", "Decision window: lead times versus projected depletion");
  if (p10 !== null) { svg.append("rect").attr("x", x(p10)).attr("width", x(q.p90) - x(p10)).attr("y", 0).attr("height", h - 24).attr("fill", C.rose); svg.append("line").attr("x1", x(p50)).attr("x2", x(p50)).attr("y1", 0).attr("y2", h - 24).attr("stroke", C.burgundy); svg.append("text").attr("x", x(p50) + 3).attr("y", 10).attr("font-size", 12).attr("fill", C.berry).text("median projected depletion"); }
  svg.append("g").attr("class", "axis").attr("transform", `translate(0,${h - 24})`).call(d3.axisBottom(x).ticks(6).tickFormat((d) => `+${d} d`));
  opts.forEach((o, i) => { const y = 22 + i * 34, [st, cls] = status(o);
    svg.append("text").attr("x", 0).attr("y", y + 4).attr("font-size", 12).text(o.o);
    svg.append("line").attr("x1", x(0)).attr("x2", x(Math.min(o.lead, maxd))).attr("y1", y).attr("y2", y).attr("stroke", C.plum).attr("stroke-width", 4).attr("opacity", o.un ? .25 : 1)
      .on("mousemove", (e) => showTip(e, `${o.o}: ~${fmt.n0(o.lead)} days<br>Status: ${st}${o.un ? "<br>" + o.unReason : o.cond ? "<br>" + o.cond : ""}`)).on("mouseleave", hideTip);
    svg.append("text").attr("x", x(Math.min(o.lead, maxd)) + 6).attr("y", y + 4).attr("font-size", 12).attr("class", cls).attr("fill", "currentColor").text(st); });
  d3.select(el).append("p").attr("class", "note").text(p10 === null ? `Depletion unlikely within the forecast horizon (P(30 d) = ${fmt.p1(fc.p_deplete["30"])}); options shown without timing pressure.` : `Shaded band = 10–90% range of projected depletion (if it occurs), from the forecast made on day ${snap.t}. Hover a bar for the reason.`);
}

// ---------------------------------------------------------------- Methodology
function method() {
  const el = $("#method-body"); if (el.dataset.ready) return; el.dataset.ready = 1;
  const a = D.config.assumptions, v = D.validation;
  const flat = []; Object.entries(a).forEach(([g, o]) => Object.entries(o).forEach(([k, val]) => flat.push([g, k, JSON.stringify(val)])));
  el.innerHTML = `<div class="mgrid"><div class="panel"><h3>What is real and what is simulated</h3>
    <p>Chapter I shows published evidence and regulations <span class="tag real">REAL</span>. The hospital network, its medicines, suppliers, demand, batches and orders are fictional <span class="tag sim">SIMULATED</span>, driven by declared parameters <span class="tag assumed">ASSUMED</span>. No international shortage data was used to calibrate frequencies or durations: openFDA is a current-status snapshot; Canada's current API schema and licence are unresolved; TGA reproduction is restricted. Disruptions are evidence-anchored stress scenarios.</p>
    <p><b>Profile:</b> ${esc(D.meta.profile_label)}. ${D.meta.replications ?? "?"} replications per scenario × policy.</p>
    <p><b>Professional validation:</b> ${esc(D.meta.professional_validation)}</p></div>
    <div class="panel"><h3>Core formulas</h3><div class="formula">σ(L+R) = √((L̄+R)·σD² + μD²·σL²)
S = max(0, min(μD(L̄+R) + z·σ(L+R) + E·μD, μD·U))
U = remaining life at receipt − quarantine − downstream margin   (hard expiry; ED-04)
IP = available + Σ expected quarantine release + in-transit + open orders counted in IP
Exposure_b = max(0, q_b − max(0, μ(e_b − t) − Σ earlier q))
Water-filling: Σ min(r_h, max(0, c*μ_h − I_h)) = A
HHI_level = Σ s_j² ;  N_eff = 1/HHI ;  independence = min over levels
M = ⌊f·SL⌋ − τ_in − (C_E0 + C_E1 + C_E2)/d − 90   (screening only)</div>
    <p class="note">z = 1.881 sets a 97% cycle-service target; it does not guarantee a realised fill rate.</p></div></div>
    <div class="panel"><h3>Scenarios and policies</h3><div class="tablewrap"><table><thead><tr><th>ID</th><th>Scenario</th><th>Evidence anchor</th><th>Limitations</th></tr></thead><tbody>${Object.entries(D.config.scenarios).map(([k, s]) => `<tr><td>${k}</td><td>${esc(s.name)}</td><td>${esc(s.anchor)}</td><td>${esc(s.limitations)}</td></tr>`).join("")}</tbody></table>
    <table><thead><tr><th>Policy</th><th>Buffer</th><th>Redistribution</th><th>Sourcing</th><th>Allocation</th></tr></thead><tbody>${Object.entries(D.config.policies).map(([k, p]) => `<tr><td>${k} · ${esc(p.name)}</td><td>${p.buffer}</td><td>${p.redistribution}</td><td>${esc(p.sourcing)}</td><td>${esc(p.allocation)}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">All policies share FEFO, expiry rejection, the import rule, receipt quarantine, shelf-life caps, MOQ/pack rules, the same forecast, the same notice timing and the same demand and disruption realisations.</p></div>
    <div class="panel"><h3>Validation</h3><p>${v ? `Automated tests: <b>${v.passed}</b> passed, ${v.failures} failed, ${v.errors} errors, ${v.skipped} skipped of ${v.tests} collected (command: <code>${esc(v.command)}</code>, ${v.seconds}s).` : "Test results not exported in this run."} Prototype gate: ${esc(Object.entries(D.meta.run_info?.prototype || {}).map(([k, v]) => `${k.replace(/_/g, " ")} ${typeof v === "object" ? JSON.stringify(v) : v}`).join(", "))}.</p></div>
    <div class="panel"><h3>Assumptions (inspectable)</h3><div class="tablewrap"><table><thead><tr><th>Group</th><th>Parameter</th><th>Value</th></tr></thead><tbody>${flat.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td class="num">${esc(r[2])}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="panel"><h3>Known limitations</h3><ul><li>All operational data are simulated; no claim about real UAE performance or about any real organisation.</li><li>Replay traces cover one representative presentation; aggregate results cover the whole catalogue.</li><li>Quality holds do not catch batches already in transit.</li><li>Shortage frequencies are not estimated; each run contains one scenario event plus background agent outages.</li><li>Regulatory interpretations marked unresolved (warehouse floor, hospital floor, near-expiry transfers) are scenario switches, not legal conclusions.</li></ul></div>
    <div class="panel"><h3>Reproduce</h3><div class="formula">bash setup_and_run.sh            # quick profile
python run_project.py --profile portfolio
python run_project.py --serve</div></div>
    <div class="panel"><h3>Sources</h3><ul>${D.evidence.sources.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ul></div>`;
}

function exportCsv() {
  const rows = D.main || []; if (!rows.length) return;
  const keys = ["scenario", "policy", "n_reps", "fill_rate", "worst_site_fill", "worst_site_pp1_fill", "uncovered_dde", "expiry_aed", "e0_expiry_aed", "avg_inventory_aed", "premium_aed", "transfer_aed", "fees_aed", "operating_cost_aed"];
  const csv = [keys.join(",")].concat(rows.map((r) => keys.map((k) => r[k] ?? "").join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`# ${D.meta.disclosure}\n# Simulated results, profile ${D.meta.profile}, CC BY 4.0\n` + csv], { type: "text/csv" })); a.download = "the-last-dose-policy-summary.csv"; a.click();
}

init();
