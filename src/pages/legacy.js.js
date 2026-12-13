// Old links used #hash addresses on the home page (e.g. /#e-chao-01, /#chu-de).
// This sends them to the new real pages before anything is drawn.
import { PH } from "../lib/content.js";

export function GET() {
  const slugs = Object.fromEntries(PH.map((p) => [p.id, p.slug]));
  const js = `(function(){var h=location.hash.slice(1);if(!h)return;var S=${JSON.stringify(slugs)};
var to=null;if(h.indexOf("e-")===0&&S[h.slice(2)])to="/e/"+S[h.slice(2)];
else if(h.indexOf("c-")===0&&/^[a-z0-9-]+$/.test(h.slice(2)))to="/chu-de/"+h.slice(2);
else to={"chu-de":"/chu-de","so-tay":"/so-tay","on-tap":"/on-tap","tu-dien":"/"}[h]||null;
if(to)location.replace(to);})();`;
  return new Response(js, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
}
