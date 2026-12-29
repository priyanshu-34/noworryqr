# Architecture

One Cloudflare Worker serves two domains, and one D1 (SQLite) database stores everything.

| Domain | Setting | Job |
|---|---|---|
| Main site | `APP_HOST` | Pages, API, login |
| Short domain | `SHORT_HOST` | Sends a scan to the real link |

## Flows

**Scan.** `GET /Ab3xK9p` on the short domain finds the code by primary key and answers with a 302 that is never cached, so an edit works at once. The scan is counted after the answer is sent. If counting fails, the redirect still works.

**Create.** Bot check, limit, link rules, link check, then one insert. If the link check does not answer, nothing is saved. Without login, the browser gets a secret key in a cookie, and the database keeps only its hash. Signing in from that browser moves the code into the account.

**Edit.** The same link checks, then one update. Only the first 3 codes in an account can be edited. This closes a way around the limit: signing out, making a code and signing in again.

**Every hour.** Delete expired limits and old reports, send alerts, and re-check the links that were checked longest ago. A link that gives no answer waits for its next turn.

**Fixed codes.** The browser draws them. Without login, WiFi passwords and contacts never reach the server. With login, `POST /api/saved` keeps each new one in the account, encrypted with `CONTENT_KEY`. They do not count towards the 3 editable codes.

**Designs.** The browser draws colours, logos and frame text. For signed-in users, `PUT /api/designs/<code ID>` keeps them, encrypted with `CONTENT_KEY`, in a table of their own, so a scan never reads them. The home page saves a moment after the last change. My codes loads each design when its code is near the screen, and can change it. Without login, the design of the first editable code waits in the browser and moves to the account at sign in. A logo is made small enough for one request: PNG, then WebP, then JPEG. Frame text is drawn as a picture in the SVG, so it looks the same in every print program and language.

**Scan test and checker.** The browser reads codes with `jsQR`, in its own file `public/reader.js`, which loads only when needed. The scan test reads each new code twice: clearly, then small and blurred. The checker at `/will-this-qr-code-die` reads a photo and looks only at the text. It never opens the link, and nothing is sent to us. To add a known link company, edit the list in `src/lib/links.ts`, which also blocks that company for editable codes.

**Print sheet.** The page adds the codes in a hidden element that only shows in print. Sizes are in `src/lib/print.ts` and `public/style.css`, and both must match.

To add another fixed type, write its text format in `src/lib/payloads.ts`, add its fields to `src/views/home.tsx`, add it to `LOCAL` in `src/client/make-page.ts`, and allow it in `src/services/saved.ts` and `src/routes/saved.ts`.

## Limits

Every request passes a limit per IP address before it reaches the database or another company. An IPv6 customer counts as one address.

| Limit | Covers | Where it is set |
|---|---|---|
| `SCAN_LIMIT` | Everything on the short domain | `wrangler.jsonc` |
| `READ_LIMIT` | Pages and reading data | `wrangler.jsonc` |
| `WRITE_LIMIT` | Creating, editing, deleting, reports and login | `wrangler.jsonc` |
| Codes, edits and reports per hour or day | Those actions, counted exactly in the database | Secrets |

The first three use Cloudflare's rate limiting binding. It counts per Cloudflare location, for one minute, and is not exact. If it fails, requests get through, so that printed codes keep working.

A very fast burst can pass for a few seconds, so the counts that must be exact are in the database.

They protect the database, CPU time and outside services. They do not protect the 100,000 free requests a day: one computer that stays under the scan limit can use those up in about 6 hours, and scans then fail until midnight UTC. A rate limiting rule in front of the Worker slows that down, and it needs our own domain. A patient attacker can still do it on the free plan. The paid plan has far more requests. See [Operations](operations.md).

Bodies over 32 KB are refused. CSS, fonts and scripts are served without running the Worker.

## Folders

```
src/
  index.ts       Entry point: picks the domain, starts the hourly job
  app.ts         The main site, put together from its routes
  config/        Settings and shared types
  middleware/    Checks and headers for every request
  routes/        One file per group of addresses
  services/      Login, sessions, bot check, link safety check
  db/            Every database query, one file per table
  jobs/          The hourly job
  lib/           Small helpers with no database access
  views/         HTML pages, with the guides in views/guides
  client/        Browser script
tests/
  unit/          Single functions
  integration/   The whole Worker with a test database
  e2e/           A real browser
  support/       Test helpers and fake Google services
migrations/      Database changes
public/          Files served as they are, with the Figtree font in public/fonts
docs/            Documents
```

A route may use services, `db` and views. Services may use `db` and `lib`. `db` and `lib` never use routes or views.

## Tables

- `users`: Google account number and email
- `codes`: short ID, owner, link, status (`active`, `blocked`, `deleted`)
- `saved_codes`: fixed codes of signed-in users, encrypted
- `designs`: the look of an editable or saved code, encrypted. No row means plain black and white
- `daily_scans`: one row per code per day, not one per scan
- `reports`: what people reported, kept for 90 days
- `limits`: counters that expire within two days, with hashed IP addresses

## Choices

| Choice | Why | Change it when |
|---|---|---|
| Workers | Free to start, no server, does not sleep | We need long or heavy jobs |
| Hono | Small, and also runs on Node.js | |
| Server HTML, no React | A form, a list and text pages | A page has a lot of changing state |
| D1 | Small, related data. Exports as standard SQL | We near its size limit |
| Plain SQL | A handful of simple queries | Queries grow to dozens |
| No cache | A scan is one primary key lookup | Scans measure slow |
| Signed cookie session | No lookup on each request | We need to end sessions remotely |

## Security

- Sessions are signed with HMAC-SHA256 and expire after 7 days. One stolen session cannot be ended early. Changing `SESSION_KEY` ends all of them.
- Saved fixed codes and designs are encrypted with AES-GCM. This protects a leaked database or backup. It does not hide them from whoever runs the server.
- Requests that change data must have our own `Origin`.
- Pages allow no inline script, and all user text is escaped.
- Fake services and Turnstile test keys are refused unless `APP_HOST` is localhost.
- A missing limit setting stops the request. It never means "no limit".
