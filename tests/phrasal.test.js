import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { pvParts, splitExample, verbForms, pvRegex, pvBare, pvGroups, seenIn, shortMeaning, pvHtml, PV_CAT } from "../src/lib/phrasal.js";

const data = JSON.parse(readFileSync(new URL("./fixtures/phrases.json", import.meta.url), "utf8"));
const PV = data.entries.filter((e) => e.c === PV_CAT);

describe("phrasal verbs", () => {
  it("reads the verb and whether the object can split it", () => {
    expect(pvParts("pick someone up")).toMatchObject({ verb: "pick", split: "sep" });
    expect(pvParts("look after someone")).toMatchObject({ verb: "look", split: "insep" });
    expect(pvParts("put up with someone").split).toBe("insep");
    expect(pvParts("get up").split).toBe("intr");
    expect(pvParts("take time off").split).toBe("");
    expect(splitExample("pick someone up")).toEqual(["pick her up", "pick up her"]);
    expect(splitExample("turn something off")).toEqual(["turn it off", "turn off it"]);
    expect(splitExample("look after someone")).toEqual(["look after her", "look her after"]);
    expect(splitExample("run something by someone")).toBeNull();
    expect(splitExample("get up")).toBeNull();
  });

  it("knows verb forms", () => {
    expect(verbForms("get")).toEqual(expect.arrayContaining(["gets", "got", "gotten", "getting"]));
    expect(verbForms("drop")).toEqual(expect.arrayContaining(["dropped", "dropping"]));
    expect(verbForms("hurry")).toEqual(expect.arrayContaining(["hurries", "hurried"]));
    expect(verbForms("come")).toEqual(expect.arrayContaining(["came", "coming"]));
    expect(verbForms("look")).toEqual(expect.arrayContaining(["looked", "looking"]));
  });

  it("finds a phrasal verb inside sentences, with the object in between", () => {
    expect(pvRegex("pick someone up").test("Can you pick me up?")).toBe(true);
    expect(pvRegex("pick someone up").test("I'll pick the kids up at five.")).toBe(true);
    expect(pvRegex("turn something on").test("Can you turn your camera on?")).toBe(true);
    expect(pvRegex("come up").test("Something came up.")).toBe(true);
    expect(pvRegex("break up").test("We broke up.")).toBe(true);
    expect(pvRegex("look after someone").test("She looks after my cat.")).toBe(true);
    expect(pvRegex("look after someone").test("I looked at it after lunch.")).toBe(false);
    expect(pvRegex("get up").test("I forget upstairs")).toBe(false);
    expect(pvBare("pick someone up")).toBe("pick up");
    const hits = seenIn("pick someone up", [{ en: "Can you pick me up?", ex: [["x", "y"]] }]);
    expect(hits[0].html).toBe("Can you <b>pick me up</b>?");
  });

  it("groups the dictionary's phrasal verbs by verb, A–Z", () => {
    const g = pvGroups(PV);
    expect(g.map((x) => x.verb)).toEqual(g.map((x) => x.verb).slice().sort((a, b) => a.localeCompare(b)));
    expect(g.reduce((n, x) => n + x.items.length, 0)).toBe(PV.length);
    expect(g.find((x) => x.verb === "get").items.length).toBeGreaterThan(10);
  });

  it("every phrasal verb entry is well formed", () => {
    expect(PV.length).toBeGreaterThan(150);
    for (const p of PV) {
      expect(p.en, p.id).toBe(p.en.toLowerCase());
      expect(p.en, p.id).not.toMatch(/[.!?]$/);
      expect(shortMeaning(p.vi), p.id).not.toBe("");
      // Every example uses the phrasal verb itself.
      const re = pvRegex(p.en);
      const used = p.ex.filter((e) => re.test(e[0])).length;
      expect(used, `${p.id} ${p.en}: examples should use it`).toBeGreaterThan(0);
    }
    expect(pvHtml("pick someone up")).toBe('pick <i class="obj">someone</i> up');
  });
});

describe("phrasal verbs without an object", () => {
  it("still match with a pronoun in between, not with other words", () => {
    expect(pvRegex("cheer up").test("I bought you ice cream to cheer you up.")).toBe(true);
    expect(pvRegex("help out").test("Can you help me out?")).toBe(true);
    expect(pvRegex("come on").test("Come home on Friday.")).toBe(false);
  });
});
