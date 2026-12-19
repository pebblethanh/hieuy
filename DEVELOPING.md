# Developing HieuRoi

Static site built with [Astro](https://astro.build), deployed on Vercel, with Supabase for
Google sign-in and notebook sync.

The site was called HieuY before. Internal names keep that spelling on purpose: browser storage
keys (`hieuy:guest`, `hieuy:progress:u:<id>`, `hieuy-theme`…, renaming them would lose what people
saved), `HIEUY_CONTENT_FILE`, the npm package and the repository.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # reads the dictionary from Supabase, checks it, builds into dist/
npm test           # unit tests (sync engine, search, review scheduling, data checks)
```

## Where things are

| Path | What |
| --- | --- |
| `src/lib/load-content.js` | Reads the dictionary from Supabase at build time and checks it. |
| `src/pages/` | One file per page: `index.astro` (welcome), `tu-dien.astro` (dictionary search), `gioi-thieu.astro` (about), `dang-nhap.astro` (sign-in). `e/[slug].astro` makes a page for every entry, `chu-de/[id].astro` one per topic (`chu-de/[id]/[p].astro` for page 2 on). |
| `src/components/PageHead.astro` | The header every page starts with: label or breadcrumbs, big title, one line. |
| `src/lib/store.js` | Notebook storage and sync (favourites, lists, "Câu của tôi", review progress). Read the comment at the top. |
| `src/lib/remote.js` | The Supabase calls the store makes. |
| `src/lib/search.js`, `srs.js` | Search ranking; spaced-repetition scheduling. See "How search works" below. |
| `src/lib/daily.js`, `daily-views.js`, `src/scripts/daily.js` | Câu hôm nay and Gợi ý hôm nay (welcome page): which phrase and picks for a date, their HTML, and the browser side. See "Câu hôm nay" below. |
| `src/lib/book-views.js`, `src/scripts/book.js` | Sổ tay: the rules (saved count, learning state, sort orders, dictionary matches for "Câu của tôi") and their HTML, and the browser side. See "Sổ tay" below. |
| `src/lib/lesson.js`, `lesson-views.js`, `src/scripts/review.js` | Ôn tập lessons: which phrases a lesson covers, the exercises for each (no DOM, tested), their HTML, and the lesson runner. See "Ôn tập" below. |
| `src/lib/progress.js`, `src/scripts/sfx.js` | Ôn tập XP, daily goal and streak (kept per account on the device, tested), and the small sounds made in the browser. |
| `src/scripts/progress-sync.js`, `src/scripts/mic.js` | Keeping XP and streak in the account (`learning_stats`), and the browser's speech recognition for Nói thử. |
| `src/lib/col-views.js`, `src/scripts/colpage.js` | Collection pages (`bo-suu-tap/[slug].astro`): the HTML for each layout, and the group chips. See "How a collection page looks" below. |
| `src/scripts/suggest.js`, `src/lib/recent.js` | The live suggestion list under a search box (welcome page, quick search) and the recent searches kept on the device. |
| `src/scripts/` | Browser code, one file per page plus `core.js` (sign-in, account menu, speech). `core.js` loads the Supabase library only when there may be a session (a saved one, a return from Google, the sign-in page) or the visitor presses sign in, so guests never download it. |
| `src/lib/audio.js`, `scripts/tts/` | Recorded audio: clips in `public/audio`, made with Kokoro. See `scripts/tts/README.md`. |
| `src/lib/scenes/` | Welcome-page scenes (Hà Nội, Hội An, Paris, New York, London): `meta.js` lists them, `art.js` draws them, served as `/scenes/<id>.svg`. Each has a day and a night (dark theme) look. |
| `src/config.js` | Supabase URL + publishable key, contact email. |
| `supabase/` | Database schema and migrations. |

## How search works

`src/lib/search.js` ranks entries for a query, typed with or without accents:

- **Words match from their start**, never mid-word ("qua" finds "quá", not "quan"). Only the
  last word may be unfinished (you are still typing it); earlier words must be whole.
- **Score tiers** (`tier()`): the English or Vietnamese equal to the query beats one that starts
  with it, which beats all the words in the headline, then in the Vietnamese, then in notes, then
  only in examples. With 5+ good results, example-only matches are dropped.
- **Filler words** ("đang", "quá", "mình", "nhé", "I'm", "the", ...) may be missing from a match,
  so "đang buồn quá" still finds "bummed"; a filler that is present nudges the entry up.
- **Typos**: with no results and an unknown word, `searchPlus()` swaps it for the nearest known
  word (one or two slips, swapped letters count once, same accents preferred) and says so:
  "Đang hiện kết quả cho …". Still nothing: the closest partial matches ("Gần giống").
- A few synonym pairs (đến/tới, muộn/trễ, ...) are tried when results are thin.

`tests/search-quality.test.js` holds real queries and the entry each must find (a leading `!`
means it must be first). When you change ranking, run it; when a query gives a bad result, add
it there first.

On screen: Từ điển (`src/scripts/home.js`) shows a "Khớp nhất" card for a clear winner,
filter tabs by kind, and highlights the matched words (`markWords` in `src/lib/text.js`). The
header's Tra nhanh button, `/` or Ctrl/⌘ K opens a quick search panel on any page (`core.js`);
on Từ điển and the welcome page they jump to that page's own box.

## Câu hôm nay and Gợi ý hôm nay

- **Which phrase**: `src/lib/daily.js` keeps a pool of good daily phrases (a full sentence from an
  everyday topic, with IPA and 2+ examples, short enough for the card, no templates), orders it by a hash of each id and
  spreads it so two days in a row never share a topic. A phrase repeats only after the whole pool.
  The build and the browser get the same phrase for the same date; the browser uses the visitor's.
- **The card** shows the phrase, how it sounds, its meaning and its shortest example, and keeps
  one height whatever the phrase (the pool only takes phrases that fit, CSS clamps the rest), so
  ‹ › between the last 7 days never moves the page. "Ôn tập" adds the phrase to today's review
  (box 0, due today); 0.7× plays it slowly.
- **The picks**: two more from today's topic, a phrasal verb, a collection entry and one from
  another topic. Saved entries are left out (as they were when the page loaded, so saving one
  doesn't make it vanish); "Đổi gợi ý" draws another set. They show on the welcome page only.

`tests/daily.test.js` checks these rules.

## Sổ tay

- **Summary strip**: phrases saved (favourites and lists, each once), due for review today (a link
  to `/on-tap?bo=all`), known (box 4+), "Câu của tôi". Hidden while the notebook is empty.
- **Chips** pick Yêu thích, a list or Câu của tôi; "+ Danh sách mới" makes a list. A list can be
  renamed (the `list+` operation with the same id, an upsert) or deleted.
- **Rows**: listen, add to lists (a panel under the row), remove with "Hoàn tác" in the toast
  (`toast(msg, { action, onAction })` in `core.js`). Each shows its Ôn tập state: Mới, Cần ôn,
  Đang nhớ, Đã thuộc. Sort: newest saved, A–Z, needs review first.
- **Ôn danh sách này** opens `/on-tap?bo=<list id|fav|all>`; Ôn tập takes the deck from `bo`.
- **Câu của tôi**: while typing the Vietnamese, strong search hits are offered; picking one fills
  the English and ties the sentence to that entry by storing the entry's address
  (`<origin>/e/<slug>`) in its `link` field, so no database change was needed. A tied sentence
  shows the entry with its IPA and sound. Untied sentences without English show suggestions
  with "Dùng câu này". A filter shows those still without English.
- **Sao chép** copies the part on screen as text, one `English — Vietnamese` line a phrase.
- **Signed out**, Sổ tay works on the device (`hieuy:guest`) and shows no Ôn tập states, only
  the saved and "Câu của tôi" counts, with a note that an account keeps them and is needed for
  Ôn tập. Signed in with guest data the person chose to keep on the device (see "Accounts on a
  shared device"), a note offers "Thêm vào tài khoản".

## Adding or editing entries

The dictionary lives in Supabase, in the `categories` and `entries` tables. Edit them in
Supabase → Table Editor (one row at a time, or Import data from CSV for many). Every page is
built from those tables, and a database trigger asks Vercel to rebuild the site after each
save, so a change is live about a minute later.

- **New entry:** fill in `id` (e.g. `cafe-11`), `category_id`, `kind` (`c` cụm từ / `w` từ),
  `register` (1 thân mật, 2 trung tính, 3 trang trọng), `en`, `vi`, `use_note`, `examples`
  (`[["English", "Tiếng Việt"], ...]`) and `similar_phrases`. Leave `slug` empty: it is made
  from the English text. `sort` sets the order within a topic (empty = last).
- **`vi_alts`: the other ways Vietnamese people say it.** This is what makes search work for
  real queries: someone types “bận quá”, “toang” or “seen không rep”, not the textbook meaning.
  Add the everyday, spoken and social-media wordings (3–6 is plenty). They show on the entry
  page as “Người Việt cũng nói”. Teen-code spellings (khum, ko, j, z, đc, ny…) are understood by
  search already (`src/lib/search.js`), so there's no need to list those.
- **Write the Vietnamese the way people talk.** Casual phrases use “mình”, not “tôi”.
- **Don't change a `slug`** once an entry is live: it is the page address.
- **Don't delete entries** people may have saved; their favourites and list items go with them.
- If an edit has a problem (an example without a translation, say), the rebuild stops and the
  site stays on the last good version. `npm run check-content` shows the problems; Vercel's
  deployment log shows them too.

Automatic rebuilds need a Vercel deploy hook stored in the database once; see
`supabase/migrations/20261214b_rebuild_on_content_change.sql`. Without it, redeploy from
Vercel by hand after editing.

`tests/fixtures/phrases.json` is a snapshot used by the tests and offline builds
(`HIEUY_CONTENT_FILE=tests/fixtures/phrases.json npm run build`); the live site never reads it.

**Big batches** are easier to write and review as files than in the Table Editor:
`supabase/content/*.mjs` hold the everyday-Vietnamese topics added in December 2026 and the
fixes to the first 100 entries. `npm run content-sql` checks them and writes
`supabase/migrations/20261215_everyday_content.sql` (run that in the SQL Editor) and the
fixture. Fixes only apply where the text is still the original, so your own edits are kept.
That batch has been run; don't run `content-sql` again.

Later batches use `scripts/content-add.mjs`: a batch file lists new topics (and where each goes)
and new phrases for any topic, and the script numbers them after the existing ids, refuses any
English phrase already in the dictionary, and writes one migration plus the fixture. Batch 2
(December 2026: Gọi điện, Nhờ vả, Hẹn, Động viên, Phàn nàn, and more Sức khỏe and Tiền bạc):

    node scripts/content-add.mjs supabase/content/batch-2.mjs supabase/migrations/20261216_more_phrases.sql

Re-running it after editing the batch is safe: it recognises its own entries by the ids in the
migration it wrote. `tests/sql/run.sh` applies every migration to a scratch Postgres twice.

**Phrasal verbs** (Cụm động từ, batch 3) are the category `dongtu`, but the site shows them as
their own section, not as a topic: `/cum-dong-tu` lists them grouped by verb, verbs with 3 or
more get a page (`/cum-dong-tu/get`), and topic lists and counts leave them out
(`src/lib/content.js`: `CATS` is topics only, `PV` the phrasal verbs). To add one, put a new
entry in category `dongtu` whose English is the bare phrasal verb, lowercase, with `someone` or
`something` where the object goes: `pick someone up` (it can split), `look after someone` (it
can't), `get up` (no object). The verb is the first word; the entry page works out the
"Tách được / Không tách" note and finds other sentences in the dictionary that use it
(`src/lib/phrasal.js`). Make sure the examples use the phrasal verb (a test checks).

    node scripts/content-add.mjs supabase/content/batch-3.mjs supabase/migrations/20261217_phrasal_verbs.sql

**Corrections** to phrases already in the dictionary go in a batch's `fix` export:
`{ "khen-01": { en: "…", ipa: "…", ex: [...] } }`, with the same field names as new entries
(plus `slug`, to give a renamed phrase a matching URL). The migration changes a field only
where Supabase still holds the value the script saw, so an edit you made by hand in the Table
Editor is kept; its last query reports how many corrections were applied. Batch 4 (December
2026) filled every topic to 20 phrases and corrected 17 entries after an editor's read-through:

    node scripts/content-add.mjs supabase/content/batch-4.mjs supabase/migrations/20261218_fill_topics_and_fixes.sql

**Subtopics.** Each topic is split into 2 to 4 groups, listed in `src/lib/subs.js` (id and
Vietnamese name, in display order). A phrase's group is its `s` field (column `sub` in
Supabase). The topic page `/chu-de/<id>` shows every phrase under its group heading, with
jump links (`#<sub>`); there are no numbered pages any more (`vercel.json` redirects the old
`/chu-de/<id>/2` URLs). Give every new phrase an `s`; the generator rejects one that isn't in
`subs.js`, and a phrase without one shows under "Khác". To move a phrase, use a fix:
`{ "cafe-03": { s: "ban" } }`. To add a group, add it to `subs.js` first. Batch 5 (December
2026) set the group of all 524 topic phrases and added 269 everyday phrases:

    node scripts/content-add.mjs supabase/content/batch-5.mjs supabase/migrations/20261219_subtopics_and_more.sql

Batch 6 (December 2026) added 10 groups (weather and small talk, group chats, parties, home
cooking, groceries, neighbours and landlords, banking, exercise, learning English, work email),
232 topic phrases and 35 phrasal verbs. It is split over `batch-6a.mjs` to `batch-6e.mjs`;
`batch-6.mjs` merges them. A phrasal verb whose past tense is irregular needs its forms in
`IRREG` in `src/lib/phrasal.js`, or its examples won't be found:

    node scripts/content-add.mjs supabase/content/batch-6.mjs supabase/migrations/20261220_more_everyday.sql

**Collections** (Bộ sưu tập: idioms, collocations, slang and seven more) came in batch 7. The
design is in `docs/collections-plan.md`; names, intros, icons and groups are in
`src/lib/collections.js`. `batch-7.mjs` gathers `supabase/content/col/<collection>.mjs` (new
entries) and `col/tags.mjs` (topic phrases tagged in):

    node scripts/content-add.mjs supabase/content/batch-7.mjs supabase/migrations/20261221_collections.sql

### How a collection page looks

`layoutOf()` in `src/lib/col-views.js` picks the layout from the collection's shape:
- **family** (Họ từ): a table with động từ / danh từ / tính từ / trạng từ columns; on a phone
  each family stacks its forms.
- **compare** (Từ dễ nhầm): one card per set, with each word's rule.
- **ladder** (Cách nói thay thế): the words as pills from mild to strong, darker as they get
  stronger.
- **list**: every other collection. Two columns of headword and meaning; Từ tượng thanh adds
  a listen button to each row.

The group chips stay under the header while you scroll and mark the group in view
(`src/scripts/colpage.js`). There is no filter box here on purpose: searching is the welcome
page's and Từ điển's job.

### Adding to a collection

Write a new batch file in the usual shape; only the fields below are new.
- **A new entry** goes in the collection's hidden category (`topic: "thanhngu"`). Give it
  `cols: ["thanhngu/<group>"]`; the group must be in `collections.js`.
- **A topic phrase** joins a collection with a fix: `{ "mxh-18": { cols: ["tienglong/khen"] } }`.
  It stays in its topic too.
- **A set** (Cách nói thay thế, Họ từ, Từ dễ nhầm) has `items` instead of a single headword:
  - ladder: `{ w, ipa, vi, lvl, note, ex }`, `lvl` 1–5 from weak to strong, never going down;
  - family: `{ w, pos, ipa, vi, ex }`, `pos` one of `v`, `n`, `adj`, `adv`;
  - compare: `{ w, ipa, vi, rule, ex }`.
- **`mistakes`**: `[[wrong, right, why]]`. The wrong form is struck through and never recorded.
- **A pattern** marks the parts you fill in with brackets: `[S + V]`, `[V-ing]`, `[V]`, `[V3]`,
  `[adj]`, `[N]`. A pattern with slots has no IPA and no headword audio.
- An example written `A — B` shows as a two-line chat, so don't use ` — ` in other examples.

**Four examples per phrase** (batch 8). An entry page shows the examples beside a side column
(similar phrases, then "Cùng chủ đề": the next 4 phrases of the topic, or the next 6 of a verb
family, then a link to the rest; `RELATED` in `src/pages/e/[slug].astro`). Four examples fill
that column, so give a new phrase four, each in a different situation. Sets are the exception:
each of their words has its own example, which is plenty. Batch 8 added the missing ones;
`supabase/content/ex/<topic>.mjs` lists them, and `batch-8.mjs` turns them into fixes:

    node scripts/content-add.mjs supabase/content/batch-8.mjs supabase/migrations/20261222_more_examples.sql

That batch is too large for the Supabase SQL Editor in one file (it refuses a query of about
1 MB), so the generator wrote it as `20261222_more_examples-1.sql` … `-4.sql`. Any batch whose
SQL comes out over 400 KB is split like that: run the parts in order, each once. Part 1 holds
the topics; the new entries, then the corrections, are shared out over the parts in order. Each
part is a transaction with its own check row, and only the last fires the site rebuild.

**More collection content** (batch 9): 417 new entries over the ten collections and 37 more topic
phrases tagged in. `batch-9.mjs` gathers `supabase/content/col9/<collection>.mjs` and
`col9/tags.mjs`, the same shape as batch 7 except each item names its group as `g` (and any
other collection/group in `also`):

    node scripts/content-add.mjs supabase/content/batch-9.mjs supabase/migrations/20261223_more_collections.sql

It comes out as `20261223_more_collections-1.sql` and `-2.sql`.

**Batch 10** (December 2026): 122 everyday expressions and current slang people looked for and
didn't find: "make the most of it", "locked in", "Just a heads-up…", "It's been a minute.",
"in a nutshell" and more. Topic phrases are in `batch-10a.mjs` (with `s`); the collections' own
items in `batch-10b.mjs`, one list per collection, each item with its group as `g` (phrasal verbs
under `dongtu`, without one). Before writing a batch like this, check each phrase against
`tests/fixtures/phrases.json` (English and `sim`), since the generator only refuses the exact
same English:

    node scripts/content-add.mjs supabase/content/batch-10.mjs supabase/migrations/20261225_batch10_expressions.sql

**Audio** for new or edited sentences: run **Actions → Record audio** on GitHub, then merge the
branch it makes. Until then those sentences use the device's voice.

## Database changes

`supabase/schema.sql` is the starting schema; `supabase/migrations/` holds the changes since,
in name order. For the live project, run each new migration once in Supabase → SQL Editor.
They are safe to run twice.

## Ôn tập

Short lessons instead of flashcards. Scheduling is still `srs.js` (boxes and due dates); a lesson
is how a phrase gets asked.

- **Needs an account.** Several people may share one phone, and progress kept only on the
  device can't say whose it is, so Ôn tập is for signed-in people. Signed out, `/on-tap` shows
  a gate (`gateHtml()` in `lesson-views.js`): sign in with Google, or "Thử một bài" — a trial
  lesson of the first unit that grades nothing and saves nothing (no XP, no boxes, no streak);
  its end screen offers sign-in or another trial. The Câu hôm nay "Ôn tập" button and the
  home page review card ask guests to sign in first (`needLogin()` in `core.js`).

- **Deck** (`?bo=`, kept for the tab in `sessionStorage`): `all`, `fav`, a list id, `t:<topic>`,
  `pv` (phrasal verbs), `c:<collection>`. An unknown key falls back to everything.
- **A lesson** takes up to 5 phrases (due first, then new, at most 10 new a day). For each:
  a "Câu mới" card if it was never studied, one *recognise* exercise (pick the English, or hear
  it and pick the meaning) and one *recall* exercise, picked from what the entry has: the
  natural version (from `mistakes`), the missing particle of a phrasal verb, the verb of a
  collocation (Từ đi cùng nhau), a word from a Từ dễ nhầm / Họ từ set in a real example, or the
  sentence built from word tiles. With 3+ phrases there is a match-the-pairs round in between.
  More recall kinds: **Chọn sắc thái** (two phrases of the same meaning from `sim`, different
  formality `r`: which is more casual / more formal), **Xếp từ nhẹ tới mạnh** (a Cách nói thay
  thế scale: 3–4 of its words with distinct `lvl`, put in order) and, for phrases seen a few
  times (box 2+), **Nghe rồi gõ lại** (hear it, type it; `typedMatch` forgives case,
  punctuation, a missing apostrophe and one wrong letter in a word of 4–7 letters, two in a
  longer one, and then shows the spelling).
- **Wrong options** come from the same topic, close in length, never another way to say the same
  thing: same English, listed as similar (`sim`), or a Vietnamese meaning that matches the
  phrase's meaning or alternatives once accents, punctuation and closing particles (à, hả,
  nhé…) are set aside.
- **Grading**: a phrase is graded once all its exercises are done, "knew it" only with nothing
  missed. Missed exercises come back once at the end of the lesson. After checking, the right
  answer is read out (right or wrong), so the feedback bar has no sound button.
- **Start screen**: deck chips (Tất cả, Yêu thích, lists) and "Chủ đề, bộ sưu tập", which opens
  a panel of every topic, phrasal verbs and the collections in the chip style (no native
  select). Then the next lesson with "Học tiếp", "Ôn hôm nay" (only due phrases) and "Luyện
  câu hay sai" (seen phrases in box 0–1); the path (Lộ trình): every topic, phrasal verbs,
  then the collections, each with a ring of phrases learned and "Bài k/n" (5 phrases a
  lesson). Started units, the chosen one and the next new one show; the rest behind "Xem toàn
  bộ lộ trình". The today card: XP ring toward the daily goal, streak, last 7 days, and (folded)
  the goal and the sound switch.
- **Nói thử** (`mic.js`, off by default, only where the browser has speech recognition):
  switched on in the today card's settings, after a note that the browser sends the recording
  to its own recogniser (Google, in Chrome) and HieuRoi keeps nothing. Then each lesson ends with
  one phrase to say. It is never graded and never counts against the phrase: up to 5 guesses
  from the recogniser are compared with `typedMatch`, and either way the sentence is shown and
  read out. "Không nói được lúc này" skips it; a blocked microphone skips it with a note. The
  switch is kept per device. The site's `Permissions-Policy` allows the microphone for itself.
- **XP, goal, streak** (`progress.js`, `localStorage` key `hieuy:progress:u:<user id>`, removed
  on sign-out):
  1 XP a right answer, 2 for a match round with no slip, 5 for finishing, 3 more with nothing
  missed. Goals 20 / 50 / 100 XP a day. The streak counts days in a row with any XP, ending
  today or yesterday (then the start screen and the welcome page ask to keep it). The end
  screen shows XP earned and celebrates a goal reached or a longer streak.
- **Sync** (`progress-sync.js`): signed in, the XP by day, best streak, goal and sound switch
  also live in the `learning_stats` table (one row per user, row-level security, removed with
  the account). On sign-in, after each lesson and after a settings change, the device and the
  account are merged: the bigger XP of each day, the better best streak, and the goal and sound
  switch changed last (`setAt`). Created by `supabase/migrations/20261224_learning_stats.sql`,
  which has to be run once in the Supabase SQL Editor. Until then the site keeps progress on the
  device and stops asking after the first "table missing" answer.
- **Accounts on a shared device** (`signedIn()` in `core.js`): on sign-in, if the device holds
  guest notebook data or progress from before accounts were required (the old `hieuy:progress`
  key), HieuRoi asks "Thêm dữ liệu trên máy này vào tài khoản?" and lists what it found.
  "Thêm vào tài khoản" merges it (`adoptDevice()` → `store.adopt()`); "Không, để lại trên máy"
  keeps it on the device and remembers the answer for that exact data (`hieuy:u:<id>:skip`), so
  it is not asked again until the data changes; Sổ tay still offers to add it later. Nothing is
  merged without asking, and the sign-in page itself never asks (the page it returns to does).
- **Sounds and reactions**: `sfx.js` plays short tones made with Web Audio (right, wrong, end,
  goal) and a light buzz on phones for a wrong answer; all off with the sound switch. The spoken
  answer waits for the chime. Hỏi hops on a right answer, tilts on a wrong one, waves after 3
  right in a row ("3 câu đúng liền"). Animations follow the reduced-motion setting.
- **Keys**: 1–9 pick, Enter checks or continues, Space replays the sound, Backspace takes back a
  tile, Esc leaves (asks first once something is answered). The bottom tab bar, page title and
  footer are hidden during a lesson.

## Tests

- `npm test`: unit tests, no setup needed.
- `tests/sql/run.sh`: applies the schema and migrations to a scratch Postgres database and
  checks the security rules and account deletion. Needs `psql` pointing at a local server
  (`PGHOST`, `PGPORT`, `PGUSER`).
- `tests/remote.int.test.js`: the real Supabase client against a local PostgREST (the server
  behind Supabase's REST API). Skipped unless `SUPABASE_TEST_URL` is set; `tests/sql/it-db.sh`
  builds the database it needs.
- `tests/e2e/smoke.mjs`: drives the built site in Chromium (search, quick search, Câu hôm nay, entry page, notebook,
  the Ôn tập gate and trial, sign-in and the merge question, a full Ôn tập lesson, a shared device, old links,
  no-JavaScript, mobile). Signed-in parts use `tests/e2e/fake-supabase.mjs`, an in-memory stand-in for
  Supabase's REST and auth answers, so no real account or network is needed. Run `npm run build && npm run preview`, then
  `node tests/e2e/smoke.mjs`.
