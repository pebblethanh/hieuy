// Browser smoke test against a built site: `npm run build && npx astro preview` then
//   BASE=http://localhost:4321 node tests/e2e/smoke.mjs [screenshot-dir]
// Exercises the guest flows end to end (sign-in needs a real Google account, so the sync
// engine is covered by tests/store.test.js instead).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // the globally installed copy

const BASE = process.env.BASE || "http://localhost:4321";
const SHOTS = process.argv[2];
let failed = 0;
const ok = (name, cond, extra = "") => { console.log(`${cond ? "ok  " : "FAIL"} ${name}${extra ? " — " + extra : ""}`); if (!cond) failed++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|supabase\.co|_vercel/.test(m.text())) errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));

// --- home + search
await page.goto(BASE + "/");
ok("home: today's date filled in", /\d+\/\d+/.test(await page.textContent("[data-today-date]")));
await page.fill("#q", "khong gap");
await page.waitForSelector("#results .er");
ok("search: accent-free Vietnamese finds 'No rush.' first", (await page.textContent("#results .er .hw")) === "No rush.");
await page.waitForFunction(() => location.search.includes("q="));
ok("search: query kept in the address bar", page.url().includes("q=khong+gap"));
await page.goto(BASE + "/?q=got%20it");
await page.waitForSelector("#results .er");
ok("search: ?q= link opens with results", (await page.textContent("#results .er .hw")) === "Got it.");
await page.fill("#q", "zzzqqq");
await page.waitForSelector("#results .empty");
ok("search: no result offers to save to notebook", (await page.getAttribute("#results .empty a", "href")).startsWith("/so-tay?add="));

// --- old #hash links
await page.goto(BASE + "/#e-nhan-03");
await page.waitForURL("**/e/no-rush");
ok("legacy: /#e-nhan-03 → /e/no-rush", page.url().endsWith("/e/no-rush"));
await page.goto(BASE + "/#chu-de");
await page.waitForURL("**/chu-de");
ok("legacy: /#chu-de → /chu-de", page.url().endsWith("/chu-de"));

// --- entry page
await page.goto(BASE + "/e/no-rush");
ok("entry: has IPA", (await page.textContent(".ipa")).startsWith("/"));
ok("entry: title", (await page.title()) === "No rush nghĩa là gì? · HieuY");
const fav = page.locator("[data-fav]");
await fav.focus();
await page.keyboard.press("Enter");
ok("entry: favourite toggles", (await fav.getAttribute("aria-pressed")) === "true");
ok("entry: keyboard focus stays on the button", await fav.evaluate((el) => el === document.activeElement));
await page.click("[data-sheet]");
await page.fill("#sheet input[name=nl]", "Đi làm");
await page.press("#sheet input[name=nl]", "Enter");
await page.waitForSelector("#sheet input[type=checkbox]");
ok("entry: new list created and ticked", await page.isChecked("#sheet input[type=checkbox]"));
await page.reload();
ok("entry: favourite survives reload", (await fav.getAttribute("aria-pressed")) === "true");

// --- lookup screen on a wide window: list on the left, phrase on the right, no reloads
await page.goto(BASE + "/");
await page.evaluate(() => (window.__stay = 1));
await page.click("#results a.er >> nth=1");
await page.waitForSelector("#detail .entry");
ok("lookup: picking a phrase shows it without reloading", await page.evaluate(() => window.__stay === 1));
ok("lookup: address bar shows the phrase's own URL", /\/e\/[a-z0-9-]+$/.test(new URL(page.url()).pathname));
ok("lookup: title and breadcrumbs follow", (await page.title()).endsWith("nghĩa là gì? · HieuY") && (await page.textContent("#crumbs")).startsWith("Chủ đề"));
ok("lookup: picked row is marked", (await page.locator("#results a.er[aria-current]").count()) === 1);
const firstHw = await page.textContent("#detail .hw");
await page.locator("body").click({ position: { x: 700, y: 740 } });
await page.keyboard.press("ArrowRight");
await page.waitForFunction((h) => document.querySelector("#detail .hw").textContent !== h, firstHw);
ok("lookup: → shows the next phrase in the topic", await page.evaluate(() => window.__stay === 1));
await page.goBack(); await page.goBack();
await page.waitForSelector("#detail .welcome");
ok("lookup: Back returns to the welcome panel", page.url() === BASE + "/" && (await page.title()).startsWith("HieuY"));
await page.keyboard.press("/");
ok("lookup: / focuses search", await page.evaluate(() => document.activeElement.id === "q"));
await page.goto(BASE + "/so-tay");
await page.keyboard.press("/");
await page.waitForURL(BASE + "/");
ok("lookup: / from another page opens search", await page.evaluate(() => document.activeElement.id === "q"));
await page.goto(BASE + "/chu-de/cafe");
ok("topic page: list and its first phrase side by side", (await page.locator("#results a.er").count()) === 10 && await page.isVisible("#detail .entry"));

// --- notebook
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book .book-nav");
ok("notebook: favourite listed", (await page.textContent("#book .er .hw")) === "No rush.");
ok("notebook: signed-out notice shown", await page.isVisible("#book .notice"));
await page.click("#book [data-bt]:has-text('Đi làm')");
ok("notebook: list tab shows its entry", (await page.textContent("#book .er .hw")) === "No rush.");
await page.goto(BASE + "/so-tay?add=" + encodeURIComponent("trễ hẹn rồi"));
await page.waitForSelector("#addf");
ok("notebook: ?add= opens the form prefilled", (await page.inputValue("#addf [name=vi]")) === "trễ hẹn rồi");
await page.click("#addf button[type=submit]");
await page.waitForSelector("#book .mine");
ok("notebook: phrase saved", (await page.textContent("#book .mine .vi")) === "trễ hẹn rồi");
await page.click("#book [data-edit]");
await page.fill("#addf [name=en]", "I'm running late.");
await page.click("#addf button[type=submit]");
await page.waitForSelector("#book .mine .en");
ok("notebook: phrase edited", (await page.textContent("#book .mine .en")) === "I'm running late.");
ok("notebook: only one copy after edit", (await page.locator("#book .mine").count()) === 1);

// --- review
await page.goto(BASE + "/on-tap");
await page.waitForSelector("#card");
const stats0 = await page.textContent(".rv-stats");
await page.keyboard.press("Space");
await page.waitForSelector("[data-grade]");
ok("review: Space flips the card", await page.isVisible("[data-grade='1']"));
await page.keyboard.press("2");
await page.waitForFunction(() => document.querySelector(".prog") && document.querySelector(".prog").textContent.startsWith("02"));
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("hieuy:guest")).review);
ok("review: answer saved with a due date", Object.values(stored).some((r) => r.b === 1 && /^\d{4}-\d\d-\d\d$/.test(r.d)));
await page.keyboard.press("Space");
await page.keyboard.press("1");
ok("review: stats line present", stats0.includes("đến hạn"));
await page.waitForSelector(".side-nav [data-due]:not([hidden])");
ok("review: badge shows cards due today", (await page.textContent(".side-nav [data-due]")) === "1");

// --- upgrade from the old storage format
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("hieuy-v1", JSON.stringify({ fav: ["chao-01"], lists: [{ id: "l1", name: "Cũ", items: ["chao-02"] }], mine: [] }));
});
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book .er");
ok("upgrade: old notebook carried over", (await page.textContent("#book .er .hw")) === "How's it going?");
ok("upgrade: old key removed", (await page.evaluate(() => localStorage.getItem("hieuy-v1"))) === null);

// --- theme toggle
await page.goto(BASE + "/");
const label0 = await page.getAttribute("#themeBtn", "aria-label");
ok("theme: toggle names its action", label0 === "Chuyển sang giao diện tối", label0);
await page.click("#themeBtn");
await page.waitForFunction(() => !document.documentElement.classList.contains("theme-switch"));
const hdr = await page.$eval(".topbar", (el) => getComputedStyle(el).backgroundColor);
ok("theme: header is dark", /rgba?\((1\d|2\d|[0-9]),/.test(hdr) || hdr.includes("color(srgb 0.0"), hdr);
ok("theme: label flips", (await page.getAttribute("#themeBtn", "aria-label")) === "Chuyển sang giao diện sáng");
ok("theme: browser bar follows", (await page.getAttribute("meta[name=theme-color]", "content")) === "#0b0c10");
await page.goto(BASE + "/chu-de");
ok("theme: choice kept across pages", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
await page.goto(BASE + "/");
if (SHOTS) {
  await page.screenshot({ path: `${SHOTS}/home-dark.png` });
  await page.click("#themeBtn");
  await page.screenshot({ path: `${SHOTS}/home.png` });
  await page.goto(BASE + "/e/no-rush"); await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/entry.png`, fullPage: true });
  await page.goto(BASE + "/on-tap"); await page.waitForSelector("#card");
  await page.screenshot({ path: `${SHOTS}/review.png` });
  await page.click("#card"); await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/review-back.png` });
  await page.goto(BASE + "/so-tay"); await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/notebook.png` });
}

// --- works without JavaScript (search engines, slow phones)
const nojs = await browser.newContext({ javaScriptEnabled: false });
const p2 = await nojs.newPage();
await p2.goto(BASE + "/e/no-rush");
ok("no-JS: entry readable (examples visible)", (await p2.$eval(".exs li", (el) => getComputedStyle(el).opacity)) === "1");
await p2.goto(BASE + "/chu-de/cafe");
ok("no-JS: category lists entries", (await p2.locator(".er").count()) >= 10);

// --- every page fits one window; only panels inside scroll
const PAGES = ["/", "/?q=cam%20on", "/e/no-rush", "/chu-de", "/chu-de/cafe", "/so-tay", "/on-tap", "/rieng-tu"];
for (const [label, size] of [["laptop", { width: 1366, height: 768 }], ["phone", { width: 375, height: 667 }]]) {
  const c = await browser.newContext({ viewport: size });
  const pg = await c.newPage();
  const bad = [];
  for (const u of PAGES) {
    await pg.goto(BASE + u); await pg.waitForTimeout(150);
    const [sh, sw] = await pg.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth]);
    if (sh > 0 || sw > 0) bad.push(`${u} (${sh}px down, ${sw}px across)`);
  }
  ok(`${label}: every page fits the window`, !bad.length, bad.join(", "));
  await c.close();
}

// --- phones: tab bar instead of sidebar; list and phrase are separate screens
const mob = await browser.newContext({ viewport: { width: 375, height: 760 } });
const p3 = await mob.newPage();
await p3.goto(BASE + "/chu-de/cafe");
ok("phone: tab bar shown, sidebar hidden", await p3.isVisible(".tabbar") && !(await p3.isVisible(".side-nav")));
ok("phone: topic shows its list only", await p3.isVisible("#results") && !(await p3.isVisible("#detail")));
await p3.click("#results a.er >> nth=2");
await p3.waitForURL("**/e/**");
ok("phone: phrase opens as its own screen", await p3.isVisible("#detail .entry") && !(await p3.isVisible("#results")));
await p3.click(".tb-back");
await p3.waitForURL("**/chu-de/cafe");
ok("phone: back arrow returns to the list", true);
if (SHOTS) await p3.screenshot({ path: `${SHOTS}/entry-mobile.png` });

ok("no JavaScript errors in the console", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
