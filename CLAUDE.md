# OMEGA Lifestyle: project handoff (read first)

Personal fitness app for iPhone, built as an installable web app (PWA). The owner is not a programmer. Explain things in plain language, show pictures or a mockup before big changes, and don't build when they say "mockup" or "don't create it yet". They watch their usage, so work efficiently.

## Where everything is
- **GitHub repo:** https://github.com/rmeza856/OMEGA-Lifestyle. `main` = live code. `claude/omega-app` = same commit (the first push). Claude has push access.
- **Live app (demo mode):** https://rmeza856.github.io/OMEGA-Lifestyle/. Every push to `main` rebuilds and republishes through `.github/workflows/deploy.yml` (GitHub Pages, source "GitHub Actions"). Cloud sessions can't open github.io; check deploys through the public Actions API (`https://api.github.com/repos/rmeza856/OMEGA-Lifestyle/actions/runs`).
- **Demo on claude.ai (owner's artifact):** https://claude.ai/artifact/JopiZdHmRkCT6bXc1Q1Ghx. To update it: `npx vite build --config vite.preview.config.js`, then publish an HTML page that links `assets/index-*.css`, sets `window.AMBI_CONFIG = {}`, contains `<div id="app" class="screen" data-look="night" data-tab="food"></div>`, and loads `assets/index-*.js` as a module. Pass that artifact URL as `url`.
- **Original design mockup and plan page:** https://claude.ai/artifact/Kegnx7aNZZghcEemKBaJby
- **Not set up yet:** Supabase project, Anthropic API key. `public/config.js` is blank, so the live app runs in demo mode. Owner's steps are in SETUP.md.

## Name and logo (decided)
- **OMEGA Lifestyle**: **O**ptimize **M**acros, **E**ndurance, **G**ains, **A**thletics. Show "OMEGA Lifestyle" in the app. Use **OMEGA** as the home-screen name (manifest `short_name` and `apple-mobile-web-app-title`), because iOS cuts off longer names.
- The code still says **Ambi**. Rename it in index.html, vite.config.js (manifest), src/ui/auth.js, src/ui/pro.js, src/services/ads.js, src/ui/settings.js ("Ambi 1.0"), SETUP.md, README.md, tests/smoke.mjs. Also change the demo Pro code AMBI-DEMO (src/services/backend.js) to OMEGA-DEMO and the IndexedDB name in src/data/db.js (nobody has real data yet).
- **Logo:** use the **Rounded Segments** mark, `brand/omega-mark-rounded.png`: an omega made of three thick rounded segments with gaps (orange arc on top, blue left leg, green right leg) on a dark rounded tile. `brand/omega-lockup.png` is the full lockup with wordmark and tagline. Redraw the mark as SVG and replace the track-lane mark: `appIcon()` and `laneArt()` in src/lib/art.js (rethink the lane background on the login screen), the icon PNGs via `node tests/make-icons.mjs`, and the favicon.
- **Do not change the app's colors to match the logo.** Keep food orange #E76624, lift violet #9887EF (day #8B7AE8), run aqua #00A888 (day #00A383) and good green #0AAC23. The logo keeps its own colors.

## Updates so far (built and working)
1. Design mockups and plan (artifact above), then the full app built with Vite + plain JavaScript.
2. Login and sign-up (email and password), then a first-run screen to set goals.
3. **Food:** today's ring for calories plus protein and carbs bars. Goal menu (Maintenance / Cut / Bulk); all three calorie targets are typed by the user. Snap a meal: AI estimate plus "How much did you eat?" (all, ¾, ½, ¼). Snap a nutrition label: detected automatically, read, then "How many servings?". Type it in, with optional AI fill-in from the name. Recent foods. Edit or delete entries. Log of past days with hit or miss.
4. **Gym:** workout templates (builder with exercises, sets, rep range), starter Back / Chest & Triceps / Legs, active workout with last time's numbers and a "+5 lbs" hint, finish or discard.
5. **Runs:** date, type, miles, time, auto pace. Recent runs. Tap a run to delete it.
6. **Calendar:** month grid with food, lift and run dots, week checks, zoom into a day view with a week strip.
7. **Settings:** day/night theme switch, goal numbers, hit windows, weekly lift and run goals (1–7), run types, backup export and restore, log out, delete account.
8. **Weekly goals:** lifts and runs, 1 to 7 a week, from a menu on the Gym and Runs week cards (same style as the food goal menu) or Settings steppers.
9. **Free vs Pro:** Free = 3 AI scans a day (enforced on the server), last 7 days of food log, current month of calendar, 3 saved workouts, an ad slot on Log and Calendar (a "Go Pro" house ad for now). Pro = unlimited (fair-use cap 100 scans a day; see pricing below, it must come down), no ads. Pro is unlocked with promo codes; there are no payments yet.
10. **Backend (written and tested, not deployed):** `supabase/migrations/0001_ambi.sql` (profiles with plan, synced records, promo codes with `redeem_code()`, AI usage counting; RLS tested on a real Postgres) and `supabase/functions/ambi/index.ts` (Claude photo/label/text estimates, daily limits, delete account; tested against mocked Supabase and Claude only, **not yet against the real Claude API**).
11. Published to GitHub and live on GitHub Pages in demo mode.
12. Tests: `node tests/smoke.mjs` runs 50 end-to-end steps on an iPhone-sized screen in demo mode, all passing.

## What to do next
The owner wants **building to start now** on step 2. Only step 1 (payments and Pro) stays a mockup with ideas, not code. Do both in the next session: build step 2, and present step 1 as a mockup (either order; ask the owner if unsure).

### 1. Payments and Pro: mockup and ideas only (do not build this part)
The owner's request: "tell me as a mockup how we should proceed to collect payment, how the menus for the premium plan should look and anything else before we go live." Make it a visual mockup (screens plus a short plan) and include:
- **How to collect payment.** Recommended: **Stripe now, on the web app** (Stripe Checkout for the purchase, Stripe Customer Portal for cancel and card changes, a Stripe webhook into a Supabase edge function that sets `profiles.plan = 'pro'` with `pro_source = 'stripe'`). The owner keeps about 97%. **App Store later:** wrap the same app with Capacitor, sell through Apple in-app purchase via RevenueCat, and keep one plan field for both. Apple keeps 15% under its Small Business Program, and needs a $99/year developer account. Check Apple's current rules for linking to web checkout before relying on them.
- **Premium menus:** paywall sheet (monthly and yearly side by side, yearly preselected with "save X%"), upgrade spots (scan limit reached, locked history, 3rd sport, custom sports, removing pages, ads), the Plan section in Settings (current plan, renewal date, manage or cancel, restore purchase, enter a code), and a receipt/confirmation screen.
- **Pricing:** show the math below and the recommendation.
- **Before going live:** the checklist below.

### 2. Rename, logo and the sports plan: BUILD THIS NOW
- Rename to OMEGA Lifestyle and swap in the logo (see above).
- **Tab bar becomes Food · Train · Calendar · Settings.** Train holds every tracked sport, with a switcher at the top that remembers the last sport. Gym and Runs move inside Train unchanged.
- **New sports, Swimming and Biking,** follow the Runs pattern. Swim: Freestyle, Mixed, Drills, Open water; yards (meters optional); pace per 100. Bike: Road, Indoor, Mountain, Commute; miles; average mph. Each has a weekly goal of 1–7.
- **Sport picker after sign-up,** before the goals screen. Food is always on. **Free = Food + 2 sports. Pro = any number, changeable any time.** Picking a 3rd sport on Free opens the paywall. Ask the owner whether Free may swap one of its 2 sports later (recommended yes).
- **Settings › Sports:** plus/minus per sport. Minus hides the sport from Train and the calendar but keeps its data.
- **Custom sports (Pro, shown in gold):** name, weekly goal, and how it's logged (sets and reps, distance and time, or duration).
- **Calendar:** food dot plus a dot per tracked sport in its color. With more than 4 sports, show 3 dots and a "+". A week gets its check when every tracked sport met its goal.
- **Colors:** choose swim, bike and gold so they stay distinct from orange, violet and aqua for colorblind users in both themes. Check with the dataviz skill's palette validator. Gold must not read as the food orange.
- **Data:** new record kinds (for example `swim`, `bike`, `sport`, `activity`) with a new migration `supabase/migrations/0002_sports.sql` updating the `records.kind` CHECK. Store chosen sports in settings (`sports: ['lift', 'run']`, the default for existing users). Enforce the Free limit in `src/services/plan.js`.
- Extend `tests/smoke.mjs`. Show the owner screenshots when done.

### 3. Connect real accounts (with the owner, following SETUP.md)
Supabase project, SQL, edge function, `ANTHROPIC_API_KEY` secret, then fill `public/config.js`. **Run a real photo scan and a real label scan first**, since the Claude call has only been tested with mocks.

## Pricing analysis (for the mockup)
Owner's idea: **$18.99 a month** (they also wrote "99$ a month", which probably means $9.99) and **$140 a year**. Confirm what they meant.
- **AI cost:** about 1–2¢ per scan with Claude Opus 5.5 ($4 / $20 per million tokens; one shrunk photo plus a short answer). Typical user, 3 scans a day: about $0.90–1.80 a month. Heavy user, 10 a day: about $3–6 a month. A user at today's Pro cap of **100 a day: about $30–60 a month, which loses money on every plan.**
- **Take-home per subscriber per month:**

  | Plan | Web, Stripe (~2.9% + 30¢) | App Store (15%) |
  |---|---|---|
  | $18.99/month | ~$18.15 | ~$16.14 |
  | $9.99/month | ~$9.40 | ~$8.49 |
  | $140/year | ~$11.30 | ~$9.92 |

- **Verdict:** $140 a year still makes money on heavy users (10 scans a day ≈ $4.50 cost against ≈ $9.92–11.30 take-home) **only if the Pro fair-use cap drops from 100 to about 20–25 scans a day** (edge function secret `PRO_DAILY_SCANS` and `LIMITS.pro` in src/services/plan.js). Both monthly prices are comfortably profitable with that cap. The yearly price is about 7 months of the $18.99 plan, a good ratio to push people to yearly.
- **Free tier cost:** a free user scanning 3 times a day costs about $0.90–1.80 a month on Opus, which ads won't cover. Before launching Free publicly, test Claude Haiku 5.5 for free-tier scans (about 40 times cheaper) or lower the free limit. Which model to use is the owner's call after a side-by-side test on real meals.
- **Other running costs:** Supabase is free until real traffic (then about $25/month for Pro, which also stops the pause after a week of inactivity). Apple Developer is $99/year if and when the app goes to the App Store.

## Before going live (checklist for the mockup)
- **Password reset** ("Forgot password?") isn't built. Needed for real users. Turn email confirmation back on with a real email sender (Supabase on the free plan only emails the project owner).
- Privacy policy and terms pages, and a "not medical advice" note for nutrition estimates.
- Support email, and a way to report a bad AI estimate.
- Lower the Pro AI cap (see pricing). Add a per-minute rate limit to the edge function. Set a monthly spend limit on the Anthropic account.
- Food photo thumbnails are stored inside the synced records (about 5 KB each). Move them to Supabase Storage or drop them before many users join, to stay under the 500 MB free database.
- Stripe: account, products and prices, webhook, customer portal, and taxes (Stripe Tax or Apple handles it).
- Analytics on key actions (sign-up, first scan, paywall views, purchases), and error monitoring.
- App Store later: Capacitor wrapper, RevenueCat, Apple review, plus in-app account deletion (already built).

## How the code works
- Vite + plain JavaScript modules (no framework). `npm install`, `npm run dev`, `npm run build`, `npx vite preview --port 4173`, then `node tests/smoke.mjs`.
- `src/ui/nav.js`: screen engine. Screens register render functions in `R` (pages, return HTML strings) and `SH` (bottom sheets), and handlers in `ACT` (taps via `data-act`), `INP` (`data-in`) and `CHG` (`data-change`). `show(id, transition)` animates between screens. `TAB_OF`, `DOMAIN` and `DEPTH` describe each screen. A new page needs entries in those maps and in `TABS`.
- `src/data/model.js`: in-memory state `S`, defaults, goal and hit logic, selectors. `src/data/db.js`: IndexedDB (Dexie) records `{id, kind, data, deleted, dirty}`. `src/data/actions.js`: writes. `src/data/sync.js`: pushes dirty records and pulls newer ones from the Supabase `records` table (last write wins).
- `src/services/backend.js`: `demo` (all local, sample AI answers) and `live` (Supabase), with the same interface. `public/config.js` decides which runs. `plan.js` holds the Free/Pro limits, `ads.js` all ad slots, `image.js` photo shrinking.
- `supabase/functions/ambi/index.ts`: single-file edge function (photo, text, usage, delete_account). Uses `@anthropic-ai/sdk` 1.14.0, the model from the `AI_MODEL` env (default `claude-opus-5-5`), structured JSON output, server-side refusal fallback (not for Haiku), and quotas from `FREE_DAILY_SCANS` / `PRO_DAILY_SCANS`.
- Styles: `src/styles.css`, with tokens on `.screen` and `[data-look="day"]` overrides. Each page, card and sheet gets its accent color from `data-domain`.
