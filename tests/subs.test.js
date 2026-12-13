import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SUBS, isSub, subName, groupBySub } from "../src/lib/subs.js";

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
    const bad = fx.entries.filter((e) => e.c !== "dongtu" && !isSub(e.c, e.s)).map((e) => e.id);
    expect(bad).toEqual([]);
    for (const c of fx.categories) if (c.id !== "dongtu") expect(SUBS[c.id], c.id).toBeTruthy();
  });
});
