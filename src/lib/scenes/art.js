/* The welcome-page scenes, drawn like a coloured-pencil picture: bold ink outlines, bright crayon
   colours, a pencil texture on top (public/scenes/pencil.webp, added by the page's CSS). 1200 × 300. Each scene has a day look and a
   night look: the night one shows when the page is dark (:root[data-theme="dark"]). Inside an
   <img> (the picker's previews) there is no theme, so the day look shows.
   The landmark sits in the middle third: on a phone only the middle of the scene is visible. */

import { hoiInScene } from "./meta.js";

const W = 1200, H = 300;
const f = (n) => Math.round(n * 10) / 10;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Styles every scene shares. Scene colours: `.k` = class name, then day and night colours. */
const BASE = `
.sc *{transition:fill .6s,stop-color .6s,opacity .6s,stroke .6s}
.sc .nt{opacity:0}
:root[data-theme="dark"] .sc .dy{opacity:0}
:root[data-theme="dark"] .sc .nt{opacity:1}
@keyframes sc-drift{from{transform:translateX(-60px)}to{transform:translateX(60px)}}
@keyframes sc-tw{0%,100%{opacity:.3}50%{opacity:1}}
@keyframes sc-sway{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
@keyframes sc-bob{from{transform:translateY(-1.5px)}to{transform:translateY(1.5px)}}
@keyframes sc-shim{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
.sc .drift{animation:sc-drift 46s ease-in-out infinite alternate}
.sc .star{animation:sc-tw 3.4s ease-in-out infinite}
.sc .sway{transform-box:fill-box;transform-origin:50% 0;animation:sc-sway 3.6s ease-in-out infinite alternate}
.sc .bob{animation:sc-bob 2.6s ease-in-out infinite alternate}
.sc .shim{animation:sc-shim 7s ease-in-out infinite alternate}
@media (prefers-reduced-motion:reduce){.sc *{animation:none!important}}
:where(.sc .ink :is(path,rect,circle,ellipse):not([opacity],[data-thin],[fill^="url"],[stroke-width],[stroke-width] *,.star,[class$="-far"])){stroke:#26211F;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}
:where(:root[data-theme="dark"] .sc .ink :is(path,rect,circle,ellipse):not([opacity],[data-thin],[fill^="url"],[stroke-width],[stroke-width] *,.star,[class$="-far"])){stroke:#0E0C1E}
.sc .ink [class$="-win"],.sc .ink [class$="-wino"]{stroke-width:1.5}`;

/* Shapes too small for an outline (it would swallow them) are marked data-thin. */
function markThin(svg) {
  return svg.replace(/<(rect|circle|ellipse)\b([^>]*?)(\/?)>/g, (m, tag, attrs, close) => {
    const a = (k) => { const v = attrs.match(new RegExp(`\\b${k}="([\\d.]+)"`)); return v ? Number(v[1]) : Infinity; };
    const thin = tag === "rect" ? Math.min(a("width"), a("height")) <= 4.5 : tag === "circle" ? a("r") <= 6 : Math.min(a("rx"), a("ry")) <= 4;
    return thin ? `<${tag}${attrs} data-thin=""${close}>` : m;
  });
}

/** A puffy closed shape (tree canopy, bush): bumps all round an ellipse. */
function blob(cx, cy, rx, ry, n = 9, seed = 1) {
  const r = rng(seed);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r() * 0.25;
    return [cx + Math.cos(a) * rx * (0.9 + r() * 0.12), cy + Math.sin(a) * ry * (0.9 + r() * 0.12)];
  });
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[(i + 1) % n], [x0, y0] = pts[i];
    const rr = f(Math.hypot(x1 - x0, y1 - y0) * 0.58);
    d += `A${rr} ${rr} 0 0 1 ${f(x1)} ${f(y1)}`;
  }
  return d + "Z";
}
/** A cartoon tree: trunk, puffy canopy, a darker patch for depth. Colours: p-trunk, p-tree, p-tree2. */
function ctree(p, x, y, s = 1, seed = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path class="${p}-trunk" d="M-5 44V2h10v42z"/><path class="${p}-tree" d="${blob(0, -10, 36, 30, 9, seed)}"/><path class="${p}-tree2" d="${blob(10, -2, 16, 12, 6, seed + 9)}" opacity=".55"/></g>`;
}

function palette(p, colors) {
  // colors: { name: [day, night] } → .p-name{fill:day} and the dark version. Names ending in "-s" are strokes.
  return Object.entries(colors).map(([k, [d, n]]) => {
    const prop = k.endsWith("-s") ? "stroke" : k.startsWith("sk") ? "stop-color" : "fill";
    return `.sc .${p}-${k}{${prop}:${d}}:root[data-theme="dark"] .sc .${p}-${k}{${prop}:${n}}`;
  }).join("");
}

function skyDefs(p, top, bottom) {
  return `<linearGradient id="${p}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="${p}-sk1"/><stop offset="1" class="${p}-sk2"/></linearGradient>
<filter id="${p}-ol" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feFlood flood-color="#26211F"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="${p}-glow"><stop offset="0" stop-color="#FFD66B" stop-opacity=".75"/><stop offset="1" stop-color="#FFD66B" stop-opacity="0"/></radialGradient>`;
}
const SKY = (p) => `<rect width="${W}" height="${H}" fill="url(#${p}-sky)"/>`;

function sun(x, y) {
  let rays = "";
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; rays += `M${f(x + Math.cos(a) * 30)} ${f(y + Math.sin(a) * 30)}L${f(x + Math.cos(a) * 42)} ${f(y + Math.sin(a) * 42)}`; }
  return `<g class="dy"><path d="${rays}" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="24" fill="#FFD23F"/>
<circle cx="${x - 8}" cy="${y - 4}" r="2.6" fill="#26211F"/><circle cx="${x + 8}" cy="${y - 4}" r="2.6" fill="#26211F"/><path d="M${x - 9} ${y + 5}q9 9 18 0" fill="none" stroke="#26211F" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="${x - 14}" cy="${y + 4}" r="3.4" fill="#FF7A59" opacity=".6"/><circle cx="${x + 14}" cy="${y + 4}" r="3.4" fill="#FF7A59" opacity=".6"/></g>`;
}
function moon(x, y, seed, n = 46, yMax = 150) {
  const r = rng(seed);
  let s = "";
  for (let i = 0; i < n; i++) {
    const sx = f(r() * W), sy = f(6 + r() * yMax), sr = f(0.7 + r() * 1.3);
    if (Math.hypot(sx - x, sy - y) < 40) continue;
    s += `<circle class="star" cx="${sx}" cy="${sy}" r="${sr}" fill="#FFF7DA" style="animation-delay:${f(r() * 3.4)}s"/>`;
  }
  // a sleepy crescent moon
  return `<g class="nt">${s}<circle cx="${x}" cy="${y}" r="38" fill="#FFF3B0" opacity=".14"/><path d="M${x + 6} ${y - 24}A24 24 0 1 0 ${x + 20} ${y + 14}A19 19 0 0 1 ${x + 6} ${y - 24}Z" fill="#FFE680"/>
<path d="M${x - 12} ${y - 2}q4 3 8 0" fill="none" stroke="#26211F" stroke-width="2" stroke-linecap="round"/><path d="M${x - 9} ${y + 8}q3 2 6 0" fill="none" stroke="#26211F" stroke-width="2" stroke-linecap="round"/>
<path d="M${x + 22} ${y - 26}h8l-8 9h8M${x + 34} ${y - 40}h6l-6 7h6" fill="none" stroke="#FFE680" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}
function cloud(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 16A13 13 0 0 1 -2 -6A20 20 0 0 1 34 -16A16 16 0 0 1 58 -2A12 12 0 0 1 60 16Z" fill="#FFFFFF"/><path d="M-4 16Q26 6 58 16Z" fill="#C9D4E2" opacity=".8"/></g>`;
}
function clouds(list) {
  return `<g class="dy"><g class="drift">${list.map((c) => cloud(...c)).join("")}</g></g>`;
}

/** A grid of windows: lit ones glow at night, the rest go dark. */
function windows(p, x, y, cols, rows, w, h, gx, gy, seed, lit = 0.6, rx = 1) {
  const r = rng(seed);
  let s = "";
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    s += `<rect class="${r() < lit ? `${p}-win` : `${p}-wino`}" x="${f(x + i * gx)}" y="${f(y + j * gy)}" width="${w}" height="${h}" rx="${rx}"/>`;
  }
  return s;
}
/** Pointed arch opening (gothic). */
const arch = (x, yb, w, yt) => `M${f(x)} ${f(yb)}V${f(yt + w * 0.55)}Q${f(x)} ${f(yt + w * 0.1)} ${f(x + w / 2)} ${f(yt)}Q${f(x + w)} ${f(yt + w * 0.1)} ${f(x + w)} ${f(yt + w * 0.55)}V${f(yb)}Z`;
/** Round arch opening. */
const rarch = (x, yb, w, yt) => `M${f(x)} ${f(yb)}V${f(yt + w / 2)}A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(x + w)} ${f(yt + w / 2)}V${f(yb)}Z`;

function water(p, y, x0 = 0, x1 = W, seed = 1) {
  const r = rng(seed);
  let lines = "";
  for (let i = 0; i < 14; i++) {
    const lx = f(x0 + r() * (x1 - x0 - 40)), ly = f(y + 10 + r() * (H - y - 16)), lw = f(16 + r() * 34);
    lines += `<rect x="${lx}" y="${ly}" width="${lw}" height="2" rx="1"/>`;
  }
  return `<rect class="${p}-water" x="${x0}" y="${y}" width="${x1 - x0}" height="${H - y}"/><g class="${p}-shim shim">${lines}</g>`;
}

/** The mascot standing at (x, y) in scene units, wearing the scene's hat. */
function mascot(p, id, x, y, w = 72) {
  const h = (w * 176) / 130;
  return `<g filter="url(#${p}-ol)">${hoiInScene(id).replace("<svg ", `<svg x="${f(x - w * 0.48)}" y="${f(y - h * 0.955)}" width="${w}" height="${f(h)}" `)}</g>`;
}

function svg(p, colors, body, extra = "") {
  return `<svg class="sc ${p}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><style>${BASE}${palette(p, colors)}</style><defs>${skyDefs(p)}</defs><g class="ink">${markThin(body)}</g>${extra}</svg>`;
}

/* ============ Hà Nội: St. Joseph's Cathedral, Hoàn Kiếm Lake with Tháp Rùa and the red Thê Húc bridge ============ */
function hanoi() {
  const p = "hn";
  const colors = {
    sk1: ["#3F8FE0", "#1B1E5C"], sk2: ["#A9DBF8", "#5A3F92"],
    far: ["#9DC4EC", "#2E3278"], road: ["#F0CC94", "#3D3566"], plaza: ["#F8DFB0", "#4B4377"],
    water: ["#27B9CF", "#1E3F86"], shim: ["#E8FBFF", "#8FB0FF"],
    tree: ["#52C24A", "#226345"], tree2: ["#2E9A3E", "#164A33"], trunk: ["#8E5A2B", "#3B2A2A"],
    stone: ["#BDB4D2", "#6A6294"], stone2: ["#A097BC", "#564E80"], streak: ["#6E6488", "#2E2A50"],
    open: ["#7A4A2E", "#FFD23F"], rose: ["#FF4F8B", "#FFD23F"],
    tr: ["#FFD45E", "#FFC93C"], tr2: ["#F0A93A", "#E2952A"], tropen: ["#8E5A2B", "#A8601E"], trroof: ["#D9532F", "#8A3A22"], isle: ["#52C24A", "#226345"],
    red: ["#FF4630", "#E03A2C"], "redl-s": ["#FF4630", "#E03A2C"], bulb: ["#FF4630", "#FFE45C"],
    h1: ["#FFD23F", "#8A7430"], h2: ["#FF8FB1", "#8A4A6A"], h3: ["#4FD8B4", "#2E7266"], h4: ["#6FA8FF", "#3A5596"], h5: ["#FFF0C2", "#746A58"],
    trim: ["#FFFFFF", "#C2BCE6"], tank: ["#E6ECF2", "#9098C0"],
    win: ["#7FD3FA", "#FFD23F"], wino: ["#7FD3FA", "#2E3168"],
    "wire-s": ["#26211F", "#0E0C1E"], dark: ["#4A3B30", "#1C1834"],
  };
  const tree = (x, y, sc = 1) => ctree(p, x, y, sc, x);

  // tube houses (nhà ống) on the left, with balconies, water tanks and a tangle of wires
  const houses = [[0, 58, 112, "h1"], [58, 52, 148, "h3"], [110, 60, 126, "h2"], [170, 50, 160, "h5"], [220, 58, 136, "h4"], [278, 54, 118, "h1"]];
  let hs = "";
  houses.forEach(([x, w, ht, c], i) => {
    const top = 244 - ht;
    hs += `<rect class="${p}-${c}" x="${x}" y="${top}" width="${w}" height="${ht}"/><rect class="${p}-dark" x="${x}" y="${top}" width="${w}" height="5" opacity=".25"/>`;
    for (let fy = top + 14; fy < 200; fy += 34) {
      hs += windows(p, x + 9, fy, 2, 1, 13, 18, w - 31, 0, i * 7 + fy, 0.55);
      hs += `<rect class="${p}-trim" x="${x + 4}" y="${fy + 20}" width="${w - 8}" height="3" opacity=".8"/>`;
    }
    hs += `<rect class="${p}-dark" x="${x + 6}" y="212" width="${w - 12}" height="32" opacity=".55"/><rect class="${p}-red" x="${x + 4}" y="202" width="${w - 8}" height="9" opacity="${i % 2 ? 0.9 : 0}"/>`;
    if (i % 2 === 0) hs += `<rect class="${p}-tank" x="${x + w - 22}" y="${top - 12}" width="16" height="12" rx="5"/><rect class="${p}-dark" x="${x + w - 20}" y="${top - 2}" width="2" height="2"/>`;
  });
  const wires = `<g fill="none" class="${p}-wire-s" stroke-width="1.4"><rect class="${p}-dark" x="44" y="138" width="4" height="106"/><rect class="${p}-dark" x="312" y="146" width="4" height="98"/>
<path d="M46 146Q180 176 314 152M46 152Q180 186 314 158M46 158Q170 196 314 166M46 150Q120 170 160 160Q200 150 230 175Q260 196 314 160"/><path d="M314 152Q350 160 380 150"/></g>`;

  // the cathedral, centred at x = 500
  const C = 500;
  let cath = `<path class="${p}-plaza" d="M372 252L392 240H608L628 252Z"/>`;
  cath += `<rect class="${p}-stone2" x="${C - 34}" y="126" width="68" height="118"/><path class="${p}-stone" d="M${C - 34} 128L${C} 96L${C + 34} 128Z"/>`;
  cath += `<rect class="${p}-dark" x="${C - 2}" y="66" width="4" height="32"/><rect class="${p}-dark" x="${C - 9}" y="74" width="18" height="4"/>`;
  for (const tx of [C - 86, C + 30]) {
    cath += `<rect class="${p}-stone" x="${tx}" y="62" width="56" height="182"/>`;
    for (let m = 0; m < 5; m++) cath += `<rect class="${p}-stone" x="${tx + m * 12}" y="54" width="8" height="9"/>`;
    cath += `<rect class="${p}-stone2" x="${tx - 2}" y="118" width="60" height="5"/><rect class="${p}-stone2" x="${tx - 2}" y="178" width="60" height="5"/>`;
    cath += `<path class="${p}-open" d="${arch(tx + 10, 112, 13, 74)}"/><path class="${p}-open" d="${arch(tx + 33, 112, 13, 74)}"/>`;
    cath += `<path class="${p}-open" d="${arch(tx + 19, 170, 18, 132)}"/><path class="${p}-open" d="${arch(tx + 14, 244, 28, 196)}"/>`;
    cath += `<rect class="${p}-streak" x="${tx + 6}" y="70" width="5" height="90" opacity=".18"/><rect class="${p}-streak" x="${tx + 44}" y="124" width="4" height="100" opacity=".15"/>`;
  }
  cath += `<circle class="${p}-stone2" cx="${C}" cy="150" r="19"/><circle class="${p}-rose" cx="${C}" cy="150" r="15"/>`;
  cath += `<g class="${p}-stone2" >${Array.from({ length: 8 }, (_, i) => `<rect x="${C - 1}" y="135" width="2" height="30" transform="rotate(${i * 22.5} ${C} 150)"/>`).join("")}</g><circle class="${p}-stone" cx="${C}" cy="150" r="4"/>`;
  cath += `<path class="${p}-open" d="${arch(C - 17, 244, 34, 184)}"/><rect class="${p}-stone2" x="${C - 34}" y="176" width="68" height="4"/>`;
  cath += `<circle class="nt" cx="${C}" cy="214" r="46" fill="url(#${p}-glow)"/>`;

  // Hoàn Kiếm Lake with Tháp Rùa on its islet, and the red Thê Húc bridge
  const lake = `<path class="${p}-water" d="M618 300C632 266 672 250 736 248H1200V300Z"/>`;
  const shimmer = `<g class="${p}-shim shim">${[[760, 270, 40], [960, 262, 30], [1080, 284, 46], [700, 288, 26], [990, 292, 34], [820, 292, 22]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="2" rx="1"/>`).join("")}</g>`;
  const T = 880;
  let tr = `<circle class="nt" cx="${T}" cy="226" r="62" fill="url(#${p}-glow)"/><ellipse class="${p}-isle" cx="${T}" cy="271" rx="46" ry="9"/>`;
  tr += `<circle class="${p}-tree2" cx="${T - 40}" cy="262" r="9"/><circle class="${p}-tree" cx="${T + 42}" cy="261" r="10"/>`;
  tr += `<rect class="${p}-tr" x="${T - 22}" y="226" width="44" height="42"/><rect class="${p}-tr2" x="${T - 26}" y="221" width="52" height="5"/>`;
  for (const ax of [T - 16, T - 4.5, T + 7]) tr += `<path class="${p}-tropen" d="${rarch(ax, 262, 9, 246)}"/>`;
  tr += `<rect class="${p}-tr" x="${T - 16}" y="198" width="32" height="23"/><rect class="${p}-tr2" x="${T - 20}" y="194" width="40" height="4"/><circle class="${p}-tropen" cx="${T}" cy="209" r="5"/>`;
  tr += `<rect class="${p}-tr" x="${T - 10}" y="178" width="20" height="16"/><path class="${p}-tropen" d="${rarch(T - 3.5, 192, 7, 182)}"/>`;
  tr += `<path class="${p}-trroof" d="M${T - 15} 179Q${T} 170 ${T} 160Q${T} 170 ${T + 15} 179Z"/><rect class="${p}-trroof" x="${T - 1}" y="152" width="2" height="9"/>`;
  tr += `<rect class="${p}-streak" x="${T - 18}" y="230" width="10" height="6" opacity=".2"/><rect class="${p}-streak" x="${T + 8}" y="202" width="6" height="10" opacity=".2"/>`;
  // Thê Húc bridge: a red arch with posts along it
  const B0 = [992, 258], B1 = [1104, 212], B2 = [1214, 242];
  const q = (t, a, b, c) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
  let posts = "", bulbs = "";
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, x = q(t, B0[0], B1[0], B2[0]), y = q(t, B0[1], B1[1], B2[1]);
    posts += `<rect class="${p}-red" x="${f(x - 1.5)}" y="${f(y - 13)}" width="3" height="13"/>`;
    if (i % 2 === 0) bulbs += `<circle class="${p}-bulb" cx="${f(x)}" cy="${f(y - 14)}" r="1.8"/>`;
  }
  const bridge = `<path d="M${B0} Q${B1} ${B2}" fill="none" class="${p}-redl-s" stroke-width="7"/><path d="M${B0[0]} ${B0[1] - 13}Q${B1[0]} ${B1[1] - 13} ${B2[0]} ${B2[1] - 13}" fill="none" stroke="#C23D2C" stroke-width="3"/>${posts}${bulbs}
<rect class="${p}-red" x="1040" y="238" width="5" height="40"/><rect class="${p}-red" x="1150" y="228" width="5" height="50"/>`;

  // a flower seller's bicycle
  const bike = `<g transform="translate(236 0)"><circle cx="0" cy="282" r="12" fill="none" stroke="#2F2B28" stroke-width="2.6"/><circle cx="42" cy="282" r="12" fill="none" stroke="#2F2B28" stroke-width="2.6"/><path d="M0 282L16 262H34L42 282M16 262L22 282H0M34 262L30 252M26 252H36" fill="none" stroke="#2F6B8E" stroke-width="2.6" stroke-linejoin="round"/>
<rect x="-14" y="252" width="26" height="12" rx="3" fill="#A97B4A"/><g><circle cx="-10" cy="248" r="5" fill="#F07C8E"/><circle cx="-2" cy="244" r="5" fill="#FFD25A"/><circle cx="6" cy="248" r="5" fill="#FFFFFF"/><circle cx="-6" cy="240" r="4.5" fill="#E2465B"/><circle cx="4" cy="239" r="4" fill="#F6A9C0"/><circle cx="12" cy="244" r="4" fill="#F07C8E"/></g></g>`;

  const body = `${SKY(p)}${sun(1062, 70)}${moon(1062, 60, 11)}${clouds([[150, 70, 1], [640, 46, 0.8], [880, 92, 0.9]])}
<path class="${p}-far" d="M640 248V214h30v-16h26v22h40v-30h24v18h36v-26h30v34h28v-14h40v20h34v-30h30v26h40v-12h44v22h46v-16h34v40z"/>
${tree(700, 206, 0.9)}${tree(780, 214, 0.7)}${tree(1000, 210, 0.8)}${tree(1170, 208, 0.9)}
<rect class="${p}-road" x="0" y="244" width="660" height="56"/><rect class="${p}-plaza" x="0" y="244" width="660" height="7"/>
${hs}${wires}${tree(352, 200, 1)}${cath}${tree(640, 206, 0.95)}${lake}${shimmer}${bridge}${tr}${bike}`;
  return svg(p, colors, body, mascot(p, "hanoi", 376, 296));
}


/* ============ Hội An: yellow shophouses, Chùa Cầu (the covered bridge), lanterns over the river ============ */
function hoian() {
  const p = "ha";
  const colors = {
    sk1: ["#3F8FE0", "#1B1E5C"], sk2: ["#A9DBF8", "#5A3F92"],
    far: ["#B8E6CF", "#2E3278"], wall: ["#FFCF3A", "#957326"], wall2: ["#FFB224", "#7F5E1C"], roof: ["#E0582F", "#7A3324"], roof2: ["#B4402A", "#56251C"],
    shut: ["#1FBFAE", "#1F6A62"], door: ["#9A4E22", "#45281A"], street: ["#FFE2A6", "#4E4372"],
    water: ["#20B8C4", "#1B3A84"], shim: ["#E8FBFF", "#FFD23F"],
    br: ["#FF8C6E", "#8A4440"], br2: ["#E0654A", "#6A3434"], brroof: ["#B4402A", "#56251C"], plant: ["#4FC44A", "#226345"], pink: ["#FF3FA0", "#C2408A"],
    boat: ["#94592A", "#3E2C26"], boat2: ["#C4813E", "#56402E"],
    win: ["#1FBFAE", "#FFD23F"], wino: ["#1FBFAE", "#3E3270"], "string-s": ["#26211F", "#0E0C1E"],
  };
  const LC = ["#E8443A", "#F2A93B", "#F6D34F", "#C2468B", "#E8443A", "#2FA39A", "#F2A93B"];
  const lantern = (x, y, c, s = 1) => `<g class="sway" style="animation-delay:${f((x % 7) / 3)}s"><rect x="${f(x - 0.6)}" y="${f(y)}" width="1.2" height="${f(6 * s)}" fill="#5A4A3A"/>
<circle class="nt" cx="${x}" cy="${f(y + 14 * s)}" r="${f(16 * s)}" fill="${c}" opacity=".35"/><ellipse cx="${x}" cy="${f(y + 14 * s)}" rx="${f(8 * s)}" ry="${f(9.5 * s)}" fill="${c}"/>
<rect x="${f(x - 4 * s)}" y="${f(y + 4 * s)}" width="${f(8 * s)}" height="${f(2 * s)}" fill="#7A3A1E"/><rect x="${f(x - 4 * s)}" y="${f(y + 22.5 * s)}" width="${f(8 * s)}" height="${f(2 * s)}" fill="#7A3A1E"/><rect x="${f(x - 0.6)}" y="${f(y + 24.5 * s)}" width="1.2" height="${f(6 * s)}" fill="#C0392B"/></g>`;
  const garland = (x0, y0, x1, y1, sag, n, seed) => {
    const r = rng(seed);
    let s = `<path d="M${x0} ${y0}Q${(x0 + x1) / 2} ${y0 + sag} ${x1} ${y1}" fill="none" class="${p}-string-s" stroke-width="1.2"/>`;
    for (let i = 1; i < n; i++) {
      const t = i / n, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y1;
      s += lantern(f(x), f(y), LC[Math.floor(r() * LC.length)], 0.7 + r() * 0.25);
    }
    return s;
  };
  // a shophouse: wall, tiled roof with a curled ridge, shuttered windows, balcony
  const house = (x, w, top, seed, alt) => {
    let s = `<rect class="${p}-${alt ? "wall2" : "wall"}" x="${x}" y="${top}" width="${w}" height="${236 - top}"/>`;
    s += `<path class="${p}-roof" d="M${x - 8} ${top + 2}L${x + 10} ${top - 20}H${x + w - 10}L${x + w + 8} ${top + 2}Z"/>`;
    for (let i = 0; i < 6; i++) s += `<rect class="${p}-roof2" x="${f(x + 8 + i * (w - 16) / 5)}" y="${top - 18}" width="2" height="19"/>`;
    s += `<path class="${p}-roof2" d="M${x + 6} ${top - 20}H${x + w - 6}l6 -5v5H${x}v-5z"/>`;
    s += windows(p, x + 10, top + 14, 3, 1, 12, 18, (w - 32) / 2, 0, seed, 0.75);
    s += `<rect class="${p}-roof" x="${x - 4}" y="${top + 38}" width="${w + 8}" height="6"/>`;
    s += `<rect class="${p}-door" x="${x + 10}" y="${top + 56}" width="${w - 20}" height="${236 - top - 56}"/>`;
    for (let i = 1; i < 4; i++) s += `<rect class="${p}-wall2" x="${f(x + 10 + i * (w - 20) / 4)}" y="${top + 56}" width="2" height="${236 - top - 56}" opacity=".5"/>`;
    return s;
  };
  let left = "", right = "";
  [[-10, 86, 118], [76, 80, 132], [156, 92, 112], [248, 84, 126], [332, 90, 116]].forEach(([x, w, t], i) => (left += house(x, w, t, 30 + i, i % 2)));
  [[790, 88, 120], [878, 82, 108], [960, 92, 128], [1052, 84, 116], [1136, 90, 124]].forEach(([x, w, t], i) => (right += house(x, w, t, 60 + i, i % 2 === 0)));
  // bougainvillea on two walls
  const flowers = (x, y, seed) => { const r = rng(seed); let s = ""; for (let i = 0; i < 22; i++) s += `<circle class="${p}-${r() < 0.25 ? "plant" : "pink"}" cx="${f(x + r() * 40)}" cy="${f(y + r() * 26 - r() * 10)}" r="${f(3 + r() * 3)}"/>`; return s; };

  // Chùa Cầu: the covered bridge over the river, at the centre
  const C = 600;
  let br = `<path class="${p}-water" d="M${C - 70} 252A70 34 0 0 1 ${C + 70} 252Z"/><path class="${p}-roof2" d="M${C - 70} 252A70 34 0 0 1 ${C + 70} 252Z" opacity=".22"/><path class="${p}-br2" d="M${C - 124} 250V218H${C + 124}V250H${C + 70}A70 34 0 0 0 ${C - 70} 250Z"/><rect class="${p}-roof2" x="${C - 128}" y="214" width="256" height="6"/>`;
  for (let i = 0; i < 13; i++) br += `<rect class="${p}-br" x="${C - 118 + i * 19.5}" y="204" width="3" height="11"/>`;
  br += `<rect class="${p}-br" x="${C - 124}" y="202" width="248" height="3"/>`;
  br += `<rect class="${p}-br" x="${C - 96}" y="182" width="192" height="38"/>`;
  for (let i = 0; i < 7; i++) br += `<rect class="${p}-br2" x="${C - 90 + i * 30}" y="186" width="4" height="34"/>`;
  br += windows(p, C - 82, 192, 6, 1, 18, 14, 30, 0, 9, 0.9, 2);
  br += `<path class="${p}-brroof" d="M${C - 112} 186L${C - 92} 164H${C + 92}L${C + 112} 186Z"/><path class="${p}-roof2" d="M${C - 96} 166H${C + 96}l8-6v6H${C - 104}v-6z"/>`;
  br += `<rect class="${p}-br" x="${C - 22}" y="146" width="44" height="22"/><path class="${p}-brroof" d="M${C - 34} 150L${C - 18} 132H${C + 18}L${C + 34} 150Z"/><path class="${p}-roof2" d="M${C - 22} 134H${C + 22}l8-7v7H${C - 30}v-7z"/><rect class="${p}-door" x="${C - 8}" y="150" width="16" height="16"/>`;
  br += `<circle class="nt" cx="${C}" cy="200" r="90" fill="url(#${p}-glow)" opacity=".6"/>`;

  const boat = `<g class="bob"><path class="${p}-boat" d="M820 268H930L918 282H834Z"/><path class="${p}-boat2" d="M840 268Q875 252 910 268Z"/>${lantern(848, 248, "#E8443A", 0.6)}${lantern(902, 248, "#F2A93B", 0.6)}</g>`;
  // paper lanterns floating on the river at night
  const floaters = `<g class="nt">${[[300, 282, "#F6D34F"], [380, 270, "#E8443A"], [460, 288, "#F2A93B"], [700, 276, "#F6D34F"], [1000, 286, "#E8443A"], [1080, 272, "#F2A93B"], [180, 290, "#F6D34F"]].map(([x, y, c]) => `<g class="bob"><circle cx="${x}" cy="${y}" r="12" fill="${c}" opacity=".3"/><path d="M${x - 6} ${y + 3}h12l-2 -7h-8z" fill="${c}"/></g>`).join("")}</g>`;

  const body = `${SKY(p)}${sun(470, 52)}${moon(470, 46, 21)}${clouds([[360, 54, 0.9], [860, 46, 0.75], [1010, 64, 1]])}
<path class="${p}-far" d="M0 140h80v-12h60v20h80v-8h70v22h90v-14h60v30h80v-10h120v-16h70v18h90v-12h80v24h90v-10h120v40H0z" opacity=".7"/>
${left}${right}${flowers(250, 150, 4)}${flowers(980, 160, 8)}
<rect class="${p}-street" x="0" y="232" width="1200" height="10"/>${water(p, 240, 0, W, 5)}${br}${boat}${floaters}
${garland(-20, 96, 420, 112, 48, 9, 3)}${garland(780, 104, 1220, 92, 52, 9, 7)}${garland(100, 76, 430, 70, 36, 6, 12)}${garland(800, 70, 1130, 78, 36, 6, 15)}`;
  return svg(p, colors, body, mascot(p, "hoian", 450, 240));
}

/* ============ Paris: the Eiffel Tower over the Champ de Mars, Haussmann buildings and a café ============ */
function paris() {
  const p = "pa";
  const colors = {
    sk1: ["#3F8FE0", "#1B1E5C"], sk2: ["#A9DBF8", "#5A3F92"],
    far: ["#B4CCF4", "#2E3278"], stone: ["#FFF1D2", "#6A6492"], stone2: ["#F5D9A6", "#57507E"], roof: ["#5F8BE0", "#34408A"], roof2: ["#476FC4", "#2A3478"],
    chim: ["#FF7E5F", "#7A4256"], iron: ["#26211F", "#100E22"],
    tower: ["#D98A3D", "#FFC93C"], tower2: ["#B5662A", "#E89E1C"], "lat-s": ["#7A3F18", "#B8720E"],
    lawn: ["#5ACB48", "#226345"], lawn2: ["#40B33A", "#164A33"], path: ["#FFE3A6", "#4E4372"], street: ["#F3D19E", "#3D3566"],
    tree: ["#52C24A", "#226345"], tree2: ["#2E9A3E", "#164A33"], trunk: ["#8E5A2B", "#3B2A2A"],
    awn: ["#FF4630", "#B83028"], lamp: ["#26211F", "#FFE45C"],
    win: ["#7FD3FA", "#FFD23F"], wino: ["#7FD3FA", "#2E3168"],
  };
  // a Haussmann building: stone facade, iron balconies, slate mansard with dormers and chimneys
  const hauss = (x, w, top, seed) => {
    let s = `<rect class="${p}-roof" x="${x + 4}" y="${top - 26}" width="${w - 8}" height="28" rx="3"/>`;
    for (let cx = x + 12; cx < x + w - 14; cx += 26) s += `<rect class="${p}-stone" x="${cx}" y="${top - 20}" width="12" height="16" rx="5"/><rect class="${p}-${rng(seed + cx)() < 0.5 ? "win" : "wino"}" x="${cx + 3}" y="${top - 15}" width="6" height="9" rx="3"/>`;
    s += `<rect class="${p}-chim" x="${x + 10}" y="${top - 40}" width="10" height="16"/><rect class="${p}-chim" x="${x + w - 24}" y="${top - 36}" width="10" height="12"/>`;
    s += `<rect class="${p}-stone" x="${x}" y="${top}" width="${w}" height="${244 - top}"/><rect class="${p}-stone2" x="${x - 3}" y="${top}" width="${w + 6}" height="5"/>`;
    const cols = Math.floor((w - 10) / 22);
    s += windows(p, x + (w - (cols - 1) * 22 - 11) / 2, top + 14, cols, 4, 11, 20, 22, 30, seed, 0.55);
    s += `<rect class="${p}-iron" x="${x + 4}" y="${top + 36}" width="${w - 8}" height="3"/><rect class="${p}-iron" x="${x + 4}" y="${top + 96}" width="${w - 8}" height="3"/>`;
    s += `<rect class="${p}-stone2" x="${x}" y="216" width="${w}" height="28"/>`;
    return s;
  };
  const tree = (x, y, sc = 1) => ctree(p, x, y, sc * 0.75, x);
  const lamp = (x) => `<rect class="${p}-iron" x="${x - 1.5}" y="206" width="3" height="40"/><rect class="${p}-iron" x="${x - 5}" y="244" width="10" height="3"/><circle class="nt" cx="${x}" cy="203" r="16" fill="url(#${p}-glow)"/><path class="${p}-lamp" d="M${x - 5} 198h10l-2 10h-6z"/><rect class="${p}-iron" x="${x - 6}" y="196" width="12" height="3"/>`;

  let left = "", right = "";
  [[-6, 110, 112], [104, 120, 104], [224, 116, 118], [340, 96, 126]].forEach(([x, w, t], i) => (left += hauss(x, w, t, 40 + i)));
  [[770, 104, 122], [874, 122, 106], [996, 110, 116], [1106, 110, 108]].forEach(([x, w, t], i) => (right += hauss(x, w, t, 70 + i)));
  // café awning with little tables
  let cafe = `<path class="${p}-awn" d="M110 214h110l8 14H102z"/>`;
  for (let i = 0; i < 7; i++) cafe += `<path d="M${f(110 + i * 15.7)} 214h7.8l${i < 3 ? -1 : 1} 14h-7.8z" fill="#FFF6E8" opacity=".95"/>`;
  for (const tx of [126, 170, 206]) cafe += `<rect class="${p}-iron" x="${tx - 8}" y="232" width="16" height="2.5" rx="1"/><rect class="${p}-iron" x="${tx - 1}" y="233" width="2" height="12"/><path class="${p}-iron" d="M${tx - 15} 246v-10h4v6h3v4z"/>`;

  // the Eiffel Tower at x = 600
  const C = 600;
  let t = `<ellipse class="nt" cx="${C}" cy="150" rx="120" ry="150" fill="url(#${p}-glow)" opacity=".55"/>`;
  t += `<path class="${p}-tower" d="M${C - 54} 176H${C + 54}L${C + 100} 246H${C + 66}Q${C} 182 ${C - 66} 246H${C - 100}Z"/>`;
  t += `<path class="${p}-tower" d="M${C - 30} 116H${C + 30}L${C + 54} 170H${C - 54}Z"/><path class="${p}-tower" d="M${C - 8} 32H${C + 8}L${C + 24} 112H${C - 24}Z"/>`;
  t += `<rect class="${p}-tower2" x="${C - 66}" y="166" width="132" height="12" rx="2"/><rect class="${p}-tower2" x="${C - 34}" y="108" width="68" height="9" rx="2"/>`;
  t += `<rect class="${p}-tower2" x="${C - 9}" y="22" width="18" height="12" rx="2"/><rect class="${p}-tower2" x="${C - 2}" y="6" width="4" height="18"/>`;
  for (let i = 0; i < 10; i++) t += `<path class="${p}-tower" d="M${C - 63 + i * 13} 178a6.5 6.5 0 0 1 13 0z" opacity=".9"/>`;
  // lattice
  let lat = "";
  for (let y = 40; y < 108; y += 12) { const hw = 8 + (y - 32) * 0.2; lat += `M${f(C - hw)} ${y}L${f(C + hw + 2.4)} ${y + 12}M${f(C + hw)} ${y}L${f(C - hw - 2.4)} ${y + 12}`; }
  for (let y = 120; y < 166; y += 15) { const hw = 30 + (y - 116) * 0.44; lat += `M${f(C - hw)} ${y}L${f(C - hw + 22)} ${y + 15}M${f(C + hw)} ${y}L${f(C + hw - 22)} ${y + 15}M${f(C - 8)} ${y}L${f(C + 8)} ${y + 15}M${f(C + 8)} ${y}L${f(C - 8)} ${y + 15}`; }
  for (let y = 182; y < 242; y += 16) { const o = (y - 176) * 0.66; lat += `M${f(C - 56 - o)} ${y}L${f(C - 36 - o)} ${y + 16}M${f(C - 36 - o)} ${y}L${f(C - 56 - o)} ${y + 16}M${f(C + 56 + o)} ${y}L${f(C + 36 + o)} ${y + 16}M${f(C + 36 + o)} ${y}L${f(C + 56 + o)} ${y + 16}`; }
  t += `<path class="${p}-lat-s" d="${lat}" fill="none" stroke-width="1.6"/>`;

  const ground = `<rect class="${p}-street" x="0" y="244" width="1200" height="56"/><path class="${p}-lawn" d="M470 246H730L860 300H340Z"/><path class="${p}-path" d="M582 246H618L654 300H546Z"/>
<path class="${p}-lawn2" d="M470 246H520L470 300H340Z"/><path class="${p}-lawn2" d="M680 246H730L860 300H730Z"/>`;

  const body = `${SKY(p)}${sun(1040, 66)}${moon(1040, 58, 31)}${clouds([[180, 58, 0.9], [760, 44, 0.8], [960, 104, 0.7]])}
<path class="${p}-far" d="M380 244V190h40v-14h50v24h40v-10h30v54zM690 244v-44h40v-12h50v56z"/>
${left}${right}${cafe}${ground}${tree(450, 206, 1)}${tree(760, 208, 0.95)}${t}${lamp(500)}${lamp(700)}${lamp(80)}${lamp(1150)}`;
  return svg(p, colors, body, mascot(p, "paris", 384, 296));
}

/* ============ New York: the Statue of Liberty in the harbour, Manhattan and the Brooklyn Bridge behind ============ */
function newyork() {
  const p = "ny";
  const colors = {
    sk1: ["#3F8FE0", "#1B1E5C"], sk2: ["#A9DBF8", "#5A3F92"],
    far: ["#A6C6F2", "#2E3278"], b1: ["#7FA9F0", "#36418E"], b2: ["#6492E0", "#2E3882"], b3: ["#A8C4FA", "#4450A0"],
    water: ["#1E90E8", "#183A86"], shim: ["#E8FBFF", "#FFD23F"],
    isle: ["#52C24A", "#226345"], fort: ["#F2CB82", "#6A5A86"], ped: ["#FFDA96", "#857398"], ped2: ["#E8B466", "#6A5A86"],
    cu: ["#3FE0B8", "#6FF0D0"], cu2: ["#1FB894", "#3FD0AE"], "fold-s": ["#1FB894", "#3FD0AE"], flame: ["#FFB224", "#FFE45C"],
    "cable-s": ["#4A5A90", "#7A88D8"], bridge: ["#8F9EC8", "#4450A0"], ferry: ["#FF8A1F", "#F07018"], white: ["#FFFFFF", "#D6D4F0"],
    win: ["#DDEEFF", "#FFD23F"], wino: ["#DDEEFF", "#3A4290"],
  };
  const C = 560;
  // Manhattan: towers with lit windows; a stepped one, an arched crown and a tapered one
  const tower = (x, w, top, cls, seed) => `<rect class="${p}-${cls}" x="${x}" y="${top}" width="${w}" height="${236 - top}"/>${windows(p, x + 4, top + 8, Math.max(1, Math.floor((w - 6) / 8)), Math.floor((228 - top) / 12), 4, 6, 8, 12, seed, 0.45, 0)}`;
  let city = "";
  [[680, 34, 150, "b3"], [716, 28, 120, "b1"], [746, 40, 160, "b2"], [880, 36, 140, "b3"], [918, 30, 168, "b1"], [1060, 40, 130, "b2"], [1102, 30, 158, "b3"], [1134, 40, 112, "b1"], [1176, 30, 146, "b2"]].forEach(([x, w, t, c], i) => (city += tower(x, w, t, c, 100 + i)));
  // stepped tower with a spire
  city += `<rect class="${p}-b1" x="790" y="96" width="44" height="140"/><rect class="${p}-b1" x="798" y="74" width="28" height="24"/><rect class="${p}-b1" x="805" y="58" width="14" height="18"/><rect class="${p}-b1" x="810.5" y="26" width="3" height="34"/>${windows(p, 795, 104, 5, 10, 4, 6, 8, 12, 7, 0.5, 0)}`;
  // arched crown
  city += `<rect class="${p}-b2" x="960" y="110" width="34" height="126"/>${[0, 1, 2, 3].map((i) => `<path class="${p}-b2" d="M${962 + i * 4} ${110 - i * 10}a${15 - i * 4} ${14 - i * 2} 0 0 1 ${30 - i * 8} 0z"/>`).join("")}<rect class="${p}-b2" x="976" y="56" width="2" height="24"/>${windows(p, 964, 118, 4, 9, 4, 6, 7, 12, 8, 0.5, 0)}`;
  // tapered tower
  city += `<path class="${p}-b3" d="M1010 236V96l8-26h20l8 26V236z"/><rect class="${p}-b3" x="1027" y="30" width="2.5" height="42"/>${windows(p, 1014, 104, 4, 10, 4, 6, 8, 12, 9, 0.5, 0)}`;
  // Brooklyn Bridge on the left: two stone towers with double arches, cables, deck
  const btower = (x) => `<path class="${p}-bridge" d="M${x} 236V120h40v116h-6V172a7 12 0 0 0 -11 0v64h-6V172a7 12 0 0 0 -11 0v64z"/><rect class="${p}-bridge" x="${x - 3}" y="116" width="46" height="6"/>`;
  let bb = `<g fill="none" class="${p}-cable-s" stroke-width="1.6"><path d="M-20 200Q60 210 100 122M140 122Q230 230 320 122M360 122Q420 200 460 206"/>`;
  for (let i = 0; i <= 12; i++) { const x = 140 + i * 15, y = 122 + 108 * 4 * (i / 12) * (1 - i / 12) * 0.86; bb += `<path d="M${x} ${f(y)}V214"/>`; }
  bb += `</g><rect class="${p}-bridge" x="-10" y="212" width="480" height="6"/>${btower(100)}${btower(320)}`;
  bb += `<g class="nt">${Array.from({ length: 22 }, (_, i) => `<circle cx="${-10 + i * 22}" cy="214" r="1.6" fill="#FFE08A"/>`).join("")}</g>`;

  // Liberty Island and the statue
  let st = `<ellipse class="nt" cx="${C}" cy="120" rx="80" ry="120" fill="url(#${p}-glow)" opacity=".5"/>`;
  st += `<path class="${p}-isle" d="M${C - 150} 244Q${C} 218 ${C + 150} 244Z"/>`;
  st += `<path class="${p}-fort" d="M${C - 76} 236l12-14h-8l18-12h76l18 12h-8l12 14z"/>`;
  st += `<rect class="${p}-ped2" x="${C - 36}" y="182" width="72" height="30"/><rect class="${p}-ped" x="${C - 30}" y="154" width="60" height="30"/><rect class="${p}-ped2" x="${C - 34}" y="150" width="68" height="6"/><rect class="${p}-ped2" x="${C - 33}" y="180" width="66" height="4"/>`;
  st += `<rect class="${p}-ped2" x="${C - 4}" y="160" width="8" height="16" rx="3"/><rect class="${p}-ped2" x="${C - 22}" y="162" width="6" height="12" rx="2"/><rect class="${p}-ped2" x="${C + 16}" y="162" width="6" height="12" rx="2"/>`;
  // robe, arms, head, crown, torch, tablet
  st += `<path class="${p}-cu" d="M${C - 16} 150L${C - 12} 104Q${C} 96 ${C + 12} 104L${C + 18} 150Z"/>`;
  st += `<path class="${p}-fold-s" d="M${C - 6} 106L${C - 9} 150M${C + 3} 108L${C + 6} 150M${C - 12} 120Q${C} 130 ${C + 13} 118" fill="none" stroke-width="1.6"/>`;
  st += `<path class="${p}-cu" d="M${C - 13.5} 104L${C - 24} 48L${C - 16} 46L${C - 5} 102Z"/>`;
  st += `<rect class="${p}-cu2" x="${C - 25}" y="34" width="8" height="12" rx="1"/><circle class="nt" cx="${C - 21}" cy="26" r="18" fill="url(#${p}-glow)"/><path class="${p}-flame" d="M${C - 21} 14q8 9 4 17h-8q-4-8 4-17z"/>`;
  st += `<rect class="${p}-cu2" x="${C + 8}" y="104" width="13" height="20" rx="1.5" transform="rotate(-14 ${C + 14} 114)"/><path class="${p}-cu" d="M${C + 8} 100q8 6 6 16l-5 1q0-8-6-12z"/>`;
  st += `<circle class="${p}-cu" cx="${C}" cy="92" r="9"/><path class="${p}-cu2" d="M${C - 9} 92q9 4 18 0v3q-9 4-18 0z"/>`;
  for (let i = 0; i < 7; i++) { const a = (-160 + i * 23.3) * Math.PI / 180; st += `<path class="${p}-cu" d="M${f(C + Math.cos(a) * 7)} ${f(86 + Math.sin(a) * 7)}L${f(C + Math.cos(a) * 19)} ${f(86 + Math.sin(a) * 19)}L${f(C + Math.cos(a + 0.18) * 7)} ${f(86 + Math.sin(a + 0.18) * 7)}Z"/>`; }

  const ferry = `<g class="bob"><path class="${p}-ferry" d="M850 262H960L948 278H862Z"/><rect class="${p}-white" x="866" y="248" width="80" height="14"/><rect class="${p}-white" x="880" y="238" width="52" height="10"/>${windows(p, 872, 252, 7, 1, 6, 5, 10, 0, 33, 0.9, 1)}<rect class="${p}-ferry" x="900" y="230" width="10" height="8"/></g>`;
  const gulls = `<g class="dy" fill="none" stroke="#5C6B7A" stroke-width="2" stroke-linecap="round"><path d="M660 70q6-6 12 0q6-6 12 0"/><path d="M700 92q5-5 10 0q5-5 10 0"/><path d="M380 60q6-6 12 0q6-6 12 0"/></g>`;

  const body = `${SKY(p)}${sun(1080, 62)}${moon(1080, 56, 41)}${clouds([[220, 50, 0.85], [470, 86, 0.7], [900, 40, 0.8]])}${gulls}
<path class="${p}-far" d="M640 236V160h26v-20h30v30h20v-40h24v60h30v-24h20v70zM1040 236v-50h30v-20h24v70z"/>
${city}${bb}${water(p, 236, 0, W, 9)}${st}${ferry}`;
  return svg(p, colors, body, mascot(p, "newyork", 664, 240));
}

/* ============ London: Big Ben and the Houses of Parliament on the Thames, a red bus, the London Eye ============ */
function london() {
  const p = "ld";
  const colors = {
    sk1: ["#3F8FE0", "#1B1E5C"], sk2: ["#A9DBF8", "#5A3F92"],
    far: ["#B4CCF4", "#2E3278"], eye: ["#EAF2FF", "#6A74C8"], "eye-s": ["#8FAEE0", "#9AA6F0"], pod: ["#FFFFFF", "#FF8FD6"],
    stone: ["#F6BE34", "#F0AE2C"], stone2: ["#D8961E", "#C0801A"], slate: ["#8C8C96", "#4A4A66"], gold: ["#FFD23F", "#FFE45C"],
    face: ["#FFFFFF", "#FFF6C8"], hand: ["#26211F", "#2A1A08"],
    water: ["#2D9AE6", "#183A86"], shim: ["#E8FBFF", "#FFD23F"], deck: ["#3FBF5E", "#226345"], arch: ["#D8C6A6", "#57507E"],
    bus: ["#FF3B2F", "#D8302A"], tyre: ["#26211F", "#100E22"], lamp: ["#26211F", "#FFE45C"],
    "bus-win": ["#BFE8FF", "#FFD23F"], "bus-wino": ["#BFE8FF", "#FFD23F"],
    win: ["#9A5A2E", "#FFD23F"], wino: ["#9A5A2E", "#5A4478"],
  };
  // the London Eye, far left
  let eye = `<g><path class="${p}-eye" d="M150 246L180 140L210 246h-8L180 160L158 246z"/><circle cx="180" cy="140" r="92" fill="none" class="${p}-eye-s" stroke-width="3"/><circle cx="180" cy="140" r="86" fill="none" class="${p}-eye-s" stroke-width="1.2"/>`;
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; eye += `<path d="M180 140L${f(180 + Math.cos(a) * 86)} ${f(140 + Math.sin(a) * 86)}" class="${p}-eye-s" stroke-width=".8"/>`; }
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; eye += `<ellipse class="${p}-pod" cx="${f(180 + Math.cos(a) * 92)}" cy="${f(140 + Math.sin(a) * 92)}" rx="4.5" ry="3.2"/>`; }
  eye += `<circle class="${p}-eye" cx="180" cy="140" r="6"/></g>`;

  // Westminster Bridge with lamps, and the bus driving across
  let bridge = `<rect class="${p}-deck" x="-10" y="228" width="560" height="10"/>`;
  for (let i = 0; i < 5; i++) bridge += `<path class="${p}-arch" d="M${-10 + i * 112} 238h112v18h-8a48 14 0 0 0 -96 0h-8z"/>`;
  for (let x = 0; x < 550; x += 6) bridge += `<rect class="${p}-deck" x="${x}" y="220" width="2" height="8"/>`;
  bridge += `<rect class="${p}-deck" x="-10" y="218" width="560" height="3"/>`;
  for (const x of [40, 180, 320, 460]) bridge += `<rect class="${p}-lamp" x="${x - 1}" y="196" width="2" height="24" style="fill:#2E2C33"/><circle class="nt" cx="${x}" cy="194" r="12" fill="url(#${p}-glow)"/><circle class="${p}-lamp" cx="${x}" cy="194" r="3.5"/>`;
  const bus = `<g class="${p}-drive"><g transform="translate(240 0)"><rect class="${p}-bus" x="0" y="180" width="92" height="44" rx="6"/>${windows(`${p}-bus`, 6, 186, 6, 1, 11, 10, 14, 0, 51, 1, 2)}${windows(`${p}-bus`, 20, 202, 5, 1, 11, 10, 14, 0, 52, 1, 2)}<rect class="${p}-tyre" x="4" y="202" width="11" height="22" rx="1"/><rect x="0" y="198" width="92" height="2.5" fill="#F3E3B0" opacity=".9"/><circle class="${p}-tyre" cx="20" cy="225" r="6.5"/><circle class="${p}-tyre" cx="74" cy="225" r="6.5"/></g></g>`;

  // Elizabeth Tower at x = 620
  const C = 620;
  let bb = `<ellipse class="nt" cx="${C}" cy="110" rx="70" ry="120" fill="url(#${p}-glow)" opacity=".5"/>`;
  bb += `<rect class="${p}-stone" x="${C - 22}" y="118" width="44" height="128"/>`;
  for (let i = 0; i < 5; i++) bb += `<rect class="${p}-stone2" x="${C - 19 + i * 9}" y="124" width="2" height="118"/>`;
  bb += `<rect class="${p}-stone2" x="${C - 24}" y="160" width="48" height="3"/><rect class="${p}-stone2" x="${C - 24}" y="200" width="48" height="3"/>`;
  bb += `<rect class="${p}-stone" x="${C - 28}" y="70" width="56" height="50"/><rect class="${p}-stone2" x="${C - 30}" y="116" width="60" height="4"/><rect class="${p}-stone2" x="${C - 30}" y="68" width="60" height="4"/>`;
  bb += `<circle class="${p}-gold" cx="${C}" cy="94" r="21"/><circle class="${p}-face" cx="${C}" cy="94" r="18"/>`;
  for (let i = 0; i < 12; i++) bb += `<rect class="${p}-hand" x="${C - 0.8}" y="78" width="1.6" height="3.5" transform="rotate(${i * 30} ${C} 94)"/>`;
  bb += `<path class="${p}-hand" d="M${C - 1.2} 94V82h2.4V94zM${C} 92.8l9 2.6-.7 2.3-9-2.6z"/><circle class="${p}-hand" cx="${C}" cy="94" r="2"/>`;
  bb += `<rect class="${p}-stone" x="${C - 24}" y="46" width="48" height="24"/>`;
  for (const ax of [C - 18, C - 6, C + 6]) bb += `<path class="${p}-slate" d="${arch(ax, 68, 10, 50)}"/>`;
  bb += `<path class="${p}-slate" d="M${C - 26} 48L${C} 8L${C + 26} 48Z"/><path class="${p}-gold" d="M${C - 26} 48h52v-3h-52zM${C - 1.5} 10h3v-8h-3z"/>`;
  bb += `<path class="${p}-slate" d="M${C - 28} 48l2-20 2 20zM${C + 24} 48l2-20 2 20z"/>`;
  // the Palace of Westminster, with its row of pinnacles and Victoria Tower
  let pal = `<rect class="${p}-stone" x="${C + 22}" y="150" width="${1120 - C - 22}" height="96"/>`;
  for (let x = C + 30; x < 1110; x += 18) pal += `<path class="${p}-stone" d="M${x - 3} 151l3 -16 3 16z"/><rect class="${p}-stone2" x="${x - 1}" y="156" width="2" height="88"/>`;
  pal += windows(p, C + 36, 164, 27, 3, 6, 14, 17.5, 26, 61, 0.55, 3);
  pal += `<rect class="${p}-stone2" x="${C + 22}" y="150" width="${1120 - C - 22}" height="4"/>`;
  pal += `<rect class="${p}-stone" x="866" y="118" width="20" height="34"/><path class="${p}-slate" d="M864 120L876 80L888 120Z"/>`;
  pal += `<rect class="${p}-stone" x="1084" y="78" width="70" height="168"/>${windows(p, 1092, 92, 4, 6, 8, 18, 15, 24, 62, 0.5, 3)}`;
  pal += `<rect class="${p}-stone2" x="1082" y="74" width="74" height="5"/>${[1084, 1100, 1116, 1132, 1148].map((x) => `<path class="${p}-stone" d="M${x} 75l3 -14 3 14z"/>`).join("")}`;
  pal += `<rect class="${p}-slate" x="1118" y="34" width="2" height="40"/><g transform="translate(1120 36)"><rect width="26" height="16" fill="#23408E"/><path d="M0 0L26 16M26 0L0 16" stroke="#FFF" stroke-width="3.5"/><path d="M0 0L26 16M26 0L0 16" stroke="#C8102E" stroke-width="1.2"/><path d="M13 0V16M0 8H26" stroke="#FFF" stroke-width="5"/><path d="M13 0V16M0 8H26" stroke="#C8102E" stroke-width="3"/></g>`;

  const drive = `<style>@keyframes ld-drive{0%{transform:translateX(-380px);opacity:0}8%{opacity:1}86%{opacity:1}100%{transform:translateX(240px);opacity:0}}.sc .ld-drive{animation:ld-drive 24s linear infinite}</style>`;
  const body = `${drive}${SKY(p)}${sun(1000, 60)}${moon(1000, 54, 51)}${clouds([[300, 56, 0.85], [760, 36, 0.75], [1150, 90, 0.7]])}
<path class="${p}-far" d="M280 246V196h30v-18h40v26h36v-12h30v54zM1150 246v-60h30v60z"/>${eye}${water(p, 244, 0, W, 13)}${pal}${bb}${bridge}${bus}`;
  return svg(p, colors, body, mascot(p, "london", 516, 229));
}

export const ART = { hanoi, hoian, paris, newyork, london };
export function sceneSvg(id) {
  return (ART[id] || ART.hanoi)();
}
