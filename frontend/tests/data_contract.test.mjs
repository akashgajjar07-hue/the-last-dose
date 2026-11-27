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
console.log(fail ? `FAILED (${fail})` : "data contract OK");
process.exit(fail ? 1 : 0);
