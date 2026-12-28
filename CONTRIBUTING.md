# Contributing

1. Open an issue first for anything larger than a small fix.
2. Set up the project as described in the [README](README.md).
3. Turn on the commit check: `git config core.hooksPath .githooks`. It needs [gitleaks](https://github.com/gitleaks/gitleaks) and a GitHub noreply email address.
4. Write a failing test first, then the change.
5. Run `npm run typecheck`, `npm test` and `npm run test:e2e`.
6. If behaviour changes, update the documents in the same pull request.

Keep these rules:

- All SQL stays in `src/db.ts`, with values passed separately.
- Every query about a user's codes includes the user ID.
- Limits come from settings, never from the code.
- A scan must redirect even if everything else fails.
- Never commit secrets, user data or real limit numbers.

By sending a pull request, you confirm that you wrote the code, license it under AGPL-3.0, and allow the project owner to also release it under other licences.
