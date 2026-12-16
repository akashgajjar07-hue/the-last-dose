# Asset manifest for ATLAS, v1.0.2

Photo and image-generation services are blocked in the environment that built this version, so the site uses 17 code-rendered images (three.js renders of fictional products with "LD-" codes and "Educational simulation, not a real product" labels). This manifest describes what a sourced or generated replacement should be. Every replacement must keep the fictional framing: **no real brand, real product name, real hospital, real patient or readable real label.**

General rules for all assets
- Palette: porcelain #F5F7F8, white, graphite #24333B, teal #167D83, burgundy #7A2546. Soft daylight, clinical but warm, no dramatic shadows.
- No people's faces; hands in gloves are fine. No logos, no text other than fictional LD codes.
- Deliver WebP at 1x and 2x (sizes below are 1x), plus the source file. sRGB. Keep each WebP under 250 KB.
- Licence must allow portfolio and public web use; record source and licence in `DATA_LICENSES.md`.

## Current inventory (code-rendered, in `frontend/public/img/`)

| File | Use |
|---|---|
| hero-1000/1600/2560.webp, hero-m-800/1200.webp | Hero, desktop and mobile |
| form-{ampoule,bag,capsule,oral,tablet,vial}-480/960.webp | Medicine-form cards in the journey and inspector |

## Requested assets

| # | Name | Purpose | Scene | Composition | Dimensions (1x) | Aspect | Format | Placement | Alt text | Transparency |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | hero-desk | Opening image, sets the subject | Hospital pharmacy bench with vials, an infusion bag, blister packs and a bottle with fictional LD labels | Products in right 55%, calm empty space on left for headline | 1600 × 1000 | 16:10 | WebP | Hero background, desktop | "Fictional medicine vials, an infusion bag and blister packs on a pharmacy bench" | No |
| 2 | hero-mobile | Same, portrait crop | As 1 | Products in lower half, upper half clear | 800 × 1100 | 8:11 | WebP | Hero, under 700 px | As 1 | No |
| 3 | factory | Journey stage 1 | Clean pharmaceutical filling line, no branding | Machine left to right, depth of field | 1200 × 800 | 3:2 | WebP | Journey "Factory" stage | "A sterile filling line at a medicine factory" | No |
| 4 | distributor | Journey stage 2 | Temperature-controlled warehouse aisle with racked cartons | Central aisle vanishing point | 1200 × 800 | 3:2 | WebP | Journey "Distributor" stage | "A temperature-controlled distribution warehouse" | No |
| 5 | central-warehouse | Journey stage 3 | Hospital central store with labelled bins (fictional codes) | Shelving with picking cart | 1200 × 800 | 3:2 | WebP | Journey "Warehouse" stage | "Shelves of medicine bins at a hospital central store" | No |
| 6 | ward-cabinet | Journey stage 4 | Automated dispensing cabinet or ward medicine trolley, gloved hand | Cabinet three-quarter view | 1200 × 800 | 3:2 | WebP | Journey "Hospital" stage | "A gloved hand taking a vial from a ward medicine cabinet" | No |
| 7 | quarantine | Batch inspector "On hold" state | Tray of vials behind a hold label (fictional) | Close-up, tray centred | 960 × 960 | 1:1 | WebP | Inspector detail | "Vials set aside in quarantine, waiting for release" | No |
| 8 | near-expiry | Ageing-stock experience | Two identical cartons, one with near expiry date (fictional) | Side by side, dates legible but fictional | 960 × 640 | 3:2 | WebP | Ageing stock section | "Two cartons of the same medicine with different expiry dates" | No |
| 9 | form cutouts ×6 | Medicine-form cards | Ampoule, infusion bag, capsule, oral bottle, tablet blister, vial, each alone | Centred object, even light | 960 × 960 | 1:1 | WebP with alpha | Journey and inspector cards | "[Form] (fictional product)" | Yes |
| 10 | og-card | Social preview | Hero products with title space | Products right, title left | 1200 × 630 | 1.91:1 | PNG or JPEG | `<meta property="og:image">` | "The Last Dose: a supply chain simulation" | No |

Replacement steps: put files in `frontend/public/img/` with the same names as the current ones (or update `<picture>` sources in `index.html` and the card list in `story.js`), keep `width`/`height` attributes, run `npm run build && npm test`, and re-run the browser checks.
