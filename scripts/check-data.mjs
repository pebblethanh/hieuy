// Validates data/phrases.json. Runs before every build, so bad data never deploys.
import { readFile } from "node:fs/promises";
import { validatePhrases } from "../src/lib/validate.js";

const data = JSON.parse(await readFile(new URL("../data/phrases.json", import.meta.url), "utf8"));
const errs = validatePhrases(data);
if (errs.length) {
  console.error(`data/phrases.json: ${errs.length} problem(s)\n  ` + errs.join("\n  "));
  process.exit(1);
}
console.log(`data/phrases.json OK: ${data.categories.length} categories, ${data.entries.length} entries.`);
