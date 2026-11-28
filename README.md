# Ambi

A phone app for food, lifting and running, with one calendar that shows whether you're on track. Built as an installable web app for iPhone.

- **Food:** calories, protein and carbs against a Maintenance, Cut or Bulk target you set. Snap a meal or a nutrition label (AI reads it and asks about portions or servings), or type it in.
- **Gym:** build workouts once, then log weight and reps with last time's numbers filled in.
- **Runs:** date, type, miles and time, with pace worked out.
- **Calendar:** food, lift and run dots on every day, week checks for 3 lifts and 2 runs.
- **Settings:** goals, day or night theme, run types, backups, account.
- **Free and Pro:** Free has 3 AI scans a day, 7 days of history, 3 workouts and an ad spot. Pro is unlocked with a code for now.

See **SETUP.md** to connect it to GitHub, Supabase and Anthropic.

## Development
```bash
npm install
npm run dev          # local app in demo mode (leave public/config.js blank)
npm run build        # production build in dist/
npx vite preview --port 4173 & node tests/smoke.mjs   # 45-step end-to-end check
```

Code map: `src/ui/` screens, `src/data/` on-device storage and sync, `src/services/` backend, plan limits, ads and photo prep, `supabase/` database SQL and the AI edge function.
