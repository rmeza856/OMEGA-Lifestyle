# Setting up OMEGA Lifestyle

OMEGA Lifestyle runs in **demo mode** until it's connected to your accounts: everything works, data stays on the device, and AI answers are samples. Connecting it takes three free accounts, each set up once.

## 1. GitHub (where the app lives online) — done
The code is in `rmeza856/OMEGA-Lifestyle`, and every change to `main` republishes the app at
`https://rmeza856.github.io/OMEGA-Lifestyle/` (**Settings › Pages › Source: GitHub Actions**).

The code is public, but it contains no keys or personal data. Your data lives in your Supabase account.

## 2. Supabase (logins, your saved data, Pro codes)
1. Create a free account at supabase.com and a new project named `omega`. Pick the region closest to you and save the database password somewhere safe.
2. **SQL Editor › New query**: paste all of `supabase/migrations/0001_omega.sql` and press **Run**. Then do the same with `supabase/migrations/0002_sports.sql` (swimming, biking and custom sports) and `supabase/migrations/0003_meals.sql` (saved meals, recipe import and the menu helper).
3. **Authentication › Sign In / Providers › Email**: turn **Confirm email** off. (On the free plan, Supabase's built-in email only reaches you, so friends couldn't confirm their accounts otherwise.)
4. **Edge Functions › Deploy a new function › Via Editor**: name it `omega`, replace the sample code with all of `supabase/functions/omega/index.ts`, and deploy.
5. **Edge Functions › Secrets**: add `ANTHROPIC_API_KEY` with your key from step 3 below.
6. **Project Settings › API keys**: copy the **Project URL** and the **anon / publishable** key.
7. On GitHub, open `public/config.js`, press the pencil to edit, paste both values, and commit. The site redeploys by itself.

Free Supabase projects pause after about a week with no activity. Using the app keeps it awake; if it pauses, press **Restore** on the project's page.

## 3. Anthropic (the AI that reads photos)
1. Sign in at platform.claude.com.
2. **Billing**: add a small prepaid credit (for example $5) and set a monthly spend limit.
3. **API keys**: create a key and paste it into the Supabase secret from step 2.5.

Pro scans use Claude Opus 5.5 (about 1–2¢ each) and Free scans use Claude Haiku 5.5 (about 0.04¢ each). This is billed separately from a Claude subscription.

## 4. Make yourself Pro
In Supabase **SQL Editor**, run (pick your own code):

```sql
insert into public.promo_codes (code, note) values ('YOUR-SECRET-CODE', 'Mine');
```

Then in the app: **Settings › Plan › Upgrade or enter a code**. Codes are case-insensitive.

Codes for friends, limited to 20 people and expiring at the end of 2026:

```sql
insert into public.promo_codes (code, max_uses, expires_at, note)
values ('OMEGA-FRIENDS', 20, '2026-12-31', 'Friends');
```

To make anyone Pro or Free by hand: **Table Editor › profiles**, change `plan`.

## 5. Put it on your iPhone
Open the link in **Safari** › **•••** › **Share** › **Add to Home Screen** › leave **Open as Web App** on › **Add**.

## Changing the free plan later
- Daily AI scans: Supabase **Edge Functions › Secrets** › `FREE_DAILY_SCANS` (default 3) and `PRO_DAILY_SCANS` (default 30). Also update `src/services/plan.js` so the app shows the same number.
- History, workout and sport limits (Free = Food + 2 sports), and whether Free may swap a sport later (`FREE_CAN_SWAP`): `src/services/plan.js`.
- Ads: every ad spot goes through `src/services/ads.js`. Today it shows OMEGA's own "Go Pro" card. Swap in a real ad network there when OMEGA moves to the App Store.
- AI models: Supabase secrets `AI_MODEL` for Pro scans (default `claude-opus-5-5`) and `FREE_AI_MODEL` for Free scans (default `claude-haiku-5-5`, about 40 times cheaper). Compare them on real meals and labels; if Haiku's estimates are too rough, set `FREE_AI_MODEL` to `claude-opus-5-5`.
