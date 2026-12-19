// Browser smoke test against a built site: `npm run build && npx astro preview` then
//   BASE=http://localhost:4321 node tests/e2e/smoke.mjs [screenshot-dir]
// Exercises the guest flows end to end, then signs in against a stand-in Supabase
// (tests/e2e/fake-supabase.mjs) for Ôn tập, which needs an account. The sync engine itself is
// covered by tests/store.test.js.
import { createRequire } from "node:module";
import { fakeSupabase } from "./fake-supabase.mjs";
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

// --- welcome page
await page.goto(BASE + "/");
ok("welcome: today's date filled in", /\d+\/\d+/.test(await page.textContent("[data-today-date]")));
ok("welcome: how-it-works, topics and sign-in invitation", (await page.locator(".steps li").count()) === 3 && (await page.locator(".index li").count()) === 9 && /Xem cả \d+ chủ đề/.test(await page.textContent(".sec-h a[href='/chu-de']")) && await page.isVisible(".band a[href='/dang-nhap']"));
await page.waitForSelector("#today .hw");
ok("welcome: Câu hôm nay shows the phrase straight away", await page.isVisible("#today .hw") && await page.isVisible("#today blockquote"));
const tdH = await page.$eval("#today", (e) => e.offsetHeight);
await page.click("#today [data-td-day='1']");
ok("welcome: ‹ goes to yesterday's phrase", (await page.textContent("#today [data-td-label]")) === "Câu hôm qua");
ok("welcome: the card keeps its size between days", (await page.$eval("#today", (e) => e.offsetHeight)) === tdH);
await page.waitForFunction(() => document.querySelectorAll("#picks .pick").length === 5);
const picks0 = await page.$$eval("#picks .pick .hw", (a) => a.map((x) => x.textContent).join("|"));
await page.click("[data-picks-shuffle]");
ok("welcome: 'Đổi gợi ý' gives a new set", picks0 !== (await page.$$eval("#picks .pick .hw", (a) => a.map((x) => x.textContent).join("|"))));
ok("welcome: footer has link columns", (await page.locator(".foot nav").count()) === 3 && await page.isVisible(".foot a[href='/gioi-thieu']"));
await page.fill("#hq", "cam on");
await page.press("#hq", "Enter");
await page.waitForURL("**/tu-dien?q=cam+on");
await page.waitForSelector("#results .er");
ok("welcome: hero search opens the dictionary with results", page.url().endsWith("/tu-dien?q=cam+on"));
await page.goto(BASE + "/?q=got%20it");
await page.waitForURL("**/tu-dien?q=got%20it");
ok("old /?q= links go to the dictionary", true);

// --- dictionary + search
await page.goto(BASE + "/tu-dien");
ok("dictionary: nav marks Từ điển", (await page.getAttribute(".nav a[aria-current=page]", "href")) === "/tu-dien");
await page.fill("#q", "khong gap");
await page.waitForSelector("#results .er");
// The top hit is the "Khớp nhất" card when it clearly wins, else the first row.
const top = () => page.textContent("#results :is(.best-hw, .er .hw)");
ok("search: accent-free Vietnamese finds 'No rush.' first", (await top()).trim() === "No rush.");
ok("search: a clear winner gets the best-match card", await page.isVisible("#results .best"));
await page.waitForFunction(() => location.search.includes("q="));
ok("search: query kept in the address bar", page.url().includes("q=khong+gap"));
await page.goto(BASE + "/tu-dien?q=got%20it");
await page.waitForSelector("#results .er");
ok("search: ?q= link opens with results", (await top()).trim() === "Got it.");
await page.fill("#q", "zzzqqq");
await page.waitForSelector("#results .empty");
ok("search: no result offers to save to notebook", (await page.getAttribute("#results .empty a", "href")).startsWith("/so-tay?add="));
await page.goto(BASE + "/tu-dien?q=khong%20gpa");
await page.waitForSelector("#results .fixed");
ok("search: a typo is corrected and said so", (await page.textContent("#results .fixed")).includes("khong gap"));
await page.goto(BASE + "/chu-de");
await page.keyboard.press("/");
await page.waitForSelector("#qs[open] input");
await page.keyboard.type("cạn lời");
// Suggestions update once per frame while typing, so wait for the ones for the whole query.
const qsHit = await page.waitForFunction(() => document.querySelector("#qs-sug .sug-o[data-hw] b")?.textContent.includes("speechless"), null, { timeout: 4000 }).then(() => true, () => false);
ok("quick search: '/' opens it on any page, with live results", qsHit);
await page.keyboard.press("Escape");
ok("quick search: Esc closes it", !(await page.$eval("#qs", (d) => d.open)));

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
ok("entry: title", (await page.title()) === "No rush nghĩa là gì? · HieuRoi");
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

// --- sign-in page and about page
await page.waitForSelector("#acct a.btn");
const signLink = await page.getAttribute("#acct a.btn", "href");
ok("header: sign-in goes to the sign-in page and remembers this page", signLink === "/dang-nhap?next=%2Fe%2Fno-rush", String(signLink));
await page.goto(BASE + signLink);
await page.waitForSelector("#login-card [data-google]");
ok("sign-in page: explains benefits and offers Google", (await page.locator(".benefits li").count()) === 3);
ok("sign-in page: 'continue without' returns to the page", (await page.getAttribute("#login-card a.btn", "href")) === "/e/no-rush");
await page.goto(BASE + "/gioi-thieu");
ok("about page: sample entry with 5 labelled parts", (await page.locator(".specimen .part").count()) === 5 && (await page.locator(".legend li").count()) === 5);

// --- every page starts the same way
const heads = [];
for (const u of ["/tu-dien", "/chu-de", "/chu-de/cafe", "/so-tay", "/on-tap", "/gioi-thieu", "/dang-nhap", "/rieng-tu", "/dieu-khoan"]) {
  await page.goto(BASE + u);
  if (!(await page.locator("header.pagehead h1.display").count())) heads.push(u);
}
ok("every page opens with the shared page header", !heads.length, heads.join(", "));

// --- notebook
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book .bk-chips");
ok("notebook: favourite listed", (await page.textContent("#book .bk-row .hw")) === "No rush.");
ok("notebook: signed-out notice shown", await page.isVisible("#book .notice"));
ok("notebook: summary strip counts what is saved", (await page.textContent(".bk-sum .bk-st b")) === "1");
await page.click("#book [data-bt]:has-text('Đi làm')");
ok("notebook: list tab shows its entry", (await page.textContent("#book .bk-row .hw")) === "No rush.");
ok("notebook: a list can be reviewed on its own", (await page.getAttribute("#book .bk-tools a", "href")).startsWith("/on-tap?bo="));
// rename the list
await page.click("#book [data-rename]");
await page.fill("#bk-lname", "Công việc");
await page.press("#bk-lname", "Enter");
await page.waitForSelector("#book [data-bt]:has-text('Công việc')");
ok("notebook: a list can be renamed", (await page.textContent("#book .bk-head h2")).startsWith("Công việc"));
await page.click("#book .bk-tools a[href^='/on-tap?bo=']");
await page.waitForSelector(".rv-gate");
ok("notebook: Ôn danh sách này asks a guest to sign in first", await page.isVisible(".rv-gate [data-login]"));
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book .bk-row");
// remove from the list, then undo
await page.click("#book .bk-row [data-rm]");
await page.waitForSelector("#book .empty");
ok("notebook: a row can be removed", (await page.locator("#book .bk-row").count()) === 0);
await page.click("#toast .toast-act");
await page.waitForSelector("#book .bk-row");
ok("notebook: Hoàn tác puts it back", (await page.textContent("#book .bk-row .hw")) === "No rush.");
// a new list from the chips, then add a favourite to it from its row
await page.click("#book [data-newlist]");
await page.fill("#bk-lname", "Du lịch");
await page.press("#bk-lname", "Enter");
await page.waitForSelector("#book [data-bt][aria-pressed=true]:has-text('Du lịch')");
ok("notebook: + Danh sách mới creates and opens a list", (await page.locator("#book .empty").count()) === 1);
await page.click("#book [data-bt='fav']");
await page.click("#book .bk-row [data-pop]");
await page.check("#book .bk-pop label:has-text('Du lịch') input");
await page.waitForFunction(() => /Du lịch\s*1/.test(document.querySelector("#book").textContent));
ok("notebook: a row adds its phrase to a list", true);
// Câu của tôi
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
await page.click("#book [data-add]");
await page.fill("#addf [name=vi]", "không gấp đâu");
await page.waitForSelector("#addf [data-pick]");
await page.click("#addf [data-pick]:has-text('No rush')");
ok("notebook: the form suggests the dictionary phrase and fills the English", (await page.inputValue("#addf [name=en]")) === "No rush.");
await page.click("#addf button[type=submit]");
await page.waitForSelector("#book .mine-e a[href='/e/no-rush']");
ok("notebook: a sentence tied to the dictionary links to the entry", await page.isVisible("#book .mine-e [data-say]"));
await page.click("#book [data-mf='todo']");
ok("notebook: filter shows sentences still without English", (await page.locator("#book .mine").count()) === 0);

// --- review signed out: an invitation to sign in, and a trial lesson that keeps nothing
await page.goto(BASE + "/on-tap");
await page.waitForSelector(".rv-gate");
ok("review: signed out, Ôn tập asks to sign in", (await page.textContent(".rv-gate h2")).includes("Đăng nhập") && !(await page.$("[data-start='lesson']")));
const guestRev0 = await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("hieuy:guest") || "{}").review || {}));
await page.click(".rv-gate [data-start='trial']");
await page.waitForSelector(".ls-body");
ok("review: the trial lesson starts with new phrases", (await page.textContent(".ls-k")).trim() === "Câu mới");
for (let n = 0; n < 80 && !(await page.$(".ls-end")); n++) {
  if (await page.$(".mt")) {
    for (const e of await page.$$eval(".mt[data-mt=l]", (xs) => xs.map((x) => x.dataset.e))) { await page.click(`.mt[data-mt=l][data-e="${e}"]`); await page.click(`.mt[data-mt=r][data-e="${e}"]`); }
  } else if (await page.$(".ls-foot [data-skip]")) await page.click(".ls-foot [data-skip]");
  else { await page.click("[data-next]"); continue; }
  await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
  await page.click("[data-next]");
}
await page.waitForSelector(".ls-end");
ok("review: the trial's end says nothing was kept and offers sign-in", (await page.textContent(".ls-end")).includes("không được lưu") && await page.isVisible(".ls-end [data-login]") && !(await page.$(".ls-score .xp")));
ok("review: the trial saved no progress", await page.evaluate((g0) => !Object.keys(localStorage).some((k) => k.startsWith("hieuy:progress")) &&
  JSON.stringify(JSON.parse(localStorage.getItem("hieuy:guest") || "{}").review || {}) === g0, guestRev0));

// --- signing in: what the guest saved is offered to the account, not added silently
const sb = await fakeSupabase(ctx);
const UID = "aaaaaaaa-0000-4000-8000-00000000000a";
await sb.signIn(page, { id: UID });
await page.goto(BASE + "/so-tay");
await page.waitForSelector("dialog.ask");
ok("sign-in: asks before adding this device's notebook to the account", (await page.textContent("dialog.ask")).includes("câu yêu thích") && sb.db.favorites.length === 0);
await page.click("dialog.ask [value='yes']");
const until = async (fn, ms = 4000) => { for (const t = Date.now(); Date.now() - t < ms; await page.waitForTimeout(100)) if (fn()) return true; return fn(); };
ok("sign-in: said yes, the notebook goes to the account", await until(() => sb.db.favorites.some((r) => r.user_id === UID)));
ok("sign-in: the guest copy is cleared", await page.evaluate(() => localStorage.getItem("hieuy:guest") === null));
/** The account's review progress, as the server has it. */
const accountReview = () => Object.fromEntries(sb.db.review_progress.filter((r) => r.user_id === UID).map((r) => [r.entry_id, { b: r.box, d: r.due }]));
const PROG = `hieuy:progress:u:${UID}`;

// --- review: a lesson from start to end
await page.goto(BASE + "/on-tap?bo=all");
await page.waitForSelector("[data-start='lesson']");
ok("review: stats line present", (await page.textContent(".rv-stats")).includes("đến hạn"));
const unseen0 = Number(await page.textContent(".rv-stats span:nth-child(2) b"));
await page.click("[data-start='lesson']");
await page.waitForSelector(".ls-body");
ok("review: a new phrase is shown before it is asked", (await page.textContent(".ls-k")).trim() === "Câu mới");
ok("review: the bottom tab bar is out of the way", !(await page.isVisible(".nav")) || (await page.viewportSize()).width > 860);
await page.keyboard.press("Enter");
await page.waitForFunction(() => !/Câu mới/.test(document.querySelector(".ls-k")?.textContent || ""));
let kinds = new Set(), steps = 0, wrongSeen = false;
while (steps++ < 80 && !(await page.$(".ls-end"))) {
  kinds.add((await page.textContent(".ls-k")).trim());
  if (await page.$(".mt")) {
    // match every pair right: same entry on both sides
    for (const e of await page.$$eval(".mt[data-mt=l]", (xs) => xs.map((x) => x.dataset.e))) {
      await page.click(`.mt[data-mt=l][data-e="${e}"]`); await page.click(`.mt[data-mt=r][data-e="${e}"]`);
    }
  } else if (await page.$(".ls-foot [data-skip]")) await page.click(".ls-foot [data-skip]");
  else { await page.click("[data-next]"); continue; }
  await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
  if (await page.$(".ls-fb.no")) wrongSeen = wrongSeen || (await page.textContent(".ls-fb.no")).length > 10;
  await page.click("[data-next]");
}
await page.waitForSelector(".ls-end");
ok("review: a lesson reaches the end screen", steps < 80, `${steps} steps`);
ok("review: a lesson mixes exercise kinds", kinds.size >= 3, [...kinds].join(", "));
ok("review: a skipped answer shows the right one", wrongSeen);
await until(() => Object.keys(accountReview()).length === 5);
const stored = accountReview();
ok("review: missed phrases saved, due again today", Object.keys(stored).length === 5 && Object.values(stored).every((r) => r.b === 0 && /^\d{4}-\d\d-\d\d$/.test(r.d)), JSON.stringify(stored));
ok("review: missed phrases marked to come back soon", (await page.locator(".ls-done li").count()) === 5);
ok("review: the end screen shows XP earned", /^\+\d+$/.test((await page.textContent(".ls-score .xp b")).trim()));
ok("review: the first lesson of the day starts a streak", (await page.textContent(".ls-news.streak")).includes("Chuỗi 1 ngày"));
const prog = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), PROG);
ok("review: XP kept on the device for today", Object.values(prog.days).length === 1 && Object.values(prog.days)[0] > 0, JSON.stringify(prog));
await page.click(".ls-end [data-home]");
await page.waitForSelector("[data-start]");
ok("review: today's ring shows the XP", (await page.textContent(".rv-goal .ring-in b")).trim() === String(Object.values(prog.days)[0]));
ok("review: streak shown on the start screen", (await page.textContent(".rv-streak")).includes("1 ngày liên tiếp"));
// daily goal
await page.click(".rv-set summary");
await page.click("[data-goal='50']");
ok("review: XP and streak kept in the account", await until(() => sb.db.learning_stats.some((r) => r.user_id === UID && Object.values(r.days)[0] === Object.values(prog.days)[0])));
ok("review: daily goal can be changed", (await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).goal, PROG)) === 50 && (await page.textContent(".rv-goal .ring-in small")).includes("/50"));
// topic and collection panel in the site's style (no native select)
ok("review: no native select for decks", !(await page.$("#review select")));
await page.click("[data-menu]");
await page.waitForSelector("#rv-menu");
ok("review: the panel lists topics, phrasal verbs and collections", (await page.locator("#rv-menu [data-ds^='t:']").count()) > 5 && (await page.locator("#rv-menu [data-ds='pv']").count()) === 1 && (await page.locator("#rv-menu [data-ds^='c:']").count()) >= 10);
await page.keyboard.press("Escape");
await page.waitForSelector("#rv-menu", { state: "detached" });
await page.click("[data-menu]");
await page.click("#rv-menu [data-ds='c:kethop']");
await page.waitForSelector(".rv-more.on");
ok("review: picking a collection names the button", (await page.textContent(".rv-more")).includes("Từ đi cùng nhau"));
ok("review: the path lists units with a start button", (await page.locator(".units .unit [data-unit]").count()) >= 4);
await page.click(".rv-chips [data-ds='all']");
ok("review: back on the hub, 5 fewer phrases left to learn", Number(await page.textContent(".rv-stats span:nth-child(2) b")) === unseen0 - 5);
// Esc on a fresh lesson leaves without asking
await page.click("[data-start='lesson']");
await page.waitForSelector(".ls-body");
await page.keyboard.press("Escape");
await page.waitForSelector(".rv-hub");
ok("review: Esc leaves a lesson not yet started", !(await page.$(".ls")));

// --- review phase 3: order a ladder, type what you hear, Nói thử (with a stand-in recogniser)
await page.addInitScript(() => {
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => this.onresult?.({ results: [[{ transcript: window.__heard || "hello there" }]] }), 200); }
    abort() { this.onerror?.({ error: "aborted" }); }
  };
});
/** Mark every phrase of a deck as seen a few times, so a lesson uses the harder recall kinds. */
async function seenDeck(bo) {
  await page.goto(BASE + "/on-tap?bo=" + bo);
  await page.waitForSelector("[data-start]");
  const ids = await page.evaluate(async (bo) => {
    const d = await (await fetch("/phrases.json")).json();
    return bo === "c:dongnghia" ? d.entries.filter((p) => p.items && p.items.some((x) => x.lvl)).map((p) => p.id) : d.entries.filter((p) => p.c === bo.slice(2)).map((p) => p.id);
  }, bo);
  // on the server: the page picks it up when it reloads
  sb.db.review_progress = sb.db.review_progress.filter((r) => !(r.user_id === UID && ids.includes(r.entry_id)))
    .concat(ids.map((id) => ({ user_id: UID, entry_id: id, box: 3, due: "2099-01-01" })));
  await page.reload();
  await page.waitForSelector("[data-start='practice']");
}
/** Play a practice lesson: `answer(kind, retry)` handles the new kinds, everything else is skipped. */
async function play(answer, mode = "practice") {
  await page.click(`[data-start='${mode}']`);
  await page.waitForSelector(".ls-body");
  const seen = new Set();
  for (let n = 0; n < 80 && !(await page.$(".ls-end")); n++) {
    const k = (await page.textContent(".ls-k")).trim();
    seen.add(k);
    if (await page.$(".mt")) {
      for (const e of await page.$$eval(".mt[data-mt=l]", (xs) => xs.map((x) => x.dataset.e))) {
        await page.click(`.mt[data-mt=l][data-e="${e}"]`); await page.click(`.mt[data-mt=r][data-e="${e}"]`);
      }
    } else if (!(await answer(k))) {
      if (await page.$(".ls-foot [data-skip]")) await page.click(".ls-foot [data-skip]");
      else if (await page.$(".ls-foot [data-nospeak]")) { await page.click(".ls-foot [data-nospeak]"); continue; }
      else { await page.click("[data-next]"); continue; }
    }
    await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
    await page.click("[data-next]");
  }
  await page.waitForSelector(".ls-end");
  return seen;
}
const fbText = async () => (await page.textContent(".ls-foot")).replace(/\s+/g, " ");
// order: wrong on the first go, then right on the retry using the order the feedback showed
await seenDeck("c:dongnghia");
const orders = {}; let orderWrong = false, orderRight = false, orderGate = false;
await play(async (k) => {
  if (k !== "Xếp từ nhẹ tới mạnh") return false;
  const prompt = (await page.textContent(".ls-q")).trim();
  const tiles = await page.$$eval(".ls-bank .tile", (xs) => xs.map((x) => x.textContent));
  const want = orders[prompt];
  // the tiles as dealt are never in order; on the retry, place them as the feedback showed
  const seq = want && want.every((w) => tiles.includes(w)) ? want.map((w) => tiles.indexOf(w)) : tiles.map((_, i) => i);
  for (const [j, i] of seq.entries()) {
    await page.click(`.ls-bank [data-place="${i}"]`);
    if (j === 0) orderGate = orderGate || (await page.isDisabled(".ls-foot [data-check]"));
  }
  await page.click(".ls-foot [data-check]");
  await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
  if (await page.$(".ls-fb.no")) { orderWrong = true; orders[prompt] = (await page.textContent(".ls-right")).split(" → "); }
  else orderRight = orderRight || !!want;
  return true;
});
ok("review: a ladder lesson asks to order words, mild to strong", orderWrong, JSON.stringify(orders).slice(0, 200));
ok("review: ordering needs every word placed before checking", orderGate);
ok("review: the right order is accepted", orderRight);
// dictation: a typo in a long word is forgiven, a wrong sentence is not
let dict = 0, dictClose = false, dictWrong = false;
for (let tries = 0; tries < 6 && !dictClose; tries++) {
  await seenDeck("t:camxuc");
  const said = {};
  await play(async (k) => {
    if (k !== "Nghe rồi gõ lại") return false;
    dict++;
    const say = await page.getAttribute(".ls-big", "data-say");
    if (!said[say]) { await page.fill("#ls-type", "banana banana"); said[say] = 1; }
    else {
      // retry: type the answer with one letter dropped from its longest word
      const long = say.split(" ").reduce((a, b) => (b.replace(/\W/g, "").length > a.replace(/\W/g, "").length ? b : a));
      await page.fill("#ls-type", long.replace(/\W/g, "").length >= 4 ? say.replace(long, long.slice(0, 1) + long.slice(2)) : say);
    }
    await page.keyboard.press("Enter");
    await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
    if (await page.$(".ls-fb.no")) dictWrong = true;
    else if ((await fbText()).includes("Gần đúng")) dictClose = true;
    return true;
  });
}
ok("review: dictation shows up for phrases seen before", dict > 0, `${dict} seen`);
ok("review: a wrong dictation is marked wrong", dictWrong);
ok("review: a small typo in dictation still counts, with the spelling shown", dictClose);
// Nói thử: off by default, asks first, never counts against you
await page.goto(BASE + "/on-tap");
await page.waitForSelector("[data-start]");
await page.click(".rv-set summary");
ok("review: speaking practice is off by default", (await page.getAttribute("[data-speak-set]", "aria-pressed")) === "false");
await page.click("[data-speak-set]");
await page.waitForSelector("dialog.ask");
ok("review: turning on speaking says where the voice goes", (await page.textContent("dialog.ask")).includes("Google"));
await page.click("dialog.ask [value='yes']");
await page.waitForSelector("[data-speak-set][aria-pressed='true']");
ok("review: speaking practice kept on this device", (await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).speak, PROG)) === true);
const before = JSON.stringify(accountReview());
let spoke = 0, speakNoPenalty = false;
await page.evaluate(() => { window.__heard = "something else entirely"; });
await play(async (k) => {
  if (k !== "Nói thử") return false;
  spoke++;
  await page.click("[data-mic]");
  await page.waitForSelector(".ls-fb.ok, .ls-fb.no");
  speakNoPenalty = (await fbText()).includes("Chưa nghe ra");
  return true;
}, "lesson");
ok("review: Nói thử comes once at the end of a lesson", spoke === 1, `${spoke}`);
ok("review: a missed Nói thử shows the sentence without a penalty", speakNoPenalty);
const after = accountReview();
ok("review: Nói thử does not change what is due", Object.values(after).every((r) => r.b >= 0) && Object.keys(after).length >= Object.keys(JSON.parse(before)).length);
await page.click(".ls-end [data-home]");
await page.waitForSelector("[data-start]");
if (!(await page.isVisible("[data-speak-set]"))) await page.click(".rv-set summary"); // the settings stay open
await page.click("[data-speak-set]");
await page.waitForSelector("[data-speak-set][aria-pressed='false']");
ok("review: speaking practice turns off without asking", !(await page.$("dialog.ask")));

// --- signing out leaves nothing of the account on the device
await page.goto(BASE + "/so-tay");
await page.waitForSelector("[data-accttoggle]");
await page.click("[data-accttoggle]");
await page.click("[data-signout]");
await page.waitForSelector("#acct a[href^='/dang-nhap']");
ok("sign-out: the account's notebook and progress leave the device", await page.evaluate((uid) =>
  !Object.keys(localStorage).some((k) => k.includes(uid)), UID));

// --- a shared device: someone else's notebook and XP stay out of this account
const UID2 = "bbbbbbbb-0000-4000-8000-00000000000b";
await page.evaluate(() => {
  const d = new Date(), t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  localStorage.setItem("hieuy:guest", JSON.stringify({ fav: ["chao-01"], lists: [], mine: [], review: {} }));
  localStorage.setItem("hieuy:progress", JSON.stringify({ days: { [t]: 9 }, goal: 20, best: 1, sound: true })); // the old, per-device kind
});
await sb.signIn(page, { id: UID2, name: "Minh Test" });
await page.goto(BASE + "/on-tap");
await page.waitForSelector("dialog.ask");
ok("shared device: the question lists what is on the device", /1 câu yêu thích.*9 XP/.test(await page.textContent("dialog.ask")));
await page.click("dialog.ask [value='no']");
await page.waitForSelector(".rv-today");
await page.waitForFunction((k) => localStorage.getItem(k), `hieuy:u:${UID2}:skip`); // the answer is kept once the dialog has closed
ok("shared device: said no, nothing goes to the account", !sb.db.favorites.some((r) => r.user_id === UID2) && (await page.textContent(".rv-goal .ring-in b")).trim() === "0");
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book [data-adopt]");
ok("shared device: not asked again, Sổ tay offers to add it later", !(await page.$("dialog.ask")));
await page.click("#book [data-adopt]");
ok("shared device: added after all when asked", await until(() => sb.db.favorites.some((r) => r.user_id === UID2 && r.entry_id === "chao-01")) &&
  (await page.evaluate((k) => Object.values(JSON.parse(localStorage.getItem(k)).days)[0], `hieuy:progress:u:${UID2}`)) === 9);

// --- upgrade from the old storage format
await page.evaluate(() => {
  localStorage.clear();
  localStorage.setItem("hieuy-v1", JSON.stringify({ fav: ["chao-01"], lists: [{ id: "l1", name: "Cũ", items: ["chao-02"] }], mine: [] }));
});
await page.goto(BASE + "/so-tay");
await page.waitForSelector("#book .bk-row");
ok("upgrade: old notebook carried over", (await page.textContent("#book .bk-row .hw")) === "How's it going?");
ok("upgrade: old key removed", (await page.evaluate(() => localStorage.getItem("hieuy-v1"))) === null);

// --- theme toggle
await page.goto(BASE + "/");
const label0 = await page.getAttribute("#themeBtn", "aria-label");
ok("theme: toggle names its action", label0 === "Chuyển sang giao diện tối", label0);
await page.click("#themeBtn");
await page.waitForFunction(() => !document.documentElement.classList.contains("theme-switch"));
const hdr = await page.$eval(".site-h", (el) => getComputedStyle(el).backgroundColor);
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
  await page.goto(BASE + "/on-tap"); await page.waitForSelector("[data-start]");
  await page.screenshot({ path: `${SHOTS}/review.png` });
  await page.click("[data-start]"); await page.waitForSelector(".ls-body"); await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/review-lesson.png` });
  await page.goto(BASE + "/so-tay"); await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/notebook.png` });
}

// --- collection pages: a layout per kind of collection, group chips
await page.goto(BASE + "/bo-suu-tap/tu-di-cung-nhau");
ok("collection: phrases in two columns of rows", (await page.$$(".col2 .ci")).length > 100);
ok("collection: no filter box (search lives on the welcome page and Từ điển)", !(await page.$("[data-colfilter]")));
await page.locator('[data-chip="take"]').click();
await page.waitForTimeout(800);
ok("collection: a chip jumps to its group, below the sticky bar", await page.evaluate(() => {
  const g = document.getElementById("take").getBoundingClientRect().top, bar = document.querySelector("[data-colbar]").getBoundingClientRect().bottom;
  return g >= bar && g < bar + 80 && document.querySelector('[data-chip="take"]').hasAttribute("aria-current");
}));
await page.goto(BASE + "/bo-suu-tap/tu-tuong-thanh");
ok("collection: sound words have a listen button", (await page.$$(".col2 li.say button[data-say]")).length > 20);
await page.goto(BASE + "/bo-suu-tap/ho-tu");
ok("collection: word families are a table by part of speech", (await page.$$("table.fam tbody tr")).length > 20 && (await page.$$("table.fam th")).length >= 4);
await page.goto(BASE + "/bo-suu-tap/tu-de-nham");
ok("collection: confused words are compare cards", (await page.textContent(".cmp .cmp-h")).includes("↔"));
await page.goto(BASE + "/bo-suu-tap/cach-noi-thay-the");
ok("collection: alternatives run from mild to strong", (await page.$$(".lad .lad-w")).length > 60);

// --- works without JavaScript (search engines, slow phones)
const nojs = await browser.newContext({ javaScriptEnabled: false });
const p2 = await nojs.newPage();
await p2.goto(BASE + "/e/no-rush");
ok("no-JS: entry readable (examples visible)", (await p2.$eval(".exs li", (el) => getComputedStyle(el).opacity)) === "1");
await p2.goto(BASE + "/");
ok("no-JS: Câu hôm nay shows its English", await p2.isVisible("#today .hw"));
await p2.goto(BASE + "/chu-de/cafe");
ok("no-JS: category lists entries", (await p2.locator(".er").count()) >= 10);

// --- mobile layout
const mob = await browser.newContext({ viewport: { width: 375, height: 760 } });
const p3 = await mob.newPage();
await p3.goto(BASE + "/e/thats-a-deal-breaker-for-me");
const overflow = await p3.evaluate(() => document.documentElement.scrollWidth - innerWidth);
ok("mobile: no sideways scrolling", overflow <= 0, `overflow ${overflow}px`);
if (SHOTS) await p3.screenshot({ path: `${SHOTS}/entry-mobile.png` });

ok("no JavaScript errors in the console", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
