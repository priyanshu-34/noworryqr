# Operations

All commands act on the live site when they include `--env production --remote`.

## Test version

`npm run deploy:test` puts the app on free `workers.dev` addresses with its own database. `TEST_NOTE` shows a warning on every page and keeps the site out of search. Two Workers run the same code, one for the site and one for scans. Only the site (`--env test`) needs secrets, and only it runs the hourly job.

Codes made there stop working when the test version is removed, so never print them for real use.

## First deploy

1. Add both domains to Cloudflare, and turn on **Always Use HTTPS** for each. Pick the short domain carefully. It is printed inside every code and can never change.
2. Create the database with `npx wrangler d1 create noworryqr`, and put its ID under `env.production` in `wrangler.jsonc`.
3. In Google Cloud, create an OAuth web client with the redirect address `https://<main domain>/auth/callback`.
4. Create a Turnstile widget for the main domain.
5. Replace every `example.com` and empty value under `env.production`.
6. Set each secret with `npx wrangler secret put <NAME> --env production`:

| Name | Value |
|---|---|
| `SESSION_KEY`, `IP_HASH_KEY`, `CONTENT_KEY` | Three different values from `openssl rand -hex 32`. Keep a private copy of `CONTENT_KEY`, because saved fixed codes and designs cannot be read without it. Never store it with the database backup. |
| `GOOGLE_CLIENT_SECRET`, `TURNSTILE_SECRET` | From steps 3 and 4 |
| `ALERT_WEBHOOK` | Where alerts go: a Slack or Discord webhook, or a free [ntfy](https://ntfy.sh) topic such as `https://ntfy.sh/<long random name>?tpl=yes&m={{.text}}`. Anyone who knows a topic name can read it, so keep it private. |
| `ANON_CODES_PER_DAY` | Codes without login, per IP address |
| `CREATES_PER_HOUR`, `EDITS_PER_HOUR` | Per user |
| `REPORTS_PER_DAY` | Per IP address |
| `RECHECK_BATCH` | Links to check each hour. The free plan allows 50 outside requests per run, so stay at 40 or below. |
| `ALERT_AT` | Scans a day that trigger an alert |

7. Run `npm run build`, then `npx wrangler d1 migrations apply DB --remote --env production`, then `npx wrangler deploy --env production`.
8. In the Cloudflare dashboard, add a rate limiting rule that covers both domains. The free plan includes one rule. Do not launch without it: one computer can otherwise use up the free daily requests.
9. Print a code, scan it on two phones, edit it, and scan it again.

For automatic deploys, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to a GitHub environment named `production` that allows only the `main` branch, then set the variable `DEPLOY` to `true`.

To undo a bad deploy, run `npx wrangler rollback --env production`. Database changes are not undone.

## Alerts

- **The site is down:** `.github/workflows/watch.yml` opens the home page and a scan page twice an hour from GitHub. When it fails, GitHub emails the person who last changed its schedule. After launch, set the GitHub variables `WATCH_SITE` and `WATCH_SCANS` to the real addresses. In a public repository, GitHub turns the schedule off after 60 days without a commit, and emails first.
- **New reports, or too many scans in a day:** the hourly job sends a message to `ALERT_WEBHOOK`. It holds only a number, never a link or a person's details.

## Review reports

```bash
npx wrangler d1 execute DB --env production --remote --command "SELECT r.created_at, r.code_id, c.status, c.url, r.reason FROM reports r JOIN codes c ON c.id = r.code_id ORDER BY r.id DESC LIMIT 20"
```

Do not open a reported link on your own computer. Look it up on a site such as urlscan.io.

Block a code:

```bash
npx wrangler d1 execute DB --env production --remote --command "UPDATE codes SET status = 'blocked' WHERE id = 'Ab3xK9p'"
```

Unblock it only after its link is safe:

```bash
npx wrangler d1 execute DB --env production --remote --command "UPDATE codes SET status = 'active' WHERE id = 'Ab3xK9p' AND status = 'blocked'"
```

## Delete an account

Check that the request came from the account's email address. This turns off the user's codes, removes their links, saved codes and designs, and deletes the user.

```bash
npx wrangler d1 execute DB --env production --remote --command "DELETE FROM designs WHERE code_id IN (SELECT id FROM codes WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com') UNION SELECT id FROM saved_codes WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com')); UPDATE codes SET status = 'deleted', url = '', name = '', user_id = NULL WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com'); DELETE FROM saved_codes WHERE user_id = (SELECT id FROM users WHERE email = 'person@example.com'); DELETE FROM users WHERE email = 'person@example.com'"
```

## Back up every week

Run this at the quietest hour. While D1 exports, other database requests wait, so scans can fail.

```bash
npx wrangler d1 export DB --env production --remote --output "backup-$(date +%F).sql"
```

Move the file to private, encrypted storage outside GitHub and Cloudflare. It contains email addresses. Test a restore by loading it into a new, empty database.

## If a secret leaks

Replace it at its source first, then run `npx wrangler secret put <NAME> --env production`. Removing the commit is not enough. A new `SESSION_KEY` signs everyone out, which is safe. A new `CONTENT_KEY` makes every saved fixed code and design unreadable, though printed ones keep working.
