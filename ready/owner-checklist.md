# Owner checklist: things only you can do

None of this is code. Roughly in the order you'll need it. Prices are approximate (late 2026).

## Before anyone else uses AVRIX
- [ ] **Connect the accounts** (SETUP.md): Anthropic key, Supabase, then test a real meal photo, label and barcode.
- [ ] **Spend limits:** a monthly limit in the Anthropic console, and keep Supabase on the free plan until you need more.
- [ ] **REMINDER: create a support email** that isn't your personal one (a free Gmail like avrix.support…@gmail.com
      works; a custom address comes with a domain, below). Then tell Claude "my support email is …" so it goes in
      the legal pages and the Help screen. Until then the pages point people to Settings › Help › Contact support.
- [x] **Legal pages** (package 01): published 29 Nov 2026 for Ricardo Meza dba AVRIX, California. Ideally have a
      lawyer review them once, especially before charging money.
- [ ] **An email sender** for password resets and sign-up emails (SETUP.md step 2; needs a domain).

## Your business
- [ ] **AVRIX name filing:** if you haven't yet, file a Fictitious Business Name statement for "AVRIX" with your
      county clerk (California asks for it within 40 days of starting business, then a short newspaper notice).
      Banks and Stripe usually ask for it to take payments under that name.
- [ ] **Consider an LLC.** It keeps your personal savings separate from the app if something goes wrong
      (about $50–500 to form, depending on the state, plus a yearly fee). Then get a free EIN from the IRS and a
      separate bank account for Stripe payouts.
- [ ] **A domain**, like avrix.app (about $10–20 a year): a professional email, an email sender for
      password resets, and later a nicer web address than github.io.
- [x] **New name:** renamed from OMEGA Lifestyle to **AVRIX** on 29 Nov 2026 (legal reasons). The app, icons, legal
      pages and guides all say AVRIX now.
- [ ] **Web address:** it still says OMEGA-Lifestyle because it comes from the GitHub repository's name. To change it:
      1) in the app, Settings › Your data › **Back up** (an iPhone home-screen app at a new address may start empty);
      2) on GitHub, open the repository › **Settings › General › Repository name**, type `AVRIX`, press **Rename**;
      3) the app moves to `https://rmeza856.github.io/AVRIX/` (the old address stops working); add it to your Home
      Screen again and **Restore** your backup; 4) tell Claude, so it updates the links (and Supabase's Site URL).
- [ ] **Name check for AVRIX:** before you spend on marketing or the App Store, search the USPTO trademark database
      (tmsearch.uspto.gov) for AVRIX in classes 9 (apps), 42 (software) and
      44 (health and nutrition services), or ask a trademark attorney for a quick clearance (often $300–700).
      Renaming is cheap now and expensive later.
- [ ] **Taxes:** subscription income is taxable; keep records from day one. Some states charge sales tax on
      digital subscriptions; turn on **Stripe Tax** in package 06 so it's handled automatically.

## When you start charging (package 06)
- [ ] Stripe account (needs your legal name or LLC, bank account, EIN or SSN).
- [ ] Decide your refund rule (the Terms say "no refunds except where required by law or at our discretion").
- [ ] **California's Automatic Renewal Law** applies to you: show the price and renewal terms right next to the pay
      button, get a clear "I agree", email a receipt that says how to cancel, let people cancel online, and send a
      reminder at least once a year with the price and how to cancel. Package 06 covers most of this; the yearly
      reminder still needs adding.
- [ ] Cancellation must be as easy as signing up and the price and renewal terms shown before paying. Package 06's
      checkout and Settings › Plan do both; Stripe emails a receipt.

## Health and safety
- [ ] Keep the "not medical advice" wording. Don't advertise AVRIX as treating or curing anything (that's FDA territory).
- [ ] Think about minors: the Terms say 13+, under 18 with a parent's permission. Calorie tracking can be risky for
      people with eating disorders; the Terms include a helpline.

## Later: App Store
- [ ] Apple Developer Program ($99 a year), the Capacitor wrapper, and RevenueCat for in-app subscriptions
      (Apple requires its own payments for digital subscriptions bought in the iPhone app).
- [ ] Apple's privacy "nutrition label": data collected = email, health and fitness, photos (processed, not
      kept), purchases; not used for tracking.
- [ ] Account deletion in the app (already built) and the privacy policy URL
      (`https://rmeza856.github.io/OMEGA-Lifestyle/legal/privacy.html`).

## Keep an eye on
- [ ] Supabase free projects pause after a week without use; the Pro plan ($25/month) stops that and adds backups.
- [ ] The `feedback` table (Supabase › Table Editor) for wrong estimates; they show what to improve.
- [ ] Your Anthropic usage page: cost per user per month against your $14–18 take-home per subscriber.
