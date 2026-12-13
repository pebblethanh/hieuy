// The dictionary for the browser: search, notebook and review read this one file.
import { CATS, PH } from "../lib/content.js";

export function GET() {
  return new Response(JSON.stringify({ categories: CATS, entries: PH }), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
