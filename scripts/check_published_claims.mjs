// Checks that every claim's published text (results/diagnostics/claims.json) appears
// on the rendered site. Usage: node scripts/check_published_claims.mjs <page-text.txt>
// The page text is the site's innerText with every <details> opened, captured by a
// headless browser (see docs/claim_registry_v1.0.3.md). No dependencies.
import fs from "fs";
const root = new URL("..", import.meta.url).pathname;
const claims = JSON.parse(fs.readFileSync(root + "results/diagnostics/claims.json", "utf8"));
const page = fs.readFileSync(process.argv[2], "utf8").replace(/\s+/g, " ");
let bad = 0, n = 0;
for (const c of claims) {
  if (!c.published) { console.log(`SKIP ${c.id} (not shown as running text)`); continue; }
  n++;
  const ok = page.includes(c.published.replace(/\s+/g, " "));
  if (!ok) bad++;
  console.log(`${ok ? "OK  " : "MISSING"} ${c.id} "${c.published}"`);
}
console.log(`${n - bad}/${n} published claim strings found on the page`);
process.exit(bad ? 1 : 0);
