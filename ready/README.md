# Ready to add

Finished pieces that are **not in the app yet**.

**Already added (29 Nov 2026):** 01 legal pages, 02 password reset, 03 support and wrong-estimate reports,
04 server safety limits and 05 fonts inside the app are now part of the app (see CLAUDE.md item 21). Their
owner steps moved to SETUP.md.

| # | Package | What it adds | Needs from you | Size of the job later |
|---|---|---|---|---|
| 06 | [Payments with Stripe](06-payments/README.md) | Real Pro subscriptions: $18.99 a month or $90 for 6 months, Stripe Checkout, manage or cancel, automatic Pro on and off | A Stripe account and 4 secrets | Medium (see its README for what's done) |
| — | [Owner checklist](owner-checklist.md) | Things only you can do (support email, accounts, business, trademark, taxes, App Store) | — | — |

## For Claude
06 is the server side (billing edge function and migration `0007_billing.sql`) plus exact steps for the app
screens. Build those screens on the working branch, then build and run the smoke test:
`npm run build && (npx vite preview --port 4173 &) && node tests/smoke.mjs`.
