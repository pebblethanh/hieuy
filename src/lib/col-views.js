/* The body of a collection page, one layout per kind of content (src/pages/bo-suu-tap/[slug].astro):
   - list:    phrases in two columns of compact rows (Từ tượng thanh adds a listen button)
   - family:  Họ từ as a table, one family a row: động từ | danh từ | tính từ | trạng từ
   - compare: Từ dễ nhầm as cards, each word with its one-line rule
   - ladder:  Cách nói thay thế as a scale from the mildest word to the strongest
   The group chips above the body are in the page itself; colpage.js marks the group in view. */
import { esc } from "./text.js";
import { entryUrl, hwHtml, SPK } from "./views.js";
import { sayText } from "./collections.js";

export function layoutOf(c) {
  return c.shape === "family" || c.shape === "compare" || c.shape === "ladder" ? c.shape : "list";
}

function listItem(p, c, topicName) {
  const pill = p.c === c.id ? "" : topicName(p.c);
  const say = c.id === "tuongthanh" && sayText(p);
  return `<li${say ? ' class="say"' : ""}><a class="ci" href="${entryUrl(p)}" data-hw="${esc(p.id)}"><span class="hw" lang="en">${hwHtml(p)}</span>` +
    `<span class="mn">${esc(p.vi)}</span>${pill ? `<span class="pill">${esc(pill)}</span>` : ""}</a>` +
    (say ? `<button type="button" class="play xs" data-say="${esc(say)}" aria-label="Nghe: ${esc(say)}">${SPK}</button>` : "") + `</li>`;
}

const POS_COLS = [["v", "Động từ"], ["n", "Danh từ"], ["adj", "Tính từ"], ["adv", "Trạng từ"]];
function familyTable(items) {
  const rows = items.map((p) => {
    const cells = POS_COLS.map(([pos, name]) => {
      const ws = (p.items || []).filter((x) => x.pos === pos);
      return `<td data-pos="${name}">${ws.length ? ws.map((x) => `<span class="fw"><b lang="en">${esc(x.w)}</b><span>${esc(x.vi)}</span></span>`).join("") : '<span class="fw-none" aria-label="không có">–</span>'}</td>`;
    }).join("");
    return `<tr>${cells}<td class="fam-go"><a href="${entryUrl(p)}" data-hw="${esc(p.id)}" aria-label="Xem họ từ ${esc(p.items?.[0]?.w || p.en)}">Xem →</a></td></tr>`;
  }).join("");
  return `<table class="fam"><thead><tr>${POS_COLS.map(([, n]) => `<th scope="col">${n}</th>`).join("")}<th><span class="sr-only">Mở</span></th></tr></thead><tbody>${rows}</tbody></table>`;
}

function compareCard(p) {
  const ws = p.items || [];
  return `<li><a class="cmp" href="${entryUrl(p)}" data-hw="${esc(p.id)}">` +
    `<span class="cmp-h" lang="en">${ws.map((x) => `<b>${esc(x.w)}</b>`).join('<i aria-hidden="true">↔</i>')}</span>` +
    `<span class="cmp-q">${esc(p.vi)}</span>` +
    `<span class="cmp-r">${ws.map((x) => `<span><b lang="en">${esc(x.w)}</b> ${esc(x.rule || x.vi)}</span>`).join("")}</span></a></li>`;
}

function ladderCard(p) {
  const ws = p.items || [];
  return `<li><a class="lad" href="${entryUrl(p)}" data-hw="${esc(p.id)}">` +
    `<span class="lad-q">${esc(p.vi)}</span>` +
    `<span class="lad-ws" lang="en">${ws.map((x) => `<span class="lad-w" style="--lv:${Math.max(1, Math.min(5, x.lvl || 3))}">${esc(x.w)}</span>`).join("")}</span>` +
    `<span class="lad-bar" aria-hidden="true"><span>nhẹ</span><span>mạnh</span></span></a></li>`;
}

/** The sections of a collection page. `topicName(c)`: a topic id's name, for tagged topic phrases. */
export function colBody(c, groups, topicName) {
  const kind = layoutOf(c), many = groups.length > 1;
  const head = (g) => (many ? `<h2 class="sub-h" id="h-${g.id}">${esc(g.name)}<span class="ct">${g.items.length}</span></h2>` : "");
  const sect = (g, inner) => `<section class="subsec" id="${g.id}" data-group${many ? ` aria-labelledby="h-${g.id}"` : ""}>${head(g)}${inner}</section>`;
  if (kind === "family") return groups.map((g) => sect(g, familyTable(g.items))).join("");
  if (kind === "compare") return groups.map((g) => sect(g, `<ul class="cmps">${g.items.map(compareCard).join("")}</ul>`)).join("");
  if (kind === "ladder") return groups.map((g) => sect(g, `<ul class="lads">${g.items.map(ladderCard).join("")}</ul>`)).join("");
  return groups.map((g) => sect(g, `<ul class="col2">${g.items.map((p) => listItem(p, c, topicName)).join("")}</ul>`)).join("");
}
