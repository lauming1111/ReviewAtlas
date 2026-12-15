# Review Atlas uninstall survey endpoint

A small Cloudflare Worker with a D1 database. The survey page (`docs/uninstall.html`) posts to it when
someone removes the extension and presses Send. It is a separate package: the extension build never
touches it.

- `POST /` stores one answer: the reasons picked, an optional note, the extension version, the
  install-age range, whether a summary ever worked and the UTC date.
- `POST /event` counts that the survey page was opened: once per visit, with the day, version,
  install-age range and used flag, in `daily_counts`. The Worker also counts its own 400/413/500
  answers there, so a broken page shows up instead of vanishing.
- The caller's IP address is the rate-limit key (5 per minute) and nothing else. It is never stored or
  logged, and Workers observability is off in `wrangler.jsonc` on purpose.
- Only the origin in `ALLOWED_ORIGIN` may post. Everything else gets 403.

## Tables

`responses` (migration 0001) holds one row per answer. `daily_counts` (migration 0002) holds one row
per day, event, version, install-age range and used flag, with a count `n`. Events are `open`,
`fail-400`, `fail-413` and `fail-500`. An unknown version, age or used flag is stored as `''`, never
guessed. Bot and flood refusals (403 and 429) are deliberately not counted.

## Local development

```sh
cd survey-worker
npm install
npx wrangler types                      # regenerates worker-configuration.d.ts
npx tsc --noEmit
cp .dev.vars.example .dev.vars          # ALLOWED_ORIGIN=http://localhost:8000
npx wrangler d1 migrations apply review-atlas-survey --local
npx wrangler dev                        # http://localhost:8787
```

Serve the page with `python3 -m http.server 8000 --directory ../docs` and open
`http://localhost:8000/uninstall.html?v=1.5.0`.

## Deploy

Live at `https://review-atlas-survey.sortahub.workers.dev/`, which is the `ENDPOINT` in
`docs/uninstall.html`. The D1 database is already created; a code change only needs:

```sh
cd survey-worker
npx wrangler deploy
```

If wrangler hangs after "Getting User settings" or with no output, set `CLOUDFLARE_ACCOUNT_ID` in
the shell. Its account lookup can stall, and the id skips it.

Migration 0002 adds the new `responses` columns and the `daily_counts` table, so apply it BEFORE the
next deploy — the new INSERT needs the columns:

```sh
npx wrangler d1 migrations apply review-atlas-survey --remote
```

Check the live Worker with the page's real origin. This is the honeypot, so it answers 204 and
writes nothing:

```sh
curl -i -X POST https://review-atlas-survey.sortahub.workers.dev/ \
  -H 'Origin: https://lauming1111.github.io' -H 'Content-Type: text/plain' \
  --data '{"website":"x","reasons":["other"]}'
```

## Reading the answers

```sh
CLOUDFLARE_ACCOUNT_ID=<id> npm run report
```

That prints the totals, the per-version and per-install-age counts, the reasons, the failures and the
latest notes in one call. `--days N` widens the window (default 30), `--notes N` changes how many
notes are listed (default 20), and `--local` reads the local dev database. The raw queries still work
individually:

```sh
npx wrangler d1 execute review-atlas-survey --remote \
  --command "SELECT id, created_on, version, age, used, reasons, note FROM responses ORDER BY id DESC LIMIT 50"
```

Open and failure counts:

```sh
npx wrangler d1 execute review-atlas-survey --remote \
  --command "SELECT day, event, version, age, used, n FROM daily_counts ORDER BY day DESC LIMIT 50"
```

Reason counts:

```sh
npx wrangler d1 execute review-atlas-survey --remote \
  --command "SELECT j.value AS reason, COUNT(*) AS n FROM responses, json_each(responses.reasons) j GROUP BY j.value ORDER BY n DESC"
```

Delete a row: `... --command "DELETE FROM responses WHERE id = 1"`.

## Reasons

The allow-list lives in `src/index.ts` (`REASONS`) and as the checkboxes in `docs/uninstall.html`.
Change both together.
