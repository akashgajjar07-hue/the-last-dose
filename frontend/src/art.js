// Original vector illustrations of the six medicine forms in the simulated catalogue
// (injection vial, ampoule, tablet, capsule, oral solution, infusion bag).
// Drawn in code so the site carries no external image dependencies.
// Each function returns an SVG fragment in a local coordinate system; ids are prefixed to stay unique.

let uid = 0;
const nid = (p) => `${p}${++uid}`;

export function defs() {
  return `
  <linearGradient id="glass" x1="0" x2="1">
    <stop offset="0" stop-color="#cfdde1" stop-opacity=".95"/><stop offset=".18" stop-color="#ffffff" stop-opacity=".95"/>
    <stop offset=".34" stop-color="#e6eff1" stop-opacity=".55"/><stop offset=".78" stop-color="#d7e4e7" stop-opacity=".6"/>
    <stop offset=".92" stop-color="#ffffff" stop-opacity=".9"/><stop offset="1" stop-color="#b9ccd1" stop-opacity=".95"/></linearGradient>
  <linearGradient id="liquidClear" x1="0" x2="1">
    <stop offset="0" stop-color="#bfe0e2"/><stop offset=".3" stop-color="#eaf6f6"/><stop offset=".85" stop-color="#cfe8e9"/><stop offset="1" stop-color="#a9d2d4"/></linearGradient>
  <linearGradient id="liquidAmber" x1="0" x2="1">
    <stop offset="0" stop-color="#5a2a12"/><stop offset=".25" stop-color="#8a4a22"/><stop offset=".6" stop-color="#6d3517"/><stop offset="1" stop-color="#3e1c0b"/></linearGradient>
  <linearGradient id="capTeal" x1="0" x2="1">
    <stop offset="0" stop-color="#0d5b60"/><stop offset=".35" stop-color="#2a9aa0"/><stop offset=".6" stop-color="#167D83"/><stop offset="1" stop-color="#0b4d51"/></linearGradient>
  <linearGradient id="capWine" x1="0" x2="1">
    <stop offset="0" stop-color="#561730"/><stop offset=".35" stop-color="#9a3a60"/><stop offset=".6" stop-color="#7A2546"/><stop offset="1" stop-color="#46101f"/></linearGradient>
  <linearGradient id="alu" x1="0" x2="1" y1="0" y2="1">
    <stop offset="0" stop-color="#f2f5f6"/><stop offset=".45" stop-color="#d4dcdf"/><stop offset=".55" stop-color="#eef2f3"/><stop offset="1" stop-color="#bcc8cc"/></linearGradient>
  <radialGradient id="tab" cx=".38" cy=".35" r=".75">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#eef2f3"/><stop offset="1" stop-color="#c9d3d6"/></radialGradient>
  <linearGradient id="bagFilm" x1="0" x2="1">
    <stop offset="0" stop-color="#dfeaec" stop-opacity=".9"/><stop offset=".2" stop-color="#ffffff" stop-opacity=".85"/>
    <stop offset=".75" stop-color="#e9f1f2" stop-opacity=".7"/><stop offset="1" stop-color="#c8d8db" stop-opacity=".9"/></linearGradient>
  <radialGradient id="shadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#24333B" stop-opacity=".22"/><stop offset="1" stop-color="#24333B" stop-opacity="0"/></radialGradient>`;
}

const shadow = (cx, cy, rx, ry = rx * 0.18) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#shadow)"/>`;

export function vial(x, y, s = 1, { cap = "capTeal", label = "LD-003", lot = "B-0833", cold = false } = {}) {
  return `<g transform="translate(${x},${y}) scale(${s})">${shadow(40, 168, 46)}
    <path d="M10 58 Q10 46 22 44 L22 34 L58 34 L58 44 Q70 46 70 58 L70 158 Q70 168 60 168 L20 168 Q10 168 10 158 Z" fill="url(#glass)" stroke="#9fb4ba" stroke-width=".8"/>
    <path d="M13 96 L67 96 L67 158 Q67 165 59 165 L21 165 Q13 165 13 158 Z" fill="url(#liquidClear)" opacity=".85"/>
    <ellipse cx="40" cy="96" rx="27" ry="3" fill="#ffffff" opacity=".7"/>
    <rect x="18" y="18" width="44" height="20" rx="3" fill="url(#${cap})"/>
    <rect x="18" y="30" width="44" height="8" fill="url(#alu)" opacity=".95"/>
    <path d="M64 52 L64 158" stroke="#fff" stroke-width="2.4" opacity=".8" stroke-linecap="round"/>
    <rect x="12" y="104" width="56" height="44" fill="#fff" opacity=".96"/>
    <rect x="12" y="104" width="56" height="7" fill="#167D83" opacity=".9"/>
    <text x="17" y="124" font-family="Inter, sans-serif" font-size="7.5" fill="#24333B">${label}</text>
    <text x="16" y="134" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">LOT ${lot}</text>
    <text x="16" y="143" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">${cold ? "2–8 °C · EXP 2027-09" : "EXP 2028-03"}</text>
    ${cold ? `<g transform="translate(60,128)" stroke="#167D83" stroke-width="1" stroke-linecap="round">${[0, 60, 120].map((a) => `<path d="M-4 0 L4 0" transform="rotate(${a})"/>`).join("")}</g>` : ""}</g>`;
}

export function ampoule(x, y, s = 1, { tint = "url(#liquidClear)" } = {}) {
  return `<g transform="translate(${x},${y}) scale(${s})">${shadow(20, 150, 24)}
    <path d="M8 150 L8 70 Q8 60 14 56 Q17 52 17 44 Q17 38 14 33 Q11 26 14 18 Q17 8 20 4 Q23 8 26 18 Q29 26 26 33 Q23 38 23 44 Q23 52 26 56 Q32 60 32 70 L32 150 Q32 156 26 156 L14 156 Q8 156 8 150 Z" fill="url(#glass)" stroke="#9fb4ba" stroke-width=".7"/>
    <path d="M10 92 L30 92 L30 150 Q30 154 25 154 L15 154 Q10 154 10 150 Z" fill="${tint}" opacity=".85"/>
    <circle cx="20" cy="40" r="2.6" fill="#7A2546"/>
    <path d="M12 72 L12 146" stroke="#fff" stroke-width="2.2" opacity=".8" stroke-linecap="round"/></g>`;
}

export function blister(x, y, s = 1, { kind = "tablet", rows = 2, cols = 5, missing = [] } = {}) {
  const w = cols * 26 + 14, h = rows * 34 + 14, id = nid("bl");
  let cells = "";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = 14 + c * 26, cy = 17 + r * 34, gone = missing.includes(r * cols + c);
    if (kind === "tablet") {
      cells += `<ellipse cx="${cx}" cy="${cy}" rx="10.5" ry="10.5" fill="#dfe7ea" stroke="#b9c6ca" stroke-width=".6"/>`;
      if (!gone) cells += `<circle cx="${cx}" cy="${cy}" r="8.2" fill="url(#tab)" stroke="#c4cfd2" stroke-width=".5"/><path d="M${cx - 5} ${cy} L${cx + 5} ${cy}" stroke="#c4cfd2" stroke-width=".8"/>`;
      else cells += `<path d="M${cx - 7} ${cy - 5} L${cx + 6} ${cy + 6} M${cx + 5} ${cy - 6} L${cx - 4} ${cy + 3}" stroke="#9aa9ae" stroke-width=".7"/>`;
    } else {
      cells += `<rect x="${cx - 8}" y="${cy - 14}" width="16" height="28" rx="8" fill="#dfe7ea" stroke="#b9c6ca" stroke-width=".6"/>`;
      if (!gone) cells += `<rect x="${cx - 6}" y="${cy - 12}" width="12" height="24" rx="6" fill="url(#capWine)"/><rect x="${cx - 6}" y="${cy}" width="12" height="12" rx="6" fill="#f3f6f7"/><rect x="${cx - 6}" y="${cy - 2}" width="12" height="4" fill="#f3f6f7"/><path d="M${cx - 3} ${cy - 9} L${cx - 3} ${cy + 8}" stroke="#fff" stroke-width="1.3" opacity=".55" stroke-linecap="round"/>`;
    }
  }
  return `<g transform="translate(${x},${y}) scale(${s})">${shadow(w / 2, h + 6, w * 0.55)}
    <rect width="${w - 2}" height="${h}" rx="6" fill="url(#alu)" stroke="#aebbc0" stroke-width=".7"/>
    <rect x="${w - 30}" y="${h - 12}" width="24" height="6" rx="1" fill="#fff" opacity=".7" id="${id}"/>${cells}</g>`;
}

export function bag(x, y, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})">${shadow(60, 232, 62)}
    <path d="M44 6 L76 6 L76 22 L44 22 Z" fill="#e4ecee" stroke="#a9babf" stroke-width=".7"/><circle cx="60" cy="14" r="4" fill="#fff" stroke="#a9babf"/>
    <path d="M14 30 Q14 22 24 22 L96 22 Q106 22 106 30 L110 196 Q110 210 96 210 L24 210 Q10 210 10 196 Z" fill="url(#bagFilm)" stroke="#a9babf" stroke-width=".8"/>
    <path d="M14 96 L106 96 L109 196 Q109 207 96 207 L24 207 Q11 207 11 196 Z" fill="url(#liquidClear)" opacity=".7"/>
    <rect x="24" y="40" width="72" height="44" fill="#fff" opacity=".95"/>
    <rect x="24" y="40" width="72" height="8" fill="#24333B"/>
    <text x="28" y="61" font-family="Inter, sans-serif" font-size="7.5" fill="#24333B">INFUSION</text>
    <text x="28" y="71" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">LD-006 · 500 mL</text>
    <text x="28" y="80" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">LOT B-0961</text>
    ${[110, 130, 150, 170].map((yy, i) => `<path d="M100 ${yy} L106 ${yy}" stroke="#7d9298" stroke-width=".7"/><text x="88" y="${yy + 2}" font-family="Inter, sans-serif" font-size="5" fill="#7d9298">${400 - i * 100}</text>`).join("")}
    <path d="M52 210 L52 228 L68 228 L68 210" fill="#e4ecee" stroke="#a9babf" stroke-width=".7"/><rect x="50" y="228" width="20" height="8" rx="2" fill="url(#capTeal)"/>
    <path d="M22 34 L18 192" stroke="#fff" stroke-width="3" opacity=".7" stroke-linecap="round"/></g>`;
}

export function bottle(x, y, s = 1) {
  return `<g transform="translate(${x},${y}) scale(${s})">${shadow(36, 176, 42)}
    <rect x="20" y="4" width="32" height="22" rx="3" fill="#f3f6f7" stroke="#b9c6ca"/>
    ${[8, 12, 16, 20].map((yy) => `<path d="M21 ${yy} L51 ${yy}" stroke="#d3dcdf" stroke-width=".8"/>`).join("")}
    <path d="M24 26 L48 26 L48 34 Q66 40 66 60 L66 164 Q66 174 56 174 L16 174 Q6 174 6 164 L6 60 Q6 40 24 34 Z" fill="url(#liquidAmber)"/>
    <path d="M12 62 L12 160" stroke="#f0c9a6" stroke-width="3" opacity=".45" stroke-linecap="round"/>
    <rect x="8" y="84" width="56" height="58" fill="#fff" opacity=".97"/>
    <rect x="8" y="84" width="4" height="58" fill="#7A2546"/>
    <text x="16" y="100" font-family="Inter, sans-serif" font-size="7.5" fill="#24333B">ORAL SOL.</text>
    <text x="16" y="110" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">LD-001 · 100 mL</text>
    <text x="16" y="120" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">LOT B-0948</text>
    <text x="16" y="130" font-family="Inter, sans-serif" font-size="6" fill="#5b6b73">EXP 2027-11</text></g>`;
}

// Cold-chain marker: snowflake glyph with a text label, so it never relies on colour.
export function coldTag(x, y) {
  return `<g transform="translate(${x},${y})"><rect width="58" height="18" rx="9" fill="#fff" stroke="#167D83"/>
    <g transform="translate(10,9)" stroke="#167D83" stroke-width="1.2" stroke-linecap="round">${[0, 60, 120].map((a) => `<path d="M-5 0 L5 0" transform="rotate(${a})"/>`).join("")}</g>
    <text x="19" y="12.5" font-family="Inter, sans-serif" font-size="7.5" fill="#0f5f64">2–8 °C</text></g>`;
}

// Hero still life: the six simulated forms arranged like a product photograph on a porcelain plinth.
export function heroStillLife() {
  return `<svg viewBox="0 0 560 420" role="img" aria-label="Illustration of the six medicine forms in the simulated catalogue: injection vials, ampoules, capsules and tablets in blister packs, an oral solution and an infusion bag">
    <defs>${defs()}
      <linearGradient id="plinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4EBEE"/></linearGradient>
      <linearGradient id="plinthFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EFF1"/><stop offset="1" stop-color="#D3DDE1"/></linearGradient>
      <radialGradient id="glow" cx=".6" cy=".3" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#F5F7F8" stop-opacity="0"/></radialGradient></defs>
    <rect width="560" height="420" fill="url(#glow)"/>
    <g aria-hidden="true" opacity=".55">
      <path d="M368 40 V318" stroke="#D6DFE3" stroke-width="4" stroke-linecap="round"/>
      <path d="M366 52 H462" stroke="#D6DFE3" stroke-width="3" stroke-linecap="round"/><path d="M452 52 V86" stroke="#C9D3D7" stroke-width="1.5"/>
      <g opacity=".7">${[0, 1, 2, 3, 4].map((i) => `<rect x="${22 + i * 15}" y="${196 - (i % 2) * 6}" width="9" height="${86 + (i % 2) * 6}" rx="4.5" fill="#EEF3F5" stroke="#CBD6DA"/><rect x="${23 + i * 15}" y="${246 - (i % 3) * 8}" width="7" height="${34 + (i % 3) * 8}" rx="3.5" fill="${i % 2 ? "#9FCFD2" : "#BFDDDF"}"/>`).join("")}<rect x="14" y="252" width="86" height="8" rx="2" fill="#DCE4E7"/><rect x="14" y="276" width="86" height="6" rx="2" fill="#DCE4E7"/></g>
    </g>
    <path d="M30 318 L530 318 L548 352 L12 352 Z" fill="url(#plinth)"/>
    <path d="M12 352 L548 352 L548 372 L12 372 Z" fill="url(#plinthFront)"/>
    <path d="M30 318 L530 318 L533 324 L27 324 Z" fill="#FFFFFF" opacity=".7"/>
    ${bag(392, 82, 1.0)}
    ${bottle(300, 152, 0.98)}
    ${vial(196, 138, 1.06, { cap: "capWine", label: "LD-004", lot: "B-0974", cold: true })}
    ${vial(124, 186, 0.8, { cap: "capTeal" })}
    ${ampoule(78, 196, 0.8)}
    ${ampoule(52, 212, 0.72)}
    <g transform="rotate(-5 120 340)">${blister(40, 318, 0.78, { kind: "capsule", rows: 1, cols: 5, missing: [4] })}</g>
    <g transform="rotate(4 300 340)">${blister(232, 314, 0.72, { kind: "tablet", rows: 1, cols: 6, missing: [4] })}</g>
  </svg>`;
}
