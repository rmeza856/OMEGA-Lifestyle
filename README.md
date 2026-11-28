# OMEGA Lifestyle

**O**ptimize **M**acros, **E**ndurance, **G**ains, **A**thletics. A phone app for food and training, with one calendar that shows whether you're on track. Built as an installable web app for iPhone (home-screen name: OMEGA).

- **Food:** calories, protein and carbs against a Maintenance, Cut or Bulk target you set. Snap a meal or a nutrition label (AI reads it and asks about portions or servings), or type it in.
- **Train:** every sport you track, with a switcher at the top that remembers the last one.
  - **Gym:** build workouts once, then log weight and reps with last time's numbers filled in.
  - **Runs:** date, type, miles and time, with pace worked out.
  - **Swim:** Freestyle, Mixed, Drills or Open water; yards or meters; pace per 100.
  - **Bike:** Road, Indoor, Mountain or Commute; miles and time; average mph.
  - **Custom sports (Pro, in gold):** your own name and weekly goal, logged as sets and reps, distance and time, or duration.
- **Sport picker** after sign-up. Food is always on. Free tracks 2 sports; Pro any number. Each sport has a weekly goal of 1–7.
- **Calendar:** a food dot plus a dot per sport in its color (3 dots and a "+" past 4 sports); a week gets its check when every sport met its goal.
- **Settings:** sports (plus/minus; hiding a sport keeps its data), goals, day or night theme, type lists, backups, account.
- **Free and Pro:** Free has 3 AI scans a day (Claude Haiku 5.5), Food + 2 sports, 7 days of history, 3 workouts and an ad spot. Pro has 30 AI scans a day on Claude Opus 5.5, any number of sports, full history, unlimited workouts and no ads. Planned prices: $18.99 a month or $90 for 6 months. Pro is unlocked with a code until payments are built.

See **SETUP.md** to connect it to Supabase and Anthropic.

## Development
```bash
npm install
npm run dev          # local app in demo mode (leave public/config.js blank)
npm run build        # production build in dist/
npx vite preview --port 4173 & node tests/smoke.mjs   # 87-step end-to-end check
node tests/make-icons.mjs                             # redraw the app icons from src/lib/art.js
```

Code map: `src/ui/` screens (`train.js` is the Train tab, sport picker and custom sports; `cardio.js` the Swim, Bike and custom sport pages), `src/data/` on-device storage, sync and the sports list (`sports.js`), `src/services/` backend, plan limits, ads and photo prep, `supabase/` database SQL and the AI edge function.
