# Architecture

One Cloudflare Worker serves two domains, and one D1 (SQLite) database stores everything.

| Domain | Setting | Job |
|---|---|---|
| Main site | `APP_HOST` | Pages, API, login |
| Short domain | `SHORT_HOST` | Sends a scan to the real link |

## Flows

**Scan.** `GET /Ab3xK9p` on the short domain finds the code by primary key and answers with a 302 that is never cached, so an edit works at once. The scan is counted after the answer is sent. If counting fails, the redirect still works.

**Create.** Bot check, limit, link rules, Web Risk, then one insert. If Web Risk does not answer, nothing is saved. Without login, the browser gets a secret key in a cookie, and the database keeps only its hash. Signing in from that browser moves the code into the account.

**Edit.** The same link checks, then one update. Only a user's 3 oldest codes can be edited. This closes a way around the limit: signing out, making a code and signing in again.

**Every hour.** Re-check the links that were checked longest ago, delete expired limits, and send alerts.

## Files

| File | Job |
|---|---|
| `src/index.ts` | Routes for both domains |
| `src/db.ts` | Every database query |
| `src/auth.ts` | Google login, sessions, claiming a code |
| `src/links.ts`, `src/webrisk.ts` | Link rules, and the safety check |
| `src/limits.ts` | Bot check and IP hashing |
| `src/hourly.ts` | The hourly job |
| `src/pages.tsx`, `src/content.tsx`, `src/layout.tsx` | HTML |
| `src/client/app.ts` | Browser script |
| `src/env.ts` | Settings |

## Tables

- `users`: Google account number and email
- `codes`: short ID, owner, link, status (`active`, `blocked`, `deleted`)
- `daily_scans`: one row per code per day, not one per scan
- `reports`: what people reported
- `limits`: counters that expire within 24 hours, with hashed IP addresses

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
- Requests that change data must have our own `Origin`.
- Pages allow no inline script, and all user text is escaped.
- Fake services and Turnstile test keys are refused unless `APP_HOST` is localhost.
- A missing limit setting stops the request. It never means "no limit".
