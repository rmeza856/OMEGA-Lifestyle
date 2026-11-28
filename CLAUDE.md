# OMEGA Lifestyle: project handoff (read first)

Personal fitness app for iPhone, built as an installable web app (PWA). The owner is not a programmer: explain things in plain language, show pictures or a demo before big changes, and ask before building when they say "don't create it yet".

## Name and logo (decided)
The app is **OMEGA Lifestyle**: **O**ptimize **M**acros, **E**ndurance, **G**ains, **A**thletics. Use "OMEGA Lifestyle" in the app (login screen, Pro sheet, settings, docs). On the iPhone home screen use **OMEGA** (manifest `short_name` and `apple-mobile-web-app-title`), because iOS cuts off longer names under the icon.

The code still says **Ambi** everywhere. Rename it in index.html, vite.config.js (manifest), src/ui/auth.js, src/ui/pro.js, src/services/ads.js, src/ui/settings.js ("Ambi 1.0"), SETUP.md, README.md and tests/smoke.mjs. Also rename the demo Pro code AMBI-DEMO (src/services/backend.js) to OMEGA-DEMO, the database name in src/data/db.js (a fresh name is fine, since nobody uses the app yet), and the GitHub repo and Pages path.

**Logo:** the owner's own designs are in `brand/`. An omega symbol made of three thick segments on a dark rounded-square tile: an orange arc on top, a blue left leg and a green right leg. The legs end in flat feet that meet at the bottom center.
- `brand/omega-mark-rounded.png`: "Rounded Segments" variant, with rounded ends and clear gaps between the segments.
- `brand/omega-lockup.png`: full lockup with square-cut segments, the "Omega Lifestyle" wordmark and the tagline.
**Decided:** use the **Rounded Segments** variant (`brand/omega-mark-rounded.png`) for the app icon, login screen and anywhere the mark appears. Redraw it as SVG and replace the track-lane mark: `appIcon()` and `laneArt()` in src/lib/art.js (drop or rethink the lane background on the login screen), the icon PNGs via `node tests/make-icons.mjs`, and the favicon. **Do not change the app's colors to match the logo:** keep food orange, lift violet and run aqua as they are. The logo keeps its own orange, blue and green.

**GitHub:** the repository is `rmeza856/OMEGA-Lifestyle`. GitHub Pages will serve it at https://rmeza856.github.io/OMEGA-Lifestyle/ (the build uses relative paths, so that subfolder works). The previous session couldn't push because the Claude GitHub App didn't have access yet. If the code isn't on GitHub when you start, unzip the project into the repo and push it.

## Decisions so far
- iPhone only. Dark theme by default, day theme switch in Settings. Pounds and miles. Weeks start Monday.
- Pages: Food (today ring for calories/protein/carbs, AI photo/label scans, type it in, log of past days), Gym (workout templates, builder, active workout with last time's numbers), Runs, Calendar (month and day views, food/lift/run dots, week checks), Settings.
- Food goals: Maintenance / Cut / Bulk, each target typed by the user (cut and bulk default to 500 below and 300 above maintenance). Hit rules: maintenance within ±kWin (150), cut at or under, bulk at or over; protein at least the goal; carbs within ±25 g only if a carb goal is set.
- Weekly goals: lifts and runs, 1 to 7 a week, set from a menu on the Gym/Runs week card or steppers in Settings.
- AI: photo of a meal shows an estimate and asks "How much did you eat?" (all, ¾, ½, ¼). A photo of a nutrition label is detected automatically and asks "How many servings?". Typed description can be estimated too. All AI calls go through the Supabase edge function, never from the phone directly.
- Free vs Pro (both built): Free = 3 AI scans a day (server-enforced), last 7 days of food log, current month of calendar (plus last 7 days in day view), 3 saved workouts, ad slot on Log and Calendar ("Go Pro" house ad for now). Pro = unlimited (fair-use 100 scans a day), no ads. Pro is unlocked with promo codes (no payments yet). Demo-mode code: AMBI-DEMO.
- Domain colors (validated for colorblind separation): food #E76624, gym #9887EF (day #8B7AE8), run #00A888 (day #00A383). Status good #0AAC23. Any new sport colors need checking with the dataviz palette validator against both themes.

## Next up (decided, not built yet): sports, the Train tab, and the sport picker
Build this next. Show the owner screenshots of the new screens before or right after building, and keep `node tests/smoke.mjs` passing (extend it for the new flows).

1. **Tab bar becomes four tabs: Food · Train · Calendar · Settings.** Train holds every sport the person tracks, with a sport switcher at the top (chips or a segmented control) that remembers the last sport used. Gym (workout templates, builder, active workout) and Runs move inside Train unchanged.
2. **New sports: Swimming and Biking.** Same pattern as Runs: date, type, distance, time.
   - Swim: types Freestyle, Mixed, Drills, Open water. Distance in yards (a meters option is fine). Pace per 100.
   - Bike: types Road, Indoor, Mountain, Commute. Miles. Average mph.
   - Each sport has a weekly goal of 1 to 7, set from a menu on its week card (like lifts and runs today) and in Settings.
3. **Sport picker after sign-up** (before the goals screen): "What do you want to track?" Food (calories and macros) is always on and can't be removed.
   - **Free:** Food plus **2** sports.
   - **Pro:** any number of sports, and can change them any time.
   - Trying to pick a 3rd sport on Free opens the Pro sheet.
   - Owner's words: "with the pro plan the option to pick different ones". Read as: changing your sports after sign-up is Pro. Confirm with the owner in one line whether Free may swap one of its 2 sports for another (recommended, less frustrating).
4. **Settings › Sports:** each sport has plus/minus. Minus removes it from the Train switcher and the calendar. Its logged data is kept, so adding it back restores everything. Free limits apply as above.
5. **Custom sports (Pro only), shown in gold:** name, weekly goal (1 to 7), and how it's logged (sets and reps, distance and time, or duration only). Editable and deletable in Settings.
6. **Calendar:** food dot plus one dot per tracked sport in that sport's color. If more than 4 sports, show 3 dots and a "+". A week gets its check when every tracked sport reached its weekly goal. The day view lists each tracked sport.
7. **Colors:** pick swim and bike colors and the custom-sport gold so all of them stay distinct from food orange, lift violet and run aqua, including for colorblind users, in both themes. Check with the dataviz skill's palette validator. Gold must not look like the food orange.
8. **Data:** add record kinds for the new sports and custom sport definitions (for example `swim`, `bike`, `sport`, `activity`). Update the CHECK constraint on `records.kind` with a new migration, `supabase/migrations/0002_sports.sql`. Store the chosen sports in settings (for example `sports: ['lift', 'run']`) and enforce the Free limit of 2 in `src/services/plan.js`. Existing users who signed up before this change get `['lift', 'run']`.

Name decided: OMEGA Lifestyle (see above). Do the rename in the same pass.

## Status
- Code complete for everything in "Decisions so far". `node tests/smoke.mjs` runs a 50-step end-to-end check in demo mode on an iPhone-sized screen (all passing). The database SQL was tested on a local Postgres (RLS, codes, usage). The edge function was tested against mocked Supabase and Claude servers only; it has **not** been run against the real Claude API yet.
- Not set up yet: GitHub repo + Pages, Supabase project, Anthropic key. Step-by-step instructions for the owner are in SETUP.md.
- Demo of the app (demo mode, published claude.ai artifact owned by the owner): https://claude.ai/artifact/JopiZdHmRkCT6bXc1Q1Ghx. To update it from a new session, rebuild with `npx vite build --config vite.preview.config.js`, then publish an HTML page that links `assets/index-*.css` and loads `assets/index-*.js` as a module (with `window.AMBI_CONFIG = {}` set first and `<div id="app" class="screen" data-look="night" data-tab="food"></div>`), passing that artifact URL as `url`.
- Original design mockup and plan page: https://claude.ai/artifact/Kegnx7aNZZghcEemKBaJby

## How the code works
- Vite + plain JavaScript modules (no framework). `npm install`, `npm run dev`, `npm run build`, `npx vite preview --port 4173` then `node tests/smoke.mjs`.
- `src/ui/nav.js`: screen engine. Screens register render functions in `R` (pages, return HTML strings), `SH` (bottom sheets), and handlers in `ACT` (taps via `data-act`), `INP` (`data-in`), `CHG` (`data-change`). `show(id, transition)` animates between screens; `TAB_OF`, `DOMAIN`, `DEPTH` describe each screen. Adding a page means adding it to those maps and to `TABS`.
- `src/data/model.js`: in-memory state `S`, defaults, goal and hit logic, selectors. `src/data/db.js`: IndexedDB (Dexie) records `{id, kind, data, deleted, dirty}`. `src/data/actions.js`: writes. `src/data/sync.js`: push dirty records / pull newer ones from Supabase `records` table (last write wins). Record kinds are limited by a CHECK constraint in `supabase/migrations/0001_ambi.sql`; add new kinds there too (for example swim, bike, sport).
- `src/services/backend.js`: `demo` (all local, sample AI answers) and `live` (Supabase) with the same interface. `public/config.js` decides which one runs. `plan.js` holds Free/Pro limits, `ads.js` all ad slots, `image.js` photo shrinking.
- `supabase/functions/ambi/index.ts`: single-file edge function (photo, text, usage, delete_account). Uses `@anthropic-ai/sdk` 1.14.0, model from `AI_MODEL` env (default `claude-opus-5-5`), structured JSON output, server-side refusal fallback, quotas from `FREE_DAILY_SCANS` / `PRO_DAILY_SCANS`.
- Styles: `src/styles.css`, tokens on `.screen` with `[data-look="day"]` overrides; per-domain accent via `data-domain` on pages, cards and sheets.
