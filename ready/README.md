# Ready to add

Finished pieces that are **not in the app yet**. Each one was built and tested against the app as of
29 Nov 2026 (all smoke steps passing), then saved as a patch. Pick any of them; most are independent.

| # | Package | What it adds | Needs from you | Size of the job later |
|---|---|---|---|---|
| 01 | [Legal pages](01-legal/README.md) | Privacy Policy, Terms of Use, Consumer Health Data Notice, Cookies and storage page; links in Settings; an "I agree" box at sign-up; "not medical advice" on AI estimates | Your name or business name, a contact email, your state | Small |
| 02 | [Password reset](02-password-reset/README.md) | "Forgot password?" on the login screen, a reset email, "Set a new password", and Change password in Settings | Two Supabase settings (and an email sender for real users) | Small |
| 03 | [Support and wrong-estimate reports](03-support-feedback/README.md) | "Wrong estimate? Tell us" under every scan result, Settings › Help › Contact support; reports go to a Supabase table you read | Run one SQL file; a contact email | Small |
| 04 | [Server safety limits](04-server-safety/README.md) | At most 6 AI scans a minute per person, a daily cap on AI calls across everyone (a circuit breaker for your bill), a size limit on uploads | Run one SQL file; redeploy the edge function | Small |
| 05 | [Fonts inside the app](05-self-host-fonts/README.md) | The fonts ship with the app instead of loading from Google (privacy, and faster offline) | Nothing | Small |
| 06 | [Payments with Stripe](06-payments/README.md) | Real Pro subscriptions: $18.99 a month or $90 for 6 months, Stripe Checkout, manage or cancel, automatic Pro on and off | A Stripe account and 4 secrets | Medium (see its README for what's done) |
| — | [Owner checklist](owner-checklist.md) | Things only you can do (accounts, business, trademark, taxes, App Store) | — | — |

**Suggested order:** 05 → 01 → 02 → 03 → 04 → 06. 01 to 04 are what a public launch needs; 06 when you're ready to charge.

## For Claude (applying a package with little usage)

**All of 01–05 at once:** `git apply --3way ready/all-01-to-05.patch` then `npm install`. Tested together:
136 smoke steps passing (the separate patches overlap in a few lines; this one already has both sides merged).

```bash
git apply --3way ready/<package>/<file>.patch   # from the repo root, on the working branch
npm install                                     # only if package.json changed (05, 06)
npm run build && (npx vite preview --port 4173 &) && node tests/smoke.mjs
```

- Patches were made against commit `512d95d` (the update check). `--3way` handles most drift; if a hunk fails,
  the package README lists exactly where each change goes, so it can be redone by hand.
- 01, 02 and 03 each touch `src/ui/settings.js` and `src/ui/auth.js` near each other; applying them one after
  another with `--3way` works, but a conflict may need a one-line fix (keep both sides).
- Fill the placeholders after applying: `{{BUSINESS}}`, `{{EMAIL}}`, `{{STATE}}`, `{{DATE}}`
  (`grep -rn "{{" public src` finds them all).
- Each package's README says which smoke steps it adds, the owner's manual steps, and what to update in CLAUDE.md.
- After applying, delete that package's folder from `ready/` and update this table.
