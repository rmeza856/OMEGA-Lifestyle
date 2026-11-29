# 06 · Payments with Stripe

**What it adds:** real Pro subscriptions at **$18.99 a month** or **$90 every 6 months** (the owner's prices; the
6-month plan is preselected and marked "Save 21%"). Tapping Continue opens Stripe's secure checkout page; when
payment succeeds Stripe tells our server, which turns Pro on. "Manage subscription" opens Stripe's page to change
the card or cancel. When a subscription ends, Pro turns off by itself (Pro from a promo code is never touched).

## What's done (in `files/`, not yet in the app)
- `supabase/migrations/0007_billing.sql`: subscription columns on `profiles` (`stripe_customer_id`,
  `stripe_subscription_id`, `sub_status`, `sub_interval`, `pro_until`, `cancel_at_period_end`) and a
  `stripe_events` table so repeated Stripe messages are harmless. **Tested on Postgres 16** after 0001–0006.
- `supabase/functions/billing/index.ts`: one edge function for checkout, the customer portal, and the webhook
  (signature checked, events de-duplicated, retried on failure). Parses cleanly; **not yet run against Stripe**.

## What's left: the app screens (a short job; the payments mockup shows the look)
Mockup: https://claude.ai/artifact/QpNekRPp7JcyRPtifACrhv
1. `src/services/backend.js`
   - live: `checkout(plan)` → `sb.functions.invoke('billing', { body: { action: 'checkout', plan } })` → `{ url }`;
     `portal()` → `{ action: 'portal' }` → `{ url }`. Then `location.href = url`.
   - live `profile()`: also select `pro_until, sub_status, sub_interval, cancel_at_period_end` and return them.
   - demo: `checkout()` / `portal()` return `{ demo: true }`; the app then says "Payments aren't connected in the
     demo. Use code OMEGA-DEMO."
2. `src/ui/pro.js` (the Pro sheet that `openPro(reason)` shows): above the code box, two plan cards (6 months
   "$90 · $15 a month · Save 21%", preselected; Monthly "$18.99"), a **Continue** button calling
   `app.B.checkout(S.ui.proPlan)`, and fine print: "Renews automatically at this price until you cancel. Cancel
   any time in Settings › Plan." Keep "Have a code?" below.
3. `src/main.js`: on start, if `location.search` has `checkout=success`, remove it with
   `history.replaceState`, then after the session loads call the plan refresh every 2 s up to 10 times until the
   plan is Pro (the webhook can take a few seconds), then show a "Welcome to Pro" screen or toast.
   `checkout=cancel`: just clean the URL.
4. `src/ui/settings.js` › Plan: when `pro_source === 'stripe'`, show "Pro · Monthly" or "Pro · 6 months", then
   "Renews on {date}" (or "Ends on {date}" when `cancel_at_period_end`), and a **Manage subscription** row calling
   `app.B.portal()`. On Free, keep "Upgrade or enter a code".
5. Smoke test (demo): Continue shows the demo message; Settings › Plan still shows the code path.

## Your steps (Stripe, about 30 minutes, after the Supabase setup)
1. Create a Stripe account (stripe.com) and finish **Activate payments** (your legal name or LLC, bank, tax ID).
   Use **Test mode** first.
2. **Product catalog › Add product** "OMEGA Pro" with two recurring prices: $18.99 monthly, and $90 every
   **6 months** (choose "Custom" interval: every 6 months). Copy both price IDs (`price_…`).
3. **Settings › Billing › Customer portal:** turn on cancel, update payment method, and invoices; add your
   Terms and Privacy links (package 01).
4. **Developers › Webhooks › Add endpoint:** URL `https://<your-project>.supabase.co/functions/v1/billing`, events
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`. Copy the signing secret (`whsec_…`).
5. Supabase: run `0007_billing.sql`; deploy the `billing` function (Via Editor, name `billing`, paste the file)
   and turn **Enforce JWT verification off** for it; add secrets `STRIPE_SECRET_KEY` (`sk_test_…` first),
   `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_6MONTH`. Optional: `STRIPE_TAX=on` after
   turning on Stripe Tax.
6. Test with card 4242 4242 4242 4242 (any future date, any CVC): Pro turns on; cancel in the portal; Pro stays
   until the period ends (use Stripe's test clock or cancel immediately to see it turn off).
7. Switch to live keys and live price IDs when it works.

## Apply
```bash
cp -r ready/06-payments/files/supabase/* supabase/
```
then build the app screens above, run the smoke test, and update CLAUDE.md (step 4 of "What to do next" is then
done; add the `billing` function and migration 0007 to the backend notes).
