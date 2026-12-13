import { initCore } from "./core.js";

initCore();
const page = document.body.dataset.page;
const load = {
  home: () => import("./lookup.js"),
  cat: () => import("./lookup.js"),
  entry: () => import("./lookup.js"),
  book: () => import("./book.js"),
  review: () => import("./review.js"),
  legal: () => import("./legal.js"),
}[page];
if (load) load().then((m) => m.init()).catch((e) => console.error(e));
