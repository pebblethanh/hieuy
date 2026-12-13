# Developing HieuY

Static site built with [Astro](https://astro.build), deployed on Vercel, with Supabase for
Google sign-in and notebook sync.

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
| `src/pages/` | One file per page. `e/[slug].astro` makes a page for every entry, `chu-de/[id].astro` one per topic. |
| `src/lib/store.js` | Notebook storage and sync (favourites, lists, "Câu của tôi", review progress). Read the comment at the top. |
| `src/lib/remote.js` | The Supabase calls the store makes. |
| `src/lib/search.js`, `srs.js` | Search ranking; spaced-repetition scheduling. |
| `src/layouts/Base.astro` | The app frame on every page: sidebar (desktop), top bar, tab bar (phones). The window never scrolls; panels inside do. |
| `src/components/Lookup.astro` | The list + phrase screen used by the home, topic and phrase pages. |
| `src/lib/views.js` | HTML pieces used both at build time and in the browser (rows, the phrase panel), so both look the same. |
| `src/scripts/` | Browser code: `lookup.js` (search, list, phrase panel), `book.js`, `review.js`, `legal.js`, plus `core.js` (sign-in, account menu, theme, speech). |
| `src/styles/global.css` | All styles, in numbered sections listed at the top of the file. |
| `src/config.js` | Supabase URL + publishable key, contact email. |
| `supabase/` | Database schema and migrations. |

## Adding or editing entries

The dictionary lives in Supabase, in the `categories` and `entries` tables. Edit them in
Supabase → Table Editor (one row at a time, or Import data from CSV for many). Every page is
built from those tables, and a database trigger asks Vercel to rebuild the site after each
save, so a change is live about a minute later.

- **New entry:** fill in `id` (e.g. `cafe-11`), `category_id`, `kind` (`c` cụm từ / `w` từ),
  `register` (1 thân mật, 2 trung tính, 3 trang trọng), `en`, `vi`, `use_note`, `examples`
  (`[["English", "Tiếng Việt"], ...]`) and `similar_phrases`. Leave `slug` empty: it is made
  from the English text. `sort` sets the order within a topic (empty = last).
- **Don't change a `slug`** once an entry is live: it is the page address.
- **Don't delete entries** people may have saved; their favourites and list items go with them.
- If an edit has a problem (an example without a translation, say), the rebuild stops and the
  site stays on the last good version. `npm run check-content` shows the problems; Vercel's
  deployment log shows them too.

Automatic rebuilds need a Vercel deploy hook stored in the database once; see
`supabase/migrations/20261214b_rebuild_on_content_change.sql`. Without it, redeploy from
Vercel by hand after editing.

`tests/fixtures/phrases.json` is a snapshot used by the tests only; the site never reads it.

## Database changes

`supabase/schema.sql` is the starting schema; `supabase/migrations/` holds the changes since,
in name order. For the live project, run each new migration once in Supabase → SQL Editor.
They are safe to run twice.

## Tests

- `npm test`: unit tests, no setup needed.
- `tests/sql/run.sh`: applies the schema and migrations to a scratch Postgres database and
  checks the security rules and account deletion. Needs `psql` pointing at a local server
  (`PGHOST`, `PGPORT`, `PGUSER`).
- `tests/remote.int.test.js`: the real Supabase client against a local PostgREST (the server
  behind Supabase's REST API). Skipped unless `SUPABASE_TEST_URL` is set; `tests/sql/it-db.sh`
  builds the database it needs.
- `tests/e2e/smoke.mjs`: drives the built site in Chromium (search, entry page, notebook,
  review, old links, no-JavaScript, mobile). Run `npm run build && npm run preview`, then
  `node tests/e2e/smoke.mjs`.
