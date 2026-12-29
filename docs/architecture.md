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

**Every hour.** Delete expired limits and old reports, send alerts, and re-check the links that were checked longest ago.

**Fixed codes.** The browser draws them. Without login, WiFi passwords and contacts never reach the server. With login, `POST /api/saved` keeps each new one in the account, encrypted with `CONTENT_KEY`. They do not count towards the 3 editable codes.

**Designs.** Colours and logos never leave the browser, so My codes shows plain codes.

To add another fixed type, write its text format in `src/lib/payloads.ts`, add its fields to `src/views/home.tsx`, add it to `LOCAL` in `src/client/make-page.ts`, and allow it in `src/services/saved.ts` and `src/routes/saved.ts`.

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
- Saved fixed codes are encrypted with AES-GCM. This protects a leaked database or backup. It does not hide them from whoever runs the server.
- Requests that change data must have our own `Origin`.
- Pages allow no inline script, and all user text is escaped.
- Fake services and Turnstile test keys are refused unless `APP_HOST` is localhost.
- A missing limit setting stops the request. It never means "no limit".
