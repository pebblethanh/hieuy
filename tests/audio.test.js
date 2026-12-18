import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import data from "./fixtures/phrases.json";
import { spoken, fnv64, clipKey, clipUrl } from "../src/lib/audio.js";
import { sayText } from "../src/lib/collections.js";

// The browser and scripts/tts/generate.py must name clips identically, or no clip is ever found.
const py = (code, input) =>
  execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, "scripts/tts"); import generate as g\n${code}`], { input, encoding: "utf8" });

describe("audio clip names", () => {
  it("hashes like the reference FNV-1a 64", () => {
    expect(fnv64("")).toBe("cbf29ce484222325");
    expect(fnv64("a")).toBe("af63dc4c8601ec8c");
    expect(fnv64("foobar")).toBe("85944171f73967e8");
  });
  it("reads text the way the device voice did", () => {
    expect(spoken("  Wait…  what? ")).toBe("Wait what?");
    expect(spoken("Busy — call me later")).toBe("Busy. call me later");
  });
  it("matches the Python generator for every sentence in the dictionary", () => {
    const out = execFileSync("python3", ["scripts/tts/generate.py", "--phrases", "tests/fixtures/phrases.json", "--keys", "--voice", "af_heart"], { encoding: "utf8" });
    const lines = out.trim().split("\n").map((l) => l.split("\t"));
    expect(lines.length).toBeGreaterThan(data.entries.length * 2);
    for (const [key, text] of lines) expect(clipKey("af_heart", text)).toBe(key);
    // Every play button has a clip: the headword (a set reads its words; a pattern with [slots]
    // has none), the examples, a set's words and examples, and the right form of each mistake.
    const keys = new Set(lines.map((l) => l[0]));
    const has = (t) => expect(keys.has(clipKey("af_heart", t)), t).toBe(true);
    for (const e of data.entries) {
      if (sayText(e)) has(sayText(e));
      for (const x of e.ex) has(x[0]);
      for (const it of e.items || []) { has(it.w); has(it.ex[0]); }
      for (const m of e.mistakes || []) has(m[1]);
    }
    expect(lines.some(([, t]) => /\[/.test(t))).toBe(false);
  });
  it("matches Python on accents, dashes, ellipses and odd spacing", () => {
    const samples = ["Café — naïve…", "I'm  over\tthe moon!", "é decomposed", "“Quotes” and ‘ticks’", "Nói tiếng Việt", "😀 emoji"];
    const got = JSON.parse(py("print(json.dumps([g.clip_key('bf_emma', t) for t in json.load(sys.stdin)]))", JSON.stringify(samples)));
    expect(got).toEqual(samples.map((t) => clipKey("bf_emma", t)));
  });
  it("changes with the voice and builds the URL", () => {
    expect(clipKey("af_heart", "Hi.")).not.toBe(clipKey("am_michael", "Hi."));
    expect(clipUrl("0123456789abcdef")).toBe("/audio/c/0123456789abcdef.mp3");
  });
});
