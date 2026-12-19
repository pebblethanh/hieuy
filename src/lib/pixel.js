/* The welcome cartoon's two actors, drawn in chunky pixels: Hỏi, a green question mark, and Ý,
   a yellow speech bubble wearing the logo's accent. Flat colour, no outlines, like an old game
   sprite. Each drawing is a grid of letters (one per pixel, "." = empty) turned into SVG rects,
   one rect per run of the same colour in a row. The parts that move (eyes, mouth, legs) are
   separate layers; global.css shows one frame of each at a time and moves them in whole pixels. */

const U = 8; // one sprite pixel, in viewBox units

/** Rects for a grid, one per run of the same letter in a row; `u` is the pixel size. */
function rects(grid, pal, u = U) {
  let out = "";
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (row[x + w] === c) w++;
      if (pal[c]) out += `<rect class="c-${c}" x="${x * u}" y="${y * u}" width="${w * u}" height="${u}" fill="${pal[c]}"/>`;
      x += w;
    }
  });
  return out;
}

/** A sprite: a shadow, the legs, then the body with each moving part's frames. */
function sprite(cls, { cols, rows, pal, body, parts }) {
  const frames = (part) => Object.entries(parts[part]).map(([k, g]) => `<g class="px-${part} px-${part}-${k}">${rects(g, pal)}</g>`).join("");
  // The legs sit outside the body, so the body can squash down onto them.
  const legs = frames("leg");
  const layers = Object.keys(parts).filter((p) => p !== "leg").map(frames).join("");
  return `<svg class="px ${cls}" viewBox="0 0 ${cols * U} ${rows * U}" shape-rendering="crispEdges" aria-hidden="true">
<rect class="px-shadow" x="${2 * U}" y="${(rows - 1) * U + 2}" width="${(cols - 4) * U}" height="${U - 4}"/>
<g class="px-legs">${legs}</g><g class="px-body">${rects(body, pal)}${layers}</g>
</svg>`;
}

const pad = (cols, n, rows) => [...Array(n).fill(".".repeat(cols)), ...rows];

/* Hỏi: the question mark's curl is its head, the stem its neck, the dot its feet. */
const HOI = {
  cols: 14, rows: 19,
  pal: { G: "#2E8B67", g: "#22694F", L: "#4FAE88", K: "#17201C" },
  body: [
    "...GGGGGGG....",
    "..GLLGGGGGGG..",
    ".GLGGGGGGGGGG.",
    "GGGGGGGGGGGGGG",
    "GGGGGGGGGGGGGG",
    "GGGGGGGGGGGGGG",
    "GGGGg....GGGGG",
    ".gg......GGGGG",
    ".........GGGGg",
    "........GGGGG.",
    "......GGGGGg..",
    ".....GGGGGg...",
    ".....GGGGg....",
    ".....gGGGg....",
  ],
  parts: {
    eye: {
      open: pad(14, 3, ["...KK....KK...", "...KK....KK..."]),
      blink: pad(14, 4, ["...KK....KK..."]),
      joy: pad(14, 3, ["...KK....KK...", "..K..K..K..K.."]),
    },
    mouth: {
      open: pad(14, 5, ["......KK......"]),
    },
    leg: {
      stand: pad(14, 15, [".....GGGG.....", "....GGGGGG....", "....gg..gg...."]),
      hop: pad(14, 15, [".....GGGG.....", "....GGGGGG...."]),
    },
  },
};

/* Ý: a round speech bubble with its tail at the bottom left and the logo's red accent on top. */
const Y = {
  cols: 16, rows: 16,
  pal: { Y: "#E7B832", y: "#C99A1C", L: "#F5D879", R: "#C23F2A", K: "#17201C", P: "#E2774F" },
  body: [
    "..........RR....",
    ".........RR.....",
    "...YYYYYYYYYY...",
    "..YLLYYYYYYYYY..",
    ".YLYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYYY.",
    ".YYYYYYYYYYYYYY.",
    ".yYYYYYYYYYYYYy.",
    ".YyyyyyyyyyyyY..",
    "YY..............",
  ],
  parts: {
    eye: {
      open: pad(16, 5, ["....KK....KK....", "....KK....KK...."]),
      blink: pad(16, 6, ["....KK....KK...."]),
      joy: pad(16, 5, ["....KK....KK....", "...K..K..K..K..."]),
    },
    cheek: { on: pad(16, 8, ["..PP........PP.."]) },
    mouth: {
      shut: pad(16, 8, [".......KK......."]),
      open: pad(16, 8, [".......KK.......", ".......KK......."]),
    },
    leg: {
      stand: pad(16, 12, [".....yy..yy.....", ".....YY..YY.....", "....YYY..YYY...."]),
      hop: pad(16, 12, [".....yy..yy.....", "....YYY..YYY...."]),
    },
  },
};

export const pixelHoi = () => sprite("px-hoi", HOI);
export const pixelY = () => sprite("px-y", Y);

/** A pixel heart that pops over Ý when it answers, and a "?" over Hỏi while it thinks. */
export const PX_HEART = `<svg class="px" viewBox="0 0 28 24" shape-rendering="crispEdges" aria-hidden="true">${rects(
  [".RR.RR.", "RRRRRRR", "RWRRRRR", ".RRRRR.", "..RRR..", "...R..."], { R: "#C23F2A", W: "#FFFFFF" }, 4)}</svg>`;
export const PX_Q = `<svg class="px" viewBox="0 0 20 28" shape-rendering="crispEdges" aria-hidden="true">${rects(
  [".QQQ.", "Q...Q", "....Q", "..QQ.", "..Q..", ".....", "..Q.."], { Q: "#E7B832" }, 4)}</svg>`;
