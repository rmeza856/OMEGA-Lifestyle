# OMEGA Lifestyle

**O**ptimize **M**acros, **E**ndurance, **G**ains, **A**thletics. A phone app for food and training, with one calendar that shows whether you're on track. Built as an installable web app for iPhone (home-screen name: OMEGA).

- **Food:** calories, protein and carbs against a Maintenance, Cut or Bulk target you set. **Scan a label**: the phone reads a barcode and looks the product up in Open Food Facts (free), or the cheap AI reads the nutrition label; then you pick how many servings. **Snap a meal** (Pro): the AI estimates a plate of food and asks how much you ate. Or type it in.
- **Training:** Analytics first (trends for every sport, then a page per sport), then every sport you track, with a switcher at the top that remembers the last pick.
  - **Gym:** build workouts once, then log weight and reps with last time's numbers filled in.
  - **Runs:** date, type, miles and time, with pace worked out.
  - **Swim:** Freestyle, Mixed, Drills or Open water; yards or meters; pace per 100.
  - **Bike:** Road, Indoor, Mountain or Commute; miles and time; average mph.
  - **Custom sports (Pro, in gold):** your own name and weekly goal, logged as sets and reps, distance and time, or duration.
- **Saved meals:** select foods you logged and save them as a meal, or build one from scratch; log it in one go with an "all, ¾, ½, ¼" choice. Free keeps 3, Pro unlimited. **Recipe import (Pro):** snap or paste a recipe and get one serving's numbers.
- **What should I order?:** snap a restaurant menu and get 3 dishes that fit what's left today (and your cut, bulk or maintain goal), plus one to go easy on. Free gets one try a week; on Pro it uses a scan.
- **Sport picker** after sign-up. Food is always on. Free tracks 2 sports; Pro any number. Each sport has a weekly goal of 1–7.
- **Calendar:** a food dot plus a dot per sport in its color (3 dots and a "+" past 4 sports); a week gets its check when every sport met its goal.
- **Settings:** sports (plus/minus; hiding a sport keeps its data), goals, themes (Night and Day; Black, Midnight and Gold on Pro), type lists, backups, a spreadsheet export and a monthly PDF report (Pro), account.
- **Free and Pro:** Free has 3 label or barcode scans a day, Food + 2 sports, 7 days of history, 3 workouts, 3 saved meals and an ad spot. Pro adds AI meal photos (20 a day, Claude Opus 5.5), 50 label or barcode scans a day, any number of sports, full history, recipes, menu picks, themes, exports and no ads. Planned prices: $18.99 a month or $90 for 6 months. Pro is unlocked with a code until payments are built.

See **SETUP.md** to connect it to Supabase and Anthropic.

## Development
```bash
npm install
npm run dev          # local app in demo mode (leave public/config.js blank)
npm run build        # production build in dist/
npx vite preview --port 4173 & node tests/smoke.mjs   # 111-step end-to-end check
node tests/make-icons.mjs                             # redraw the app icons from src/lib/art.js
```

Code map: `src/ui/` screens (`train.js` is the Training tab, sport picker and custom sports; `stats.js` Analytics, drawn with `src/lib/charts.js`; `cardio.js` the Swim, Bike and custom sport pages; `meals.js` saved meals, recipe import and the menu helper), `src/data/` on-device storage, sync and the sports list (`sports.js`), `src/services/` backend, plan limits, ads, photo prep and exports (`exporter.js`), `supabase/` database SQL and the AI edge function.
