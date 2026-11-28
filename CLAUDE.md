# OMEGA Lifestyle: project handoff (read first)

Personal fitness app for iPhone, built as an installable web app (PWA). The owner is not a programmer. Explain things in plain language, show pictures or a mockup before big changes, and don't build when they say "mockup" or "don't create it yet". They watch their usage, so work efficiently.

## Where everything is
- **GitHub repo:** https://github.com/rmeza856/OMEGA-Lifestyle. `main` = live code. `claude/omega-app` = same commit (the first push). Claude has push access.
- **Live app (demo mode):** https://rmeza856.github.io/OMEGA-Lifestyle/. Every push to `main` rebuilds and republishes through `.github/workflows/deploy.yml` (GitHub Pages, source "GitHub Actions"). Cloud sessions can't open github.io; check deploys through the public Actions API (`https://api.github.com/repos/rmeza856/OMEGA-Lifestyle/actions/runs`).
- **Demo on claude.ai (owner's artifact):** https://claude.ai/artifact/JopiZdHmRkCT6bXc1Q1Ghx (updated with the OMEGA rename and sports). To update it: `npx vite build --config vite.preview.config.js`, then publish an HTML page that links `assets/index-*.css`, sets `window.OMEGA_CONFIG = {}`, contains `<div id="app" class="screen" data-look="night" data-tab="food"></div>`, and loads `assets/index-*.js` as a module, with the `assets/` files (including `browser-*.js`) in `files` and the old hashed files set to `null`. Pass that artifact URL as `url`.
- **Payments plan (step 1 mockup):** https://claude.ai/artifact/QpNekRPp7JcyRPtifACrhv: Stripe now, App Store later, paywall / receipt / Settings › Plan mockups, upgrade spots, pricing check with a calculator, launch checklist, and open questions for the owner.
- **Branch:** work happens on `claude/great-davinci-futfsu`; it was merged into `main` (published) after the owner approved. Push to `main` only when the owner says to publish.
- **Pro features mockup (not built):** https://claude.ai/artifact/6F4wPFZQYMocH16nYejCzD: saved meals (save logged items as a meal, build a meal, log it in one go with a portion choice), recipe import (Pro, 1 AI scan), "What should I order?" menu helper (Pro, 1 AI scan, ranks dishes against what's left today and the cut/bulk/maintain goal), themes (Night/Day free; Black, Midnight, Gold Pro), CSV and monthly PDF export (Pro), coach link (Pro, needs Supabase), gold app icon (App Store version only; a home-screen web app can't change its icon).
- **Original design mockup and plan page:** https://claude.ai/artifact/Kegnx7aNZZghcEemKBaJby
- **Not set up yet:** Supabase project, Anthropic API key. `public/config.js` is blank, so the live app runs in demo mode. Owner's steps are in SETUP.md.

## Name and logo (done)
- **OMEGA Lifestyle**: **O**ptimize **M**acros, **E**ndurance, **G**ains, **A**thletics. "OMEGA Lifestyle" in the app, **OMEGA** as the home-screen name. Renamed everywhere: demo Pro code `OMEGA-DEMO`, IndexedDB `omega`, localStorage `omega.*`, `window.OMEGA_CONFIG` (main.js still accepts `AMBI_CONFIG`), edge function `omega` (supabase/functions/omega), migration `0001_omega.sql`. Backups with `app: 'ambi'` still restore.
- **Logo:** the **Rounded Segments** mark (`brand/omega-mark-rounded.png`) is redrawn as SVG in `src/lib/art.js` (`omegaMark()`, `appIcon()`, logo colors in `LOGO`); the login background is `omegaArt()` (large faint segments). Icons and favicon come from `node tests/make-icons.mjs`.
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
9. **Free vs Pro:** Free = 3 AI scans a day (enforced on the server), last 7 days of food log, current month of calendar, 3 saved workouts, an ad slot on Log and Calendar (a "Go Pro" house ad for now). Pro = 30 AI scans a day on Opus 5.5 (Free scans use Haiku 5.5), any number of sports, no ads. A Pro user at the limit gets a "Daily AI limit reached" sheet and a scans-left note once 5 or fewer remain. Pro is unlocked with promo codes; there are no payments yet.
10. **Backend (written and tested, not deployed):** `supabase/migrations/0001_omega.sql` (profiles with plan, synced records, promo codes with `redeem_code()`, AI usage counting; RLS tested on a real Postgres) and `supabase/functions/omega/index.ts` (Claude photo/label/text estimates, daily limits, delete account; tested against mocked Supabase and Claude only, **not yet against the real Claude API**).
11. Published to GitHub and live on GitHub Pages in demo mode.
12. Tests: `node tests/smoke.mjs` runs 105 end-to-end steps on an iPhone-sized screen in demo mode, all passing.
13. **Rename and logo** (see above).
14. **Sports plan:** tab bar Food · Train · Calendar · Settings. Train holds every tracked sport with a switcher that remembers the last sport (localStorage `omega.sport`); Gym and Runs moved inside unchanged. Swimming (Freestyle/Mixed/Drills/Open water, yards or meters with a unit pill, pace per 100) and Biking (Road/Indoor/Mountain/Commute, miles, average mph), each with a 1–7 weekly goal and editable type lists in Settings. Sport picker after sign-up (before goals); Food always on; Free = Food + 2 sports, a 3rd opens the paywall; Free may swap (`FREE_CAN_SWAP` in plan.js, defaulted to yes, owner to confirm). Settings › Sports with plus/minus (minus hides, data kept). Custom sports (Pro, gold): name, weekly goal, logged as sets and reps, distance and time, or duration; deleting one also deletes its sessions after a confirm. Calendar: food dot plus one dot per sport (3 dots and a "+" past 4 sports), week check when every tracked sport met its goal, a day-view card per sport. Records `swim`, `bike`, `activity`; migration `0002_sports.sql` (tested on Postgres 16). Colors: swim #3FD2E3 / day #0A74A8, bike #B51F9E / day #8A1A5E (text ink #D454BE at night), gold #E6B731 / day #8C6200, checked together with the dataviz palette validator (all pairs pass colorblind separation in both themes; at night swim and gold sit above the chart lightness band on purpose, since gold only stays distinct from the food orange when much lighter).

15. **Pro features (Nov 2026):** saved meals (Food › Select to save logged foods as a meal; a builder page `mealEdit` with Recent / Type it / Snap; My meals at the top of the Add food sheet; a meal logs as one entry with `items` and a portion choice, and the entry's edit sheet shows "What's inside"; Free 3, Pro unlimited). Recipe import (Pro, 1 scan; photo or pasted text; servings stepper; saved as a meal with `servings`). "What should I order?" (Food page button; snap up to 3 menu pages; 3 ranked picks plus 1 to avoid against what's left today and the goal; Log button per pick; Free gets 1 try per rolling 7 days that doesn't use a daily scan, Pro uses a scan). Themes: Night, Day free; Black, Midnight, Gold Pro (`effectiveLook()` falls back to Night on Free; the six sport colors were rechecked against each new background). Pro exports in Settings › Your data: spreadsheet (CSV of everything) and a monthly PDF report (jsPDF, loaded only when used). Record kind `meal` and migration `0003_meals.sql` (also stops the free menu try counting as a daily scan); edge function actions `recipe` and `menu`. Untested against the real Claude API, like the other AI calls.

## What to do next
Steps 1 and 2 are done and published to `main`. **Owner's decisions (Nov 2026):**
- **Prices:** $18.99 a month, or $90 for 6 months ($15 a month, "Save 21%", preselected on the paywall). No yearly plan for now.
- **AI:** Pro up to 30 scans a day on Claude Opus 5.5 (`PRO_DAILY_SCANS`, `LIMITS.pro`); Free 3 a day on Claude Haiku 5.5 (`FREE_AI_MODEL`, default `claude-haiku-5-5`). Built. A Pro user maxing 30 every day costs $9–18 a month, which can slightly exceed the 6-month plan's take-home ($14.41 web, $12.75 App Store); watch real usage and lower to 20, or route label scans to a cheaper model, if needed.
- **Free sport swaps:** yes (built). **Hiding pages:** dropped, the Train tab covers it.
- **Pro features:** built (item 15), on the branch; waiting for the owner to say publish. **Coach link:** on hold; the owner wasn't sure what it is (a private read-only web link a trainer opens to see the food log and training; needs Supabase). Gold app icon waits for the App Store version.
- **Pro code:** in demo mode (today's live app and the claude.ai demo) the code is `OMEGA-DEMO`. After Supabase is set up, the owner makes a private code with the SQL in SETUP.md step 4.

### 3. Connect real accounts (with the owner, following SETUP.md)
Supabase project, the three SQL files (`0001_omega.sql`, `0002_sports.sql`, `0003_meals.sql`), the edge function named `omega`, `ANTHROPIC_API_KEY` secret, then fill `public/config.js`. **Run a real photo scan and a real label scan first**, since the Claude call has only been tested with mocks.

### 4. Payments (after step 3 and the owner's decisions)
Build what the mockup shows: Stripe Checkout (prices $18.99 monthly and $90 every 6 months, Stripe `interval: month, interval_count: 6`) + Customer Portal + a webhook edge function setting `profiles.plan` / `pro_source = 'stripe'` / a renewal date (needs new profile columns), the paywall sheet, receipt screen and Settings › Plan. Then the launch checklist.

## Pricing analysis (used in the mockup)
**Decided:** $18.99 a month and $90 for 6 months (take-home $18.01 and $14.41 a month on the web, $16.14 and $12.75 through the App Store). The analysis below came before that decision; its 100-a-day cap has since become 30.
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

## Before going live (checklist, also in the mockup)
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
- `src/ui/train.js`: Train switcher (`trainHead()`), last-sport memory, the sports list (Settings and the "+" sheet), custom sport editor, and the first-run sport picker (`pickSports` screen). `src/ui/cardio.js`: Swim, Bike and custom sport pages from one template. `src/data/sports.js`: the sport registry (`SPORTS`, `sportOf()`, `tracked()`, goals, `itemsOn()`, `weekCount()`, `weekDone()`). `src/ui/meals.js`: saved meals, the meal builder, recipe import and the menu helper. `src/services/exporter.js`: CSV and the monthly PDF report.
- `src/ui/nav.js`: screen engine. Screens register render functions in `R` (pages, return HTML strings) and `SH` (bottom sheets), and handlers in `ACT` (taps via `data-act`), `INP` (`data-in`) and `CHG` (`data-change`). `show(id, transition)` animates between screens. `TAB_OF`, `DOMAIN` and `DEPTH` describe each screen. A new page needs entries in those maps and in `TABS`.
- `src/data/model.js`: in-memory state `S`, defaults, goal and hit logic, selectors. `src/data/db.js`: IndexedDB (Dexie) records `{id, kind, data, deleted, dirty}`. `src/data/actions.js`: writes. `src/data/sync.js`: pushes dirty records and pulls newer ones from the Supabase `records` table (last write wins).
- `src/services/backend.js`: `demo` (all local, sample AI answers) and `live` (Supabase), with the same interface. `public/config.js` decides which runs. `plan.js` holds the Free/Pro limits (including sports: Free 2), `ads.js` all ad slots, `image.js` photo shrinking.
- `supabase/functions/omega/index.ts`: single-file edge function (photo, text, recipe, menu, usage, delete_account). Uses `@anthropic-ai/sdk` 1.14.0, the model by plan: `AI_MODEL` for Pro (default `claude-opus-5-5`) and `FREE_AI_MODEL` for Free (default `claude-haiku-5-5`; the Haiku path is also untested against the real API), structured JSON output, server-side refusal fallback (not for Haiku), and quotas from `FREE_DAILY_SCANS` / `PRO_DAILY_SCANS`.
- Styles: `src/styles.css`, with tokens on `.screen` and `[data-look="day"]` overrides. Each page, card and sheet gets its accent color from `data-domain`.
