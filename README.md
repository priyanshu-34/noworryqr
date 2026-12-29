# NoWorryQR

Free QR codes that keep working after you print them. You can change where a printed code goes at any time, and no trial or plan ever switches it off.

- **Editable codes** hold a short link. The owner can change the real link and see scans per day.
- **Fixed codes** hold the real link, WiFi details, a contact or a WhatsApp chat. They are drawn in the browser and need no account. Signed-in users find them in My codes.
- Any code can have its own colours, a logo, and a frame with text such as "Scan me". Signed-in users keep the design with each code.
- Each new code gets a scan test, and can be printed as a sheet in the size you choose.
- A checker reads a photo of any QR code and says whether a company can switch it off.
- The first editable code needs no login. Google sign-in adds editing, scan counts and up to 3 codes.
- Links are checked against Cloudflare's list of malware and scam sites when they are created, when they are edited, and again later.

**Coming soon:** more types of code (email, phone, plain text, UPI payment, map location), many codes at once from a spreadsheet, and more languages.

It runs on Cloudflare Workers and D1, with TypeScript and Hono. There is no React, ORM or Redis. [Architecture](docs/architecture.md) explains why.

## Run it locally

You need Node 22.19 or later. No accounts or keys are needed, but the bot check loads a Cloudflare script, so you need an internet connection.

```bash
npm install
npm run fake   # terminal 1: stands in for Google and the bot check
npm run dev    # terminal 2: http://localhost:8787
```

The first run copies `.dev.vars.example` to `.dev.vars` and creates a local database. Use Chrome or Firefox, because Safari does not keep secure cookies on localhost.

## Test it

```bash
npm run typecheck
npm test            # server, inside the real Workers runtime
npm run test:e2e    # browser, uses your installed Chrome
```

## Run your own

[Operations](docs/operations.md) covers the first deploy, limits, blocked codes and backups.

## Contributing and security

See [CONTRIBUTING](CONTRIBUTING.md). Please report security problems privately, as described in [SECURITY](SECURITY.md).

## Licence

[AGPL-3.0](LICENSE). If you run a changed version as a service, you must share its source code.
