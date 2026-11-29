# Owner checklist: things only you can do

None of this is code. Roughly in the order you'll need it. Prices are approximate (late 2026).

## Before anyone else uses OMEGA
- [ ] **Connect the accounts** (SETUP.md): Anthropic key, Supabase, then test a real meal photo, label and barcode.
- [ ] **Spend limits:** a monthly limit in the Anthropic console, and keep Supabase on the free plan until you need more.
- [ ] **A support email** that isn't your personal one (a free Gmail like omega.support…@gmail.com works; a
      custom address comes with a domain, below). It goes in the legal pages and the Help screen.
- [ ] **Legal pages** (package 01): fill in your name, email and state; ideally have a lawyer review them once.
- [ ] **An email sender** for password resets and sign-up emails (package 02 explains; needs a domain).

## Your business
- [ ] **Consider an LLC.** It keeps your personal savings separate from the app if something goes wrong
      (about $50–500 to form, depending on the state, plus a yearly fee). Then get a free EIN from the IRS and a
      separate bank account for Stripe payouts.
- [ ] **A domain**, like omegalifestyle.app (about $10–20 a year): a professional email, an email sender for
      password resets, and later a nicer web address than github.io.
- [ ] **Name check:** "OMEGA" is a famous watch brand with many trademarks. Before you spend on marketing or the
      App Store, search the USPTO trademark database (tmsearch.uspto.gov) for OMEGA in classes 9 (apps) and
      44 (health and nutrition services), or ask a trademark attorney for a quick clearance (often $300–700).
      Renaming is cheap now and expensive later.
- [ ] **Taxes:** subscription income is taxable; keep records from day one. Some states charge sales tax on
      digital subscriptions; turn on **Stripe Tax** in package 06 so it's handled automatically.

## When you start charging (package 06)
- [ ] Stripe account (needs your legal name or LLC, bank account, EIN or SSN).
- [ ] Decide your refund rule (the Terms say "no refunds except where required by law or at our discretion").
- [ ] Cancellation must be as easy as signing up and the price and renewal terms shown before paying. Package 06's
      checkout and Settings › Plan do both; Stripe emails a receipt.

## Health and safety
- [ ] Keep the "not medical advice" wording. Don't advertise OMEGA as treating or curing anything (that's FDA territory).
- [ ] Think about minors: the Terms say 13+, under 18 with a parent's permission. Calorie tracking can be risky for
      people with eating disorders; the Terms include a helpline.

## Later: App Store
- [ ] Apple Developer Program ($99 a year), the Capacitor wrapper, and RevenueCat for in-app subscriptions
      (Apple requires its own payments for digital subscriptions bought in the iPhone app).
- [ ] Apple's privacy "nutrition label": data collected = email, health and fitness, photos (processed, not
      kept), purchases; not used for tracking.
- [ ] Account deletion in the app (already built) and a privacy policy URL (package 01).

## Keep an eye on
- [ ] Supabase free projects pause after a week without use; the Pro plan ($25/month) stops that and adds backups.
- [ ] The `feedback` table (package 03) for wrong estimates; they show what to improve.
- [ ] Your Anthropic usage page: cost per user per month against your $14–18 take-home per subscriber.
