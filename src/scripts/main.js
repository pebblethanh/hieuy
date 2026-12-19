import { initCore } from "./core.js";

initCore();
const page = document.body.dataset.page;
const load = {
  welcome: () => import("./home.js"),
  dict: () => import("./home.js"),
  login: () => import("./login.js"),
  entry: () => import("./entry.js"),
  book: () => import("./book.js"),
  review: () => import("./review.js"),
  legal: () => import("./legal.js"),
  cols: () => import("./colpage.js"),
}[page];
if (load) load().then((m) => m.init()).catch((e) => console.error(e));
