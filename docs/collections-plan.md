# Plan: collections (Bộ sưu tập)

**Status: built (December 2026), all four phases at once, in batch 7.** See "What was built"
at the end for where it differs from the plan below: there is no `collections` table, and the
sizes are smaller. To add more, see "Adding to a collection" in `DEVELOPING.md`.
Batch 9 added 417 entries and tagged 37 more topic phrases. The collections now hold: Thành ngữ
123, Từ đi cùng nhau 116, Cụm diễn đạt 105, Tiếng lóng 98, Từ tượng thanh 86, Từ nối hội thoại
84, Cấu trúc diễn đạt 75, Từ dễ nhầm 46, Họ từ 45, Cách nói thay thế 38 (the last three are sets).

## Goal

Beyond topic phrases (Chủ đề) and phrasal verbs (Cụm động từ), give HieuRoi ten collections of
other things worth knowing:

| # | Collection | Vietnamese name | Id | Shape |
|---|---|---|---|---|
| 1 | Idioms | Thành ngữ | `thanhngu` | phrase |
| 2 | Collocations | Từ đi cùng nhau | `kethop` | phrase |
| 3 | Slang | Tiếng lóng | `tienglong` | phrase |
| 4 | Synonyms & alternatives | Cách nói thay thế | `dongnghia` | set |
| 5 | Expressions | Cụm diễn đạt | `bieudat` | phrase |
| 6 | Discourse markers | Từ nối hội thoại | `tunoi` | phrase |
| 7 | Onomatopoeia | Từ tượng thanh | `tuongthanh` | phrase |
| 8 | Word families | Họ từ | `hotu` | set |
| 9 | Commonly confused words | Từ dễ nhầm | `denham` | set |
| 10 | Idiomatic patterns | Cấu trúc diễn đạt | `cautruc` | phrase |

**Phrase-shaped** collections hold ordinary entries: a headword with IPA, meaning, usage note,
examples and similar phrases. That is the same shape as today's phrases, so the existing entry
page, search, notebook, review and audio work with small additions.

**Set-shaped** collections hold one entry per group of words: a ladder, a word family or a pair
that people mix up. They need a new `items` field and their own page layout.

## What exists today (December 2026)

- **Tables.** `entries` has one `category_id`. The 26 topics are categories, and **the owner
  has said they are fixed: don't add or rename topics.** Phrasal verbs are a 27th, hidden
  category, `dongtu`. `CATS` in `src/lib/content.js` filters it out, and it has its own pages
  at `/cum-dong-tu`.
- **Subtopics.** Each topic has 2–4 groups in `src/lib/subs.js`, stored as the entry's `s`
  field (column `sub`).
- **Content tool.** New content goes through `scripts/content-add.mjs` (see DEVELOPING.md):
  - a batch file produces a safe-to-rerun migration and refreshes `tests/fixtures/phrases.json`;
  - **English must be unique across the whole dictionary**;
  - `fix` changes existing entries without overwriting hand edits made in Supabase.
- **Audio.** Recorded by `scripts/tts/generate.py`. `sentences()` reads each entry's `en`, the
  English of each example, and `sim`. New fields must be added there or they get no audio.
- **Already in the dictionary.** Some of the collection material exists as topic phrases:
  - 19 slang words in Mạng xã hội → Tiếng lóng Gen Z (`mxh`, sub `long`): ghost, low-key,
    No cap., It's a vibe., Spill the tea., rizz…
  - expressions such as Fair enough., It depends., No wonder., I'm all ears., Same here.,
    spread over Phản ứng, Đồng ý, Động viên and other topics;
  - a few idioms inside sentences, such as "I'm feeling under the weather.".

  These must be **tagged** into collections, not added again. The generator would reject the
  duplicate English anyway.

## Design

### Membership: `cols`

Each entry gets `cols`: a list of `"<collection>/<group>"` strings, for example
`["bieudat/dongy"]`.

- An entry can sit in its topic **and** in one or more collections. "Fair enough." stays in
  Phản ứng and also appears in Cụm diễn đạt.
- A collection page lists every entry whose `cols` names it, grouped by the part after the `/`.
- The groups of each collection are listed in a new `src/lib/collections.js`, which works like
  `subs.js` and holds the order, Vietnamese names and validation. The generator rejects an
  unknown collection or group.

### Home category for new items

Every entry still needs a `category_id`.

- A new item that fits a topic and subtopic naturally goes there and is tagged. A new slang
  word could go to `mxh`/`long`.
- An item that fits no topic is stored under a **hidden home category with the collection's
  id**: `thanhngu`, `kethop`, `tunoi` and so on, just as `dongtu` works for phrasal verbs.
  Hidden categories never appear on Chủ đề.
- Generalise the filter in `content.js` from "not `dongtu`" to "not a collection's home and not
  `dongtu`".
- Grouping inside a collection always comes from `cols`, never from `s`, so tagged and native
  entries behave the same.

### Set-shaped entries: `items` and `mistakes`

- `items`: an ordered list of members. Each member has `w` (the word), `ipa`, `vi` and `ex`
  (`[en, vi]`), plus fields that depend on the collection:
  - **Cách nói thay thế:** `lvl` (1–5, how strong), `r` (register) and `note` (the nuance
    compared with its neighbours). The entry's `en` names the set, e.g.
    "happy → glad → delighted → thrilled".
  - **Họ từ:** `pos` (`v` / `n` / `adj` / `adv`).
  - **Từ dễ nhầm:** `rule`, a one-line rule for when to use this word and not the other.
- `mistakes`: a list of `[wrong, right, why]` entries for common errors Vietnamese speakers
  make. Used by Từ dễ nhầm and Từ đi cùng nhau, for example
  `["do a decision", "make a decision", "decision đi với make, không đi với do"]`. The wrong
  form is shown struck through and is **never recorded as audio**.

### Database sketch (one migration, safe to run twice)

```sql
create table if not exists collections (
  id text primary key,
  name text not null,            -- Vietnamese name shown on the site
  en_name text not null,         -- "Idioms"
  intro text not null,           -- one or two sentences for the collection page
  shape text not null check (shape in ('phrase','set')),
  sort int not null default 0
);
alter table collections enable row level security;
-- plus the same public-read policy that categories has

alter table entries add column if not exists cols text[] not null default '{}';
alter table entries add column if not exists items jsonb;
alter table entries add column if not exists mistakes jsonb;
create index if not exists entries_cols_idx on entries using gin (cols);
-- insert the hidden home categories (thanhngu, kethop, ...) like dongtu
```

Check against `tests/sql/` the same way as earlier migrations:
- a fresh database;
- the migration run twice;
- a hand edit that must survive a re-run.

## Code checklist

| Where | Change |
|---|---|
| `supabase/migrations/…_collections.sql` | Tables and columns above, hidden home categories, read policy. |
| `src/lib/collections.js` (new) | `COLLECTIONS` (id, names, shape, groups), `isCol`, `colName`, `groupByCol`. Tests like `tests/subs.test.js`. |
| `scripts/content-add.mjs`, `content-sql.mjs`, `check-content.mjs` | Columns `cols`, `items`, `mistakes`. Validate collection and group ids, item fields for each shape, and that set entries have ≥2 items. `fix` can set `cols`, so existing entries can be tagged. |
| `src/lib/load-content.js` | Read the new columns, and the `collections` table if it exists. Keep the existing retry-without-column fallback. |
| `src/pages/phrases.json.js` | Include `cols`, `items` and `mistakes`, so the browser's search and review see them. |
| `src/lib/content.js` | `COLS`, `byCol(id)`, hidden-category filter. Decide whether collection-only entries count in the homepage "N câu" figure (see Questions). |
| `src/lib/search.js` | Index `items[].w` and `items[].vi`, so "delighted" or "thất vọng" finds the ladder. Index the fixed words of a pattern, not the slot markers. |
| `src/pages/bo-suu-tap/index.astro` (new) | A card for each collection (icon, name, one-line intro, count), plus a card linking to Cụm động từ. |
| `src/pages/bo-suu-tap/[id].astro` (new) | Like the topic page: jump chips and grouped sections. Set entries show as compact rows, e.g. "happy → glad → delighted → thrilled". |
| `src/pages/e/[slug].astro` | Collection chips in the tags and breadcrumb. A layout for each set shape: ladder with strength bars, family table by part of speech, side-by-side comparison, and a ✗/✓ mistakes box. Slots in patterns styled like `.obj` in phrasal verbs. |
| `src/lib/icons.js` | One icon for each collection, in the same style as the topic icons. |
| `src/layouts/Base.astro` | Footer link "Bộ sưu tập". Header and phone tab bar: see Questions. |
| Homepage | A feature card like `PvFeature` that rotates through collections. |
| `scripts/tts/generate.py` | `sentences()` also reads `items[].w`, `items[].ex[0]` and the right form in `mistakes`, never the wrong one. |
| Review (`src/lib/srs.js`, `on-tap`) | Phrase-shaped entries work as they are. Set-shaped ones stay out of review until the owner decides (see Questions). |
| `DEVELOPING.md` | Document `cols`, the shapes and the batch commands. |

## Content rules

- **Original writing.** Write every entry new. Don't copy phrasebooks, dictionaries or
  websites: that is a copyright problem, and this environment can't browse anyway.
- **House style.** Same as the existing entries:
  - American IPA with weak forms and syllable dots;
  - Vietnamese with "mình" in casual speech;
  - `alts` with at least 2 other ways Vietnamese people say it;
  - a usage note that says when to use it;
  - two examples, with dialogue examples written as `A — B`;
  - at least one similar phrase.
- **Tag before adding.** Search the fixture for the English first, and tag the existing entry
  with a `fix` that sets `cols`.
- **What each collection needs:**
  - **Thành ngữ:** the literal and the real meaning. If Vietnamese has a matching idiom, put
    it first in `alts` (piece of cake → "dễ như ăn kẹo"; once in a blue moon → "năm thì mười
    họa"). Note which idioms sound dated.
  - **Từ đi cùng nhau:** give the head word and its partner, and at least one `mistakes` row
    showing the word-by-word translation Vietnamese speakers produce. Groups: make / do /
    take / have / get + noun, adjective + noun, adverb + adjective, verb + adverb.
  - **Tiếng lóng:** who says it (Gen Z, the internet, American or British) and how casual it
    is, with a "cẩn thận" note for anything rude or risky at work. Set the register to 1.
    Drop words that are already dated.
  - **Cách nói thay thế:** put the set in order of strength or formality, and give each member
    a nuance note against its neighbour. A plain list of synonyms isn't enough.
  - **Cụm diễn đạt:** most of these already exist, so tag first. Add only the common ones that
    are missing ("That's the point.", "Point taken." …).
  - **Từ nối hội thoại:** group by job: mở đầu, thêm ý, chuyển ý, đối lập, giải thích, tóm lại,
    kết thúc. Examples need two sentences so the marker's job is visible. Note where it sits in
    the sentence.
  - **Từ tượng thanh:** group by source (nước, va chạm, động vật, máy móc, con người). Say
    whether it is also a verb ("bees buzz", "the kids splashed").
  - **Họ từ:** at least 3 forms, a part-of-speech label on each, and a note when stress moves
    (PHOtograph → phoTOgraphy).
  - **Từ dễ nhầm:** a one-line rule for each word, examples side by side, and the mistake
    Vietnamese speakers actually make.
  - **Cấu trúc diễn đạt:** write the pattern with clear slots (`There's no point in + V-ing`,
    `The more …, the more …`), give 3–4 examples that fill the slots differently, and explain
    the grammar in one line.

## Phases

Each phase is one content batch, built the same way as batch 6:
- a batch file and a generated migration, checked by re-running and comparing md5;
- the Postgres tests: fresh database, run twice, hand edit kept;
- vitest, a build with the link and title check, the smoke test, and screenshots on desktop,
  phone and dark mode;
- a commit and push to the working branch, then the SQL and Record audio steps listed for the
  owner.

**Merge to main only when the owner says so.**

| Phase | What | Rough size | Status |
|---|---|---|---|
| 1 | Groundwork (schema, generator, `collections.js`, pages, search, audio script) and the two cheapest collections: **Tiếng lóng** (tag 19, add ~30) and **Cụm diễn đạt** (tag ~40, add ~30) | ~60 new, ~60 tagged | done |
| 2 | **Thành ngữ** (~80), **Từ đi cùng nhau** (~120, with `mistakes`), **Từ nối hội thoại** (~45) | ~245 | done |
| 3 | **Cấu trúc diễn đạt** (~50, slot styling), **Từ tượng thanh** (~40) | ~90 | done |
| 4 | Set-shaped: `items` and the three layouts. **Từ dễ nhầm** (~50), **Cách nói thay thế** (~35 sets), **Họ từ** (~50) | ~135 sets | done |

Phase 1 is the hard part. Once the groundwork is in, each later collection is mostly writing.
Phase 4 can't start before Phase 1, but it can come before 2 or 3 if the owner prefers.

## Questions for the owner (answered with defaults; see the end)

1. **Navigation.** Keep the header at four items and reach Bộ sưu tập from the footer, the Chủ
   đề page and a homepage card? Or add a fifth header item? A fifth item may crowd the phone tab
   bar.
2. **Review.** Should set-shaped entries be in Ôn tập? Possible cards: "xếp theo mức độ", or
   "chọn từ đúng" for Từ dễ nhầm.
3. **Homepage count.** Should collection items count in the homepage "N câu" figure, or get
   their own figure ("80 thành ngữ")?
4. **Order.** Which order should collections appear in on the index?
5. **Rude slang.** Include mild swear words with a warning, or leave them out?

## What was built

**Differences from the plan.**
- **No `collections` table.** A collection's name, English name, intro, icon and groups live in
  code, in `src/lib/collections.js`. The database has only the three new entry columns
  (`cols`, `items`, `mistakes`) and one hidden home category per collection, like `dongtu`.
  Changing a name or an intro is a code change, not SQL.
- **All four phases in one batch.** `supabase/content/batch-7.mjs` reads one file per
  collection from `supabase/content/col/` plus `col/tags.mjs`, and generates
  `supabase/migrations/20261221_collections.sql` (271 new entries, 91 tags of topic phrases).
- **Smaller than planned.** Counts below. Each collection can grow with later batches.

| # | Collection | Own items | Tagged topic phrases | On the page |
|---|---|---|---|---|
| 1 | Thành ngữ | 45 | 21 | 66 |
| 2 | Từ đi cùng nhau | 42 | 5 | 47 |
| 3 | Tiếng lóng | 18 | 27 | 45 |
| 4 | Cách nói thay thế | 17 ladders | 0 | 17 |
| 5 | Cụm diễn đạt | 19 | 29 | 48 |
| 6 | Từ nối hội thoại | 32 | 5 | 37 |
| 7 | Từ tượng thanh | 29 | 0 | 29 |
| 8 | Họ từ | 19 families | 0 | 19 |
| 9 | Từ dễ nhầm | 22 | 0 | 22 |
| 10 | Cấu trúc diễn đạt | 28 | 4 | 32 |
| | **Total** | **271** | **91** | **362** |

**Answers used for the five questions** (defaults; easy to change):
1. **Navigation.** First shipped with the header at four items; the owner found the
   collections hard to find, so (December 2026) Bộ sưu tập became a fifth header item. On
   screens up to 860px the five items are a tab bar at the bottom with icons. Cụm động từ pages
   light up Bộ sưu tập. A shelf of tiles (`src/components/ColShelf.astro`: the 10 collections,
   Cụm động từ and "Xem tất cả") sits on the welcome page, Từ điển and Chủ đề, and a search that
   names a collection ("thanh ngu", "slang", "phrasal verb") shows it above the results
   (`findCols` and each collection's `kw` keywords).
2. **Review.** Every entry is in Ôn tập, sets included. A set's card shows its words in order
   (`happy → glad → …`, `say vs tell`), and Nghe reads them one after another.
3. **Homepage count.** "N câu" still counts topic phrases only; a separate figure shows
   "10 bộ sưu tập".
4. **Order.** The order of the owner's list (Idioms first, Idiomatic patterns last).
5. **Rude slang.** Left out.

**Pages.**
- `/bo-suu-tap`: a card per collection with three samples, and a last card for Cụm động từ.
- `/bo-suu-tap/<slug>`: grouped like a topic page, own items first; a topic phrase tagged in
  shows its topic's name on the row. A pager links to the previous and next collection.
- Entry pages: a ladder (`ol.ladder`, strength bars), a family (`ol.fam`, coloured part of
  speech), or a comparison (`.cmp`, side-by-side cards); a "Lỗi hay gặp" list for `mistakes`;
  slot styling and a key line for patterns; "Có trong bộ sưu tập" chips on tagged phrases.
- The generator checks a ladder goes from weak to strong (`lvl` never goes down).
