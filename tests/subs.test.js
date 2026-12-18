import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SUBS, isSub, subName, groupBySub } from "../src/lib/subs.js";
import { isColHome } from "../src/lib/collections.js";

const fx = JSON.parse(readFileSync(new URL("./fixtures/phrases.json", import.meta.url), "utf8"));

describe("subtopics", () => {
  it("knows each topic's subtopics", () => {
    expect(isSub("cafe", "goi")).toBe(true);
    expect(isSub("cafe", "nha")).toBe(false);
    expect(isSub("nope", "goi")).toBe(false);
    expect(subName("cafe", "goi")).toBe("Gọi món, dặn món");
    expect(subName("cafe", "x")).toBe(null);
  });
  it("groups in the listed order and puts unknown ones last as Khác", () => {
    const list = [{ en: "a", s: "an" }, { en: "b", s: "goi" }, { en: "c" }, { en: "d", s: "zzz" }, { en: "e", s: "goi" }];
    const g = groupBySub("cafe", list);
    expect(g.map((x) => x.id)).toEqual(["goi", "an", "khac"]);
    expect(g[0].items.map((x) => x.en)).toEqual(["b", "e"]);
    expect(g[2].items.map((x) => x.en)).toEqual(["c", "d"]);
  });
  it("drops empty groups; a topic without subtopics is one group", () => {
    expect(groupBySub("cafe", []).length).toBe(0);
    expect(groupBySub("dongtu", [{ en: "x" }]).map((x) => x.id)).toEqual(["khac"]);
  });
  it("has unique ids, and every topic phrase in the fixture has a valid subtopic", () => {
    for (const list of Object.values(SUBS)) expect(new Set(list.map(([id]) => id)).size).toBe(list.length);
    // Phrasal verbs and collection items are grouped another way (by verb, by cols).
    const topic = (id) => id !== "dongtu" && !isColHome(id);
    const bad = fx.entries.filter((e) => topic(e.c) && !isSub(e.c, e.s)).map((e) => e.id);
    expect(bad).toEqual([]);
    for (const c of fx.categories) if (topic(c.id)) expect(SUBS[c.id], c.id).toBeTruthy();
  });
});

import { turns } from "../src/lib/text.js";
import { topicIcon, ICON_IDS } from "../src/lib/icons.js";

describe("decorations", () => {
  it("splits a dialogue example into lines, but not a dash inside one sentence", () => {
    expect(turns("Thanks! — Anytime.", "Cảm ơn! — Có gì đâu.")).toEqual([["Thanks!", "Cảm ơn!"], ["Anytime.", "Có gì đâu."]]);
    expect(turns("Quick question — is this due Friday?", "Hỏi nhanh — cái này hạn thứ Sáu hả?")).toBe(null);
    expect(turns("Let's dive in — tell us more.", "Vào chuyện luôn, kể thêm đi.")).toBe(null);
    expect(turns("Hello.", "Chào.")).toBe(null);
  });
  it("has a drawing for every topic, collection and the phrasal verbs", () => {
    for (const c of fx.categories) expect(ICON_IDS, c.id).toContain(c.id);
    expect(topicIcon("cafe")).toMatch(/^<svg [^>]*aria-hidden="true"/);
    expect(topicIcon("nope")).toBe("");
  });
});
