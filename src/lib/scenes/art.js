/* The welcome-page scenes, drawn as flat cartoon SVG (1200 × 300). Each scene has a day look and a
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
@media (prefers-reduced-motion:reduce){.sc *{animation:none!important}}`;

function palette(p, colors) {
  // colors: { name: [day, night] } → .p-name{fill:day} and the dark version. Names ending in "-s" are strokes.
  return Object.entries(colors).map(([k, [d, n]]) => {
    const prop = k.endsWith("-s") ? "stroke" : k.startsWith("sk") ? "stop-color" : "fill";
    return `.sc .${p}-${k}{${prop}:${d}}:root[data-theme="dark"] .sc .${p}-${k}{${prop}:${n}}`;
  }).join("");
}

function skyDefs(p, top, bottom) {
  return `<linearGradient id="${p}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="${p}-sk1"/><stop offset="1" class="${p}-sk2"/></linearGradient>
<radialGradient id="${p}-glow"><stop offset="0" stop-color="#FFD66B" stop-opacity=".75"/><stop offset="1" stop-color="#FFD66B" stop-opacity="0"/></radialGradient>`;
}
const SKY = (p) => `<rect width="${W}" height="${H}" fill="url(#${p}-sky)"/>`;

function sun(x, y) {
  return `<g class="dy"><circle cx="${x}" cy="${y}" r="34" fill="#FBE7A1" opacity=".55"/><circle cx="${x}" cy="${y}" r="22" fill="#F7CF55"/></g>`;
}
function moon(x, y, seed, n = 46, yMax = 150) {
  const r = rng(seed);
  let s = "";
  for (let i = 0; i < n; i++) {
    const sx = f(r() * W), sy = f(6 + r() * yMax), sr = f(0.7 + r() * 1.3);
    if (Math.hypot(sx - x, sy - y) < 40) continue;
    s += `<circle class="star" cx="${sx}" cy="${sy}" r="${sr}" fill="#FFF7DA" style="animation-delay:${f(r() * 3.4)}s"/>`;
  }
  return `<g class="nt">${s}<circle cx="${x}" cy="${y}" r="36" fill="#F4EDCF" opacity=".12"/><circle cx="${x}" cy="${y}" r="17" fill="#F4EDCF"/><circle cx="${x - 5}" cy="${y - 4}" r="3.5" fill="#E2D9B6"/><circle cx="${x + 6}" cy="${y + 5}" r="2.5" fill="#E2D9B6"/></g>`;
}
function cloud(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#FFFFFF" opacity=".92"><circle cx="0" cy="0" r="16"/><circle cx="20" cy="-8" r="20"/><circle cx="42" cy="0" r="15"/><rect x="0" y="0" width="42" height="15" rx="7"/></g>`;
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
function mascot(id, x, y, w = 72) {
  const h = (w * 176) / 130;
  return hoiInScene(id).replace("<svg ", `<svg x="${f(x - w * 0.48)}" y="${f(y - h * 0.955)}" width="${w}" height="${f(h)}" `);
}

function svg(p, colors, body) {
  return `<svg class="sc ${p}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><style>${BASE}${palette(p, colors)}</style><defs>${skyDefs(p)}</defs>${body}</svg>`;
}

/* ============ Hà Nội: St. Joseph's Cathedral, Hoàn Kiếm Lake with Tháp Rùa and the red Thê Húc bridge ============ */
function hanoi() {
  const p = "hn";
  const colors = {
    sk1: ["#9FD8EE", "#0B1230"], sk2: ["#F7EFD8", "#2C3567"],
    far: ["#C7DADB", "#1D2647"], road: ["#D8CCB2", "#2B3043"], plaza: ["#E9E0CB", "#373D52"],
    water: ["#78BDBD", "#132E44"], shim: ["#B3E2DE", "#3A6C8C"],
    tree: ["#4E9A62", "#1D3B33"], tree2: ["#3E8653", "#16302A"], trunk: ["#7A5A3E", "#2A2522"],
    stone: ["#B2ACA1", "#545A6C"], stone2: ["#958F84", "#444859"], streak: ["#6E685F", "#2E3140"],
    open: ["#4C4741", "#F2BA4F"], rose: ["#6E83AC", "#F7C653"],
    tr: ["#E4CC8D", "#E6B755"], tr2: ["#C9AE6E", "#B98C34"], tropen: ["#5A503E", "#8A5A1E"], trroof: ["#7D6A4C", "#5A4426"], isle: ["#5E9E5E", "#1F3A2F"],
    red: ["#D3432F", "#B8392B"], "redl-s": ["#D3432F", "#B8392B"], bulb: ["#D3432F", "#FFD46B"],
    h1: ["#F1C85F", "#6B5A32"], h2: ["#EAA6A2", "#674A4E"], h3: ["#9FD3C1", "#3D5D56"], h4: ["#9CB9DF", "#3E4E6D"], h5: ["#EFE2C4", "#5D564A"],
    trim: ["#FFFFFF", "#8A8DA0"], tank: ["#D7DDE2", "#6F7686"],
    win: ["#8FB7CB", "#FFD46B"], wino: ["#8FB7CB", "#262C46"],
    "wire-s": ["#3C3C3C", "#0A0C14"], dark: ["#3B3631", "#15161D"],
  };
  const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect class="${p}-trunk" x="-4" y="0" width="8" height="44"/><circle class="${p}-tree2" cx="-20" cy="2" r="24"/><circle class="${p}-tree" cx="4" cy="-14" r="30"/><circle class="${p}-tree2" cx="24" cy="4" r="22"/><circle class="${p}-tree" cx="-8" cy="10" r="20"/></g>`;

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
  return svg(p, colors, body + mascot("hanoi", 376, 296));
}


/* ============ Hội An: yellow shophouses, Chùa Cầu (the covered bridge), lanterns over the river ============ */
function hoian() {
  const p = "ha";
  const colors = {
    sk1: ["#A7DCEB", "#0D1030"], sk2: ["#FBEFD2", "#3A2E5A"],
    far: ["#CFE0D6", "#1E2346"], wall: ["#F2C94C", "#7A5F2A"], wall2: ["#E5B53A", "#69501F"], roof: ["#9A4E31", "#4A2A22"], roof2: ["#7E3D26", "#3A211B"],
    shut: ["#3F7F7C", "#25403F"], door: ["#7A4A2A", "#3B271B"], street: ["#E4D3AE", "#3A3346"],
    water: ["#5FAAA2", "#122840"], shim: ["#9FD6CC", "#F2C35A"],
    br: ["#C7826A", "#5B3A33"], br2: ["#A9634D", "#47302B"], brroof: ["#7E3D26", "#3A211B"], plant: ["#5C9E58", "#203A2C"], pink: ["#E9579A", "#8E3A64"],
    boat: ["#6B4A30", "#2E221B"], boat2: ["#8D6440", "#3E2E22"],
    win: ["#3F7F7C", "#FFCF66"], wino: ["#3F7F7C", "#2E2A3A"], "string-s": ["#5A4A3A", "#1A1720"],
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

  const body = `${SKY(p)}${sun(150, 64)}${moon(150, 58, 21)}${clouds([[360, 54, 0.9], [760, 40, 0.75], [1010, 64, 1]])}
<path class="${p}-far" d="M0 140h80v-12h60v20h80v-8h70v22h90v-14h60v30h80v-10h120v-16h70v18h90v-12h80v24h90v-10h120v40H0z" opacity=".7"/>
${left}${right}${flowers(250, 150, 4)}${flowers(980, 160, 8)}
<rect class="${p}-street" x="0" y="232" width="1200" height="10"/>${water(p, 240, 0, W, 5)}${br}${boat}${floaters}
${garland(-20, 96, 420, 112, 48, 9, 3)}${garland(780, 104, 1220, 92, 52, 9, 7)}${garland(100, 76, 430, 70, 36, 6, 12)}${garland(800, 70, 1130, 78, 36, 6, 15)}`;
  return svg(p, colors, body + mascot("hoian", 450, 240));
}

/* ============ Paris: the Eiffel Tower over the Champ de Mars, Haussmann buildings and a café ============ */
function paris() {
  const p = "pa";
  const colors = {
    sk1: ["#A9D6F0", "#0B1029"], sk2: ["#FBEADF", "#2E2A5C"],
    far: ["#D3DDE6", "#1D2344"], stone: ["#EEE3CC", "#4B4858"], stone2: ["#DCCDAE", "#3E3B4B"], roof: ["#7D8DA2", "#2A3044"], roof2: ["#66768C", "#222838"],
    chim: ["#C9A585", "#4A3D3A"], iron: ["#2E2C33", "#15151C"],
    tower: ["#9C7650", "#E9B43F"], tower2: ["#7B5A39", "#B57F20"], "lat-s": ["#6F5034", "#C08A26"],
    lawn: ["#8DC47A", "#1F3B2E"], lawn2: ["#7DB46B", "#1A3328"], path: ["#E6D7B4", "#3A3848"], street: ["#D9CDB8", "#2D2E3E"],
    tree: ["#6FA857", "#1E3A2C"], tree2: ["#5E9749", "#183126"], trunk: ["#7A5A3E", "#2A2522"],
    awn: ["#D8433A", "#8E2C28"], lamp: ["#2E2C33", "#FFD66B"],
    win: ["#9CBCD3", "#FFD46B"], wino: ["#9CBCD3", "#262B45"],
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
  const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect class="${p}-trunk" x="-3" y="0" width="6" height="40"/><circle class="${p}-tree2" cx="-14" cy="0" r="18"/><circle class="${p}-tree" cx="4" cy="-10" r="22"/><circle class="${p}-tree2" cx="18" cy="4" r="16"/></g>`;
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
  return svg(p, colors, body + mascot("paris", 384, 296));
}

/* ============ New York: the Statue of Liberty in the harbour, Manhattan and the Brooklyn Bridge behind ============ */
function newyork() {
  const p = "ny";
  const colors = {
    sk1: ["#9FD0F0", "#090F2A"], sk2: ["#FCEBD6", "#2A2F62"],
    far: ["#C3D3E2", "#1A2244"], b1: ["#9FB4C9", "#222A4C"], b2: ["#8AA2BA", "#1D2443"], b3: ["#B4C4D4", "#283157"],
    water: ["#5C9CC6", "#0E2238"], shim: ["#A9D3EE", "#F2C35A"],
    isle: ["#7DB16A", "#1E3A2E"], fort: ["#C9B892", "#4D4740"], ped: ["#D9C79F", "#6A6152"], ped2: ["#BFAD86", "#575043"],
    cu: ["#6DB4A0", "#86CDB8"], cu2: ["#4F9584", "#5FA693"], "fold-s": ["#4F9584", "#5FA693"], flame: ["#F2B93B", "#FFD34D"],
    "cable-s": ["#7F93A8", "#3A4570"], bridge: ["#8C9AAA", "#2F3756"], ferry: ["#F08A24", "#C66A16"], white: ["#FFFFFF", "#C9CCD8"],
    win: ["#C9D9E6", "#FFD46B"], wino: ["#C9D9E6", "#283055"],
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
  return svg(p, colors, body + mascot("newyork", 664, 240));
}

/* ============ London: Big Ben and the Houses of Parliament on the Thames, a red bus, the London Eye ============ */
function london() {
  const p = "ld";
  const colors = {
    sk1: ["#B5D7EC", "#0B0F28"], sk2: ["#F6EEE2", "#2D2B58"],
    far: ["#CCD8E0", "#1C2244"], eye: ["#B9C8D4", "#3A4677"], "eye-s": ["#B9C8D4", "#46528A"], pod: ["#DDE6EC", "#A9BCFF"],
    stone: ["#DCC58F", "#C29A4E"], stone2: ["#C4AA70", "#9C7738"], slate: ["#45525E", "#1F2633"], gold: ["#C9A23A", "#E8BE4A"],
    face: ["#F7F0DA", "#FFF0B0"], hand: ["#2B2B30", "#3A2A10"],
    water: ["#6A9DB4", "#10253A"], shim: ["#ABD3E3", "#F2C35A"], deck: ["#5E8F6A", "#2A4436"], arch: ["#A9A08E", "#3A3A48"],
    bus: ["#D93A2C", "#B5302A"], tyre: ["#222226", "#0E0E12"], lamp: ["#2E2C33", "#FFD66B"],
    win: ["#9FC2D6", "#FFD46B"], wino: ["#9FC2D6", "#3B3B52"],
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
  const bus = `<g class="${p}-drive"><g transform="translate(240 0)"><rect class="${p}-bus" x="0" y="180" width="92" height="44" rx="6"/>${windows(p, 6, 186, 6, 1, 11, 10, 14, 0, 51, 1, 2)}${windows(p, 20, 202, 5, 1, 11, 10, 14, 0, 52, 1, 2)}<rect class="${p}-tyre" x="4" y="202" width="11" height="22" rx="1"/><rect x="0" y="198" width="92" height="2.5" fill="#F3E3B0" opacity=".9"/><circle class="${p}-tyre" cx="20" cy="225" r="6.5"/><circle class="${p}-tyre" cx="74" cy="225" r="6.5"/></g></g>`;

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
  return svg(p, colors, body + mascot("london", 516, 229));
}

export const ART = { hanoi, hoian, paris, newyork, london };
export function sceneSvg(id) {
  return (ART[id] || ART.hanoi)();
}
