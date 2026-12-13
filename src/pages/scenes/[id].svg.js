// /scenes/<id>.svg: the welcome-page scenes, loaded when a visitor picks one (and shown as previews).
import { SCENES } from "../../lib/scenes/meta.js";
import { sceneSvg } from "../../lib/scenes/art.js";

export function getStaticPaths() {
  return SCENES.map((s) => ({ params: { id: s.id } }));
}
export function GET({ params }) {
  return new Response(sceneSvg(params.id), { headers: { "Content-Type": "image/svg+xml; charset=utf-8" } });
}
