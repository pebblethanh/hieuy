# Developing HieuY

Static site built with [Astro](https://astro.build), deployed on Vercel, with Supabase for
Google sign-in and notebook sync.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # checks the data, then builds into dist/
npm test           # unit tests (sync engine, search, review scheduling, data checks)
```

## Where things are

| Path | What |
| --- | --- |
| `data/phrases.json` | The dictionary. Single source of truth: every page is generated from it. |
| `src/pages/` | One file per page. `e/[slug].astro` makes a page for every entry, `chu-de/[id].astro` one per topic. |
| `src/lib/store.js` | Notebook storage and sync (favourites, lists, "Câu của tôi", review progress). Read the comment at the top. |
| `src/lib/remote.js` | The Supabase calls the store makes. |
| `src/lib/search.js`, `srs.js` | Search ranking; spaced-repetition scheduling. |
| `src/scripts/` | Browser code, one file per page plus `core.js` (sign-in, account menu, speech). |
| `src/config.js` | Supabase URL + publishable key, contact email. |
| `supabase/` | Database schema and migrations. |

## Adding or editing entries

In a spreadsheet:

```bash
npm run export-csv                 # writes phrases.csv; open in Google Sheets / Excel
npm run import-csv -- phrases.csv  # merges it back into data/phrases.json
```

Leave `id` and `slug` empty on new rows; they are generated. Don't change the `slug` of an
existing entry: it is the page address, and links to it would break. Nothing is saved if a row
has a problem; the import lists what to fix. `npm run check-data` checks the file at any time,
and every build runs it, so bad data never deploys.

New entries must also exist in Supabase before anyone can save them. Either set
`SUPABASE_SERVICE_ROLE_KEY` in Vercel (Production only) so each production deploy copies them
automatically, or run `SUPABASE_SERVICE_ROLE_KEY=... npm run push-content` yourself.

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
