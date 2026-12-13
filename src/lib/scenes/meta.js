/* Welcome-page scenes: the list, and the hat the mascot wears in each. The drawings themselves are
   in art.js (built into /scenes/<id>.svg, so the browser only loads the one it shows). */
import { hoi } from "../views.js";

export const SCENES = [
  { id: "hanoi", name: "Hà Nội", place: "Nhà thờ Lớn, Hồ Gươm" },
  { id: "hoian", name: "Hội An", place: "Phố cổ, Chùa Cầu" },
  { id: "paris", name: "Paris", place: "Tháp Eiffel" },
  { id: "newyork", name: "New York", place: "Tượng Nữ thần Tự do" },
  { id: "london", name: "London", place: "Tháp Big Ben" },
];
export const DEFAULT_SCENE = "hanoi";
export const SCENE_KEY = "hieuy-scene";
export const sceneById = (id) => SCENES.find((s) => s.id === id);

const HATS = {
  // nón lá
  hanoi: '<g transform="rotate(-8 66 6)"><path d="M22 12 66 -30 110 12q-44 12-88 0z" fill="#EAD9A6"/><path d="M66 -30 44 10M66 -30 58 13M66 -30 74 13M66 -30 88 10" stroke="#C9B37A" stroke-width="1.6"/><path d="M22 12q44 12 88 0" fill="none" stroke="#B89D5E" stroke-width="2"/></g>',
  // beret
  paris: '<g transform="rotate(-12 64 4)"><ellipse cx="64" cy="5" rx="36" ry="11" fill="#22314D"/><ellipse cx="64" cy="1" rx="30" ry="9" fill="#2C3E60"/><rect x="62" y="-12" width="5" height="8" rx="2" fill="#22314D"/></g>',
  // foam Liberty crown
  newyork: '<g><path d="M30 10q36-14 72 0l-2 8q-34-12-68 0z" fill="#5FA894"/><path d="M36 6 28 -14 46 2zM50 0 46 -24 60 -2zM64 -2 66 -30 74 -2zM80 0 88 -24 90 2zM94 6 106 -14 100 10z" fill="#6DB4A0"/><path d="M30 10q36-14 72 0" fill="none" stroke="#4F9584" stroke-width="2"/></g>',
  // guardsman's bearskin
  london: '<g><path d="M36 14C30 -34 102 -34 96 14z" fill="#16161B"/><path d="M48 -6q6-12 16-16M58 -12q8-8 18-6" stroke="#34343C" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M38 14q28 8 56 0" fill="none" stroke="#C9A23A" stroke-width="2.4"/></g>',
};
HATS.hoian = HATS.hanoi;

/** The waving mascot, with room above its head for the scene's hat. */
export function hoiInScene(id) {
  return hoi("wave").replace('viewBox="0 0 130 140"', 'viewBox="0 -36 130 176"').replace(/<\/svg>$/, `${HATS[id] || ""}</svg>`);
}
