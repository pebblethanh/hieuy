/* Real searches and what should come first. If a change to src/lib/search.js breaks one of
   these, the ranking got worse for something people actually type. */
import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { search, searchPlus, slips } from "../src/lib/search.js";

const PH = data.entries;
const top = (q, n = 3) => searchPlus(PH, q).hits.slice(0, n).map((p) => p.en);

// [query, an entry that must be in the top 3 (or first, with "!")]
const CASES = [
  ["không gấp đâu", "!No rush."], ["can loi", "!I'm speechless."], ["bận quá", "!I'm swamped today."],
  ["met qua", "!I'm beat."], ["mệt quá", "I'm beat."], ["tôi đang mệt", "I'm beat."],
  ["đang buồn", "!bummed"], ["chán quá", "!I'm so bored."], ["đói bụng", "hangry"],
  ["an com chua", "!Have you eaten yet?"], ["cam on nhieu", "I really appreciate it."],
  ["xin lỗi vì đến muộn", "!Sorry I'm late."], ["xin loi vi den muon", "!Sorry I'm late."],
  ["toi bi lac duong", "I'm lost."], ["chuc mung sinh nhat", "!Happy birthday!"], ["chuc mung sinh nh", "!Happy birthday!"],
  ["lâu rồi không gặp", "!Long time no see!"], ["hẹn gặp lại", "Catch you later."], ["giỏi quá", "You nailed it."],
  ["dễ thương quá", "Aw, that's so cute!"], ["không sao đâu", "!No worries."], ["để mình nghĩ đã", "Let me think about it."],
  ["sorry im late", "!Sorry I'm late."], ["sorry for being late", "Sorry I'm late."], ["how are you", "!How are you holding up?"],
  ["long time no see", "!Long time no see!"], ["make a decision", "!make a decision"], ["borrow", "borrow vs lend"],
  ["quyết định", "make a decision"], ["toang", "!We're screwed."], ["khum hiểu", "I'm not sure I follow."],
  ["hóng", "!Spill the tea."], ["tiếng lóng", "Is that slang?"],
];

describe("search quality: real queries", () => {
  for (const [q, want] of CASES) {
    it(q, () => {
      const r = top(q);
      if (want.startsWith("!")) expect(r[0]).toBe(want.slice(1));
      else expect(r).toContain(want);
    });
  }
});

describe("search quality: typos", () => {
  it("fixes a slip and says so", () => {
    for (const [q, fixed, first] of [
      ["khong gpa", "khong gap", "No rush."], ["khôngg gấp", "không gấp", "No rush."], ["spechless", "speechless", "I'm speechless."],
      ["thnaks", "thanks", "Thanks a bunch."], ["cảm ơnn", "cảm ơn", "Thanks a bunch."],
    ]) {
      const r = searchPlus(PH, q);
      expect(r.fixed, q).toBe(fixed);
      expect(r.hits.slice(0, 3).map((p) => p.en), q).toContain(first);
    }
  });
  it("leaves real words alone, and gives up on nonsense", () => {
    expect(searchPlus(PH, "khong gap").fixed).toBeNull();
    const r = searchPlus(PH, "qwrtyx");
    expect([r.hits.length, r.fixed]).toEqual([0, null]);
  });
  it("counts letters swapped as one slip", () => {
    expect(slips("gpa", "gap")).toBe(1);
    expect(slips("thnaks", "thanks")).toBe(1);
    expect(slips("abc", "xyz", 2)).toBe(3);
  });
  it("offers near misses when nothing matches every word", () => {
    const r = searchPlus(PH, "zzzz cam on");
    expect(r.hits).toEqual([]);
    expect(r.near.map((p) => p.en)).toContain("Thanks so much!");
  });
});

describe("search quality: precision", () => {
  it("matches the start of words, never the middle", () => {
    // "qua" (quá) must not pull in every word that merely contains it, like "quan".
    expect(search(PH, "met qua").length).toBeLessThan(40);
  });
  it("keeps example-only matches out when there are real ones", () => {
    const r = searchPlus(PH, "how are you");
    expect(r.scores.every((s) => s >= 20)).toBe(true);
  });
  it("still needs the words that carry the meaning", () => {
    expect(search(PH, "xyzzy cam on")).toEqual([]);
  });
});
