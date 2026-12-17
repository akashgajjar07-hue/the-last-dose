// Data-contract test: the frontend's required JSON assets exist and have the expected shape.
import { readFileSync, existsSync } from "node:fs";
const dir = new URL("../public/data/", import.meta.url);
const need = ["meta.json", "catalog.json", "dependency.json", "evidence.json", "config.json", "traces_index.json"];
let fail = 0;
for (const f of need) { if (!existsSync(new URL(f, dir))) { console.error("missing", f); fail++; } }
if (!fail) {
  const meta = JSON.parse(readFileSync(new URL("meta.json", dir)));
  if (!meta.disclosure?.includes("Not professionally validated")) { console.error("disclosure missing"); fail++; }
  const idx = JSON.parse(readFileSync(new URL("traces_index.json", dir)));
  for (const t of idx) if (!existsSync(new URL(t.file, dir))) { console.error("missing trace", t.file); fail++; }
}
// v1.0.2: diagnostics, story and factorial contracts
const req = (c, msg) => { if (!c) { console.error(msg); fail++; } };
const J = (f) => JSON.parse(readFileSync(new URL(f, dir)));
if (!fail) {
  for (const f of ["diagnostics.json", "story.json", "factorial.json", "main.json", "validation.json"]) req(existsSync(new URL(f, dir)), `missing ${f}`);
}
if (!fail) {
  const dg = J("diagnostics.json"), st = J("story.json"), fx = J("factorial.json");
  req(dg.version === "1.0.3", "diagnostics version is not 1.0.3");
  for (const k of ["repro", "outages", "paradox", "marketshare", "claims", "recovery_null", "checks"]) req(dg[k], `diagnostics.${k} missing`);
  req(Array.isArray(dg.claims) && dg.claims.length >= 24 && dg.claims.every((c) => c.ok), "a published claim does not match its source");
  const w = dg.outages?.results?.with_outages?.P3_minus_P1, o = dg.outages?.results?.outages_off?.P3_minus_P1;
  req(w && o && w.lo <= w.mean && w.mean <= w.hi && o.lo <= o.mean && o.mean <= o.hi, "outage intervals malformed");
  req(dg.issue_shelf_hist?.bin_days === 90, "shelf-life histogram missing");
  for (const s of ["S1", "S2", "S3", "S4", "S5", "S6", "S7"]) { const v = st.vs_normal?.P0?.[s]; req(v && typeof v.clear === "boolean" && v.lo <= v.hi, `vs_normal ${s} missing`); }
  // every main-experiment plan has its exploratory twin, and exploratory cells keep their own scope
  const keys = new Set(fx.cells.map((c) => `${c.scenario}|${c.policy}`));
  for (const s of ["S0", "S1", "S2", "S3", "S4", "S5", "S6", "S7"]) for (const k of ["F-B0-R0-single", "F-B1-R0-single", "F-B1-R1-single", "F-B1-R1-dual_agent", "F-B1-R1-independent"]) req(keys.has(`${s}|${k}`), `factorial ${s} ${k} missing`);
  req(fx.cells.every((c) => c.n_reps === 3), "factorial replications changed");
  req(fx.cells.every((c) => Number.isFinite(c.uncovered_dde)), "factorial cell without a value: untested combinations must be absent, not zero");
}
console.log(fail ? `FAILED (${fail})` : "data contract OK");
process.exit(fail ? 1 : 0);
