// Checks the dictionary in Supabase without building: `npm run check-content`.
// Useful after a big edit, to see problems before the automatic rebuild runs.
import { loadContent } from "../src/lib/load-content.js";

try {
  const d = await loadContent();
  console.log(`Supabase dictionary OK: ${d.categories.length} categories, ${d.entries.length} entries.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
