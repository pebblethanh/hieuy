/* Collections (Bộ sưu tập): idioms, collocations, slang and the rest, beside the 26 topics and the
   phrasal verbs. See docs/collections-plan.md.

   An entry is in a collection when its `cols` (column `cols`) names it as "<collection>/<group>",
   e.g. "thanhngu/de". A topic phrase can be in a collection too ("Fair enough." stays in its
   topic and is also in Cụm diễn đạt). Items that fit no topic are stored in a hidden category
   with the collection's id (like `dongtu` for phrasal verbs), which never shows on Chủ đề.

   Shapes:
     phrase   an ordinary entry (headword, meaning, note, examples)
     ladder   a set of words from weak to strong: items [{ w, ipa, vi, lvl 1–5, r?, note, ex }]
     family   one word in its forms:               items [{ w, pos, ipa, vi, ex }]
     compare  words people mix up:                 items [{ w, ipa, vi, rule, ex }]
   Any entry may also have `mistakes`: [[wrong, right, why], ...], shown as ✗ / ✓. */
import { esc, fold } from "./text.js";

export const COLLECTIONS = [
  {
    id: "thanhngu", slug: "thanh-ngu", name: "Thành ngữ", en: "Idioms", label: "Thành ngữ", shape: "phrase", kw: ["thanh ngu", "tuc ngu", "idiom", "idioms"],
    intro: "Những câu nói không hiểu theo từng chữ được, như break the ice hay a piece of cake. Mỗi câu có nghĩa thật, thành ngữ Việt tương đương nếu có, và lúc nên dùng.",
    groups: [["de", "Dễ, khó, cố gắng"], ["tien", "Tiền bạc, công việc"], ["nguoi", "Tính cách, cảm xúc"], ["thoi", "Thời gian, cơ hội"], ["noi", "Nói chuyện, bí mật"], ["quanhe", "Quan hệ, ứng xử"], ["suckhoe", "Sức khỏe, trạng thái"]],
  },
  {
    id: "kethop", layout: "grid", slug: "tu-di-cung-nhau", name: "Từ đi cùng nhau", en: "Collocations", label: "Kết hợp từ", shape: "phrase", kw: ["tu di cung nhau", "ket hop tu", "collocation", "collocations"],
    intro: "Những từ người bản xứ hay ghép với nhau: make a decision chứ không phải do a decision. Học theo cụm để khỏi dịch từng chữ từ tiếng Việt.",
    groups: [["make", "Đi với make"], ["do", "Đi với do"], ["take", "Đi với take"], ["have", "Đi với have, get"], ["dong", "Động từ + danh từ khác"], ["tinh", "Tính từ + danh từ"], ["trang", "Trạng từ + tính từ"]],
  },
  {
    id: "tienglong", layout: "grid", slug: "tieng-long", name: "Tiếng lóng", en: "Slang", label: "Tiếng lóng", shape: "phrase", kw: ["tieng long", "slang", "gen z", "genz"],
    intro: "Từ lóng người trẻ dùng trên mạng và ngoài đời. Mỗi từ có ai hay nói, thân mật tới đâu, và khi nào nên tránh.",
    groups: [["khen", "Khen, chê, đánh giá"], ["camxuc", "Cảm xúc, thái độ"], ["ban", "Bạn bè, hẹn hò"], ["mang", "Trên mạng, drama"], ["noi", "Nói chuyện hằng ngày"]],
  },
  {
    id: "dongnghia", slug: "cach-noi-thay-the", name: "Cách nói thay thế", en: "Synonyms & alternatives", label: "Cách nói thay thế", shape: "ladder", kw: ["dong nghia", "cach noi thay the", "synonym", "synonyms", "tu dong nghia"],
    intro: "Những từ gần nghĩa, xếp từ nhẹ tới mạnh hoặc từ thân mật tới trang trọng, kèm chỗ khác nhau giữa chúng. Để bạn không nói mãi một chữ very.",
    groups: [["camxuc", "Cảm xúc"], ["mucdo", "Mức độ, kích cỡ"], ["ykien", "Nói, nghĩ, ý kiến"], ["danhgia", "Khen, chê"], ["hanhdong", "Hành động hằng ngày"]],
  },
  {
    id: "bieudat", slug: "cum-dien-dat", name: "Cụm diễn đạt", en: "Expressions", label: "Cụm diễn đạt", shape: "phrase", kw: ["cum dien dat", "expression", "expressions"],
    intro: "Những câu ngắn người ta nói suốt trong lúc trò chuyện: Fair enough, It depends, No wonder. Không phải thành ngữ, nhưng nói đúng lúc là nghe rất tự nhiên.",
    groups: [["dong", "Đồng tình, công nhận"], ["tuy", "Tùy, phân vân, phản bác"], ["hieu", "Hiểu ra, thì ra"], ["nghe", "Lắng nghe, mời nói"], ["choqua", "Cho qua, kết lại"]],
  },
  {
    id: "tunoi", layout: "grid", slug: "tu-noi-hoi-thoai", name: "Từ nối hội thoại", en: "Discourse markers", label: "Từ nối", shape: "phrase", kw: ["tu noi", "discourse marker", "discourse markers", "linking words"],
    intro: "Những từ giúp câu chuyện trôi: mở đầu, thêm ý, chuyển ý, phản bác nhẹ và kết lại. Actually, by the way, anyway, to be honest…",
    groups: [["mo", "Mở đầu"], ["them", "Thêm ý"], ["chuyen", "Chuyển ý"], ["doilap", "Đối lập, nhượng bộ"], ["giai", "Giải thích, nói rõ"], ["giu", "Ngập ngừng, giữ lượt"], ["ket", "Tóm lại, kết thúc"]],
  },
  {
    id: "tuongthanh", layout: "grid", slug: "tu-tuong-thanh", name: "Từ tượng thanh", en: "Onomatopoeia", label: "Tượng thanh", shape: "phrase", kw: ["tuong thanh", "onomatopoeia", "am thanh", "sound words"],
    intro: "Những từ mô phỏng âm thanh: buzz, splash, crunch… Nhiều từ còn dùng như động từ, gặp hoài trong truyện, phim và tin nhắn.",
    groups: [["nuoc", "Nước"], ["vacham", "Va chạm, đổ vỡ"], ["dongvat", "Động vật"], ["may", "Máy móc, xe cộ"], ["nguoi", "Con người"], ["tunhien", "Gió, lửa, thiên nhiên"]],
  },
  {
    id: "hotu", slug: "ho-tu", name: "Họ từ", en: "Word families", label: "Họ từ", shape: "family", kw: ["ho tu", "word family", "word families", "loai tu"],
    intro: "Một từ và các dạng của nó: động từ, danh từ, tính từ, trạng từ. Biết một từ là mở được cả họ.",
    groups: [["dong", "Gốc là động từ"], ["tinh", "Gốc là tính từ"], ["danh", "Gốc là danh từ"]],
  },
  {
    id: "denham", slug: "tu-de-nham", name: "Từ dễ nhầm", en: "Commonly confused words", label: "Từ dễ nhầm", shape: "compare", kw: ["de nham", "tu de nham", "confused words", "commonly confused", "phan biet"],
    intro: "Những cặp từ người Việt hay dùng lẫn: say và tell, borrow và lend, fun và funny. Mỗi cặp có quy tắc một dòng, ví dụ đặt cạnh nhau và lỗi hay gặp.",
    groups: [["dong", "Động từ"], ["nghia", "Nghĩa gần nhau"], ["dung", "Cách dùng khác nhau"], ["viet", "Viết hoặc đọc gần giống"]],
  },
  {
    id: "cautruc", slug: "cau-truc-dien-dat", name: "Cấu trúc diễn đạt", en: "Idiomatic patterns", label: "Cấu trúc", shape: "phrase", kw: ["cau truc", "mau cau", "pattern", "patterns", "grammar"],
    intro: "Những khung câu có chỗ trống để bạn tự điền: There's no point in + V-ing, The more…, the more… Học một khung, nói được trăm câu.",
    groups: [["ykien", "Nêu ý kiến"], ["giai", "Giải thích, nói rõ"], ["sosanh", "So sánh, mức độ"], ["camxuc", "Cảm xúc, thói quen"], ["khuyen", "Khuyên, đề nghị"], ["gia", "Giả định, tiếc nuối"]],
  },
];

export const COL_URL = "/bo-suu-tap";

/** Collections a search box query is asking for ("thanh ngu", "idioms", "tu de nham"…), so the
    results can offer the collection itself. Matches the name, the English name or a keyword:
    the query starts one of them (3+ letters), or contains one of them whole. */
export function findCols(query) {
  const q = fold(query).replace(/\s+/g, " ").trim();
  if (q.length < 3) return [];
  return COLLECTIONS.filter((c) =>
    [c.name, c.en, c.label, ...(c.kw || [])].map(fold).some((k) => k.startsWith(q) || (k.length >= 4 && ` ${q} `.includes(` ${k} `))),
  );
}
export const POS = { v: "động từ", n: "danh từ", adj: "tính từ", adv: "trạng từ" };
const BY_ID = new Map(COLLECTIONS.map((c) => [c.id, c]));

export const colById = (id) => BY_ID.get(id);
export const colUrl = (c) => `${COL_URL}/${c.slug}`;
/** Is this category id a collection's hidden home (not a topic)? */
export const isColHome = (catId) => BY_ID.has(catId);
export const groupName = (c, g) => (c.groups.find(([id]) => id === g) || [])[1] || null;

/** "thanhngu/de" → ["thanhngu", "de"] when both exist, else null. */
export function parseCol(s) {
  const [c, g, extra] = String(s).split("/");
  const col = BY_ID.get(c);
  return col && extra == null && col.groups.some(([id]) => id === g) ? [c, g] : null;
}
/** The collections an entry is in, as [{ col, g }], in collection order. Unknown tags are ignored. */
export function colsOf(p) {
  const out = (p.cols || []).map(parseCol).filter(Boolean).map(([c, g]) => ({ col: BY_ID.get(c), g }));
  return out.sort((a, b) => COLLECTIONS.indexOf(a.col) - COLLECTIONS.indexOf(b.col));
}
/** The entries of one collection, from a list (any order), in the given list's order. */
export const inCol = (id, list) => list.filter((p) => colsOf(p).some((x) => x.col.id === id));

/** A collection's entries in its groups, in group order; each entry under its first group there. */
export function groupByCol(c, list) {
  const groups = c.groups.map(([id, name]) => ({ id, name, items: [] }));
  for (const p of list) {
    const tag = colsOf(p).find((x) => x.col.id === c.id);
    const g = tag && groups.find((x) => x.id === tag.g);
    if (g) g.items.push(p);
  }
  return groups.filter((g) => g.items.length);
}

/* ---------- patterns with slots: "There's no point in [V-ing]" ---------- */
export const hasSlots = (s) => /\[[^\]]+\]/.test(String(s));
/** The text with its slots as <i class="slot">…</i>, everything escaped. */
export function slotHtml(s) {
  return String(s).split(/(\[[^\]]+\])/).map((x) => (/^\[.+\]$/.test(x) ? `<i class="slot">${esc(x.slice(1, -1))}</i>` : esc(x))).join("");
}
/** The pattern as plain text: "There's no point in V-ing". */
export const slotPlain = (s) => String(s).replace(/\[([^\]]+)\]/g, "$1");

/** What the play button next to the headword reads, or null when there is nothing to read
    (a pattern with slots). A set reads its words: "happy, glad, delighted, thrilled". */
export function sayText(p) {
  if (Array.isArray(p.items) && p.items.length) return p.items.map((x) => x.w).join(", ");
  return hasSlots(p.en) ? null : p.en;
}
