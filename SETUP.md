# Setting up AVRIX

AVRIX runs in **demo mode** until it's connected to your accounts: everything works, data stays on the device, and AI answers are samples. Connecting it takes three free accounts, each set up once.

## 1. GitHub (where the app lives online) — done
The web address still says OMEGA-Lifestyle (it comes from the GitHub repository's name). To change it, see ready/owner-checklist.md › Web address.

The code is in `rmeza856/OMEGA-Lifestyle`, and every change to `main` republishes the app at
`https://rmeza856.github.io/OMEGA-Lifestyle/` (**Settings › Pages › Source: GitHub Actions**).

The code is public, but it contains no keys or personal data. Your data lives in your Supabase account.

## 2. Supabase (logins, your saved data, Pro codes)
1. Create a free account at supabase.com and a new project named `avrix`. Pick the region closest to you and save the database password somewhere safe.
2. **SQL Editor › New query**: paste all of `supabase/migrations/0001_avrix.sql` and press **Run**. Then do the same with `supabase/migrations/0002_sports.sql` (swimming, biking and custom sports) `supabase/migrations/0003_meals.sql` (saved meals, recipe import and the menu helper) `supabase/migrations/0004_scan_limits.sql` (separate limits for label scans and meal photos), `supabase/migrations/0005_feedback.sql` (support messages and wrong-estimate reports) and `supabase/migrations/0006_ai_usage_time.sql` (keeps the safety limits fast).
3. **Authentication › Sign In / Providers › Email**: turn **Confirm email** off. (On the free plan, Supabase's built-in email only reaches you, so friends couldn't confirm their accounts otherwise.)
   **Authentication › URL Configuration**: set **Site URL** to `https://rmeza856.github.io/OMEGA-Lifestyle/` and add the same address under **Redirect URLs**, so password-reset links open the app.
4. **Edge Functions › Deploy a new function › Via Editor**: name it `avrix`, replace the sample code with all of `supabase/functions/avrix/index.ts`, and deploy.
5. **Edge Functions › Secrets**: add `ANTHROPIC_API_KEY` with your key from step 3 below.
6. **Project Settings › API keys**: copy the **Project URL** and the **anon / publishable** key.
7. On GitHub, open `public/config.js`, press the pencil to edit, paste both values, and commit. The site redeploys by itself.

**Before real users join:** Supabase's built-in email only reaches your own team and sends a few an hour, so password-reset emails won't reach other people. Set up a sender under **Authentication › Emails › SMTP Settings** (Resend's free plan, 3,000 emails a month, needs a domain you own, about $10–15 a year), then turn **Confirm email** back on. You can reword the "Reset password" email under **Authentication › Emails**.

Free Supabase projects pause after about a week with no activity. Using the app keeps it awake; if it pauses, press **Restore** on the project's page.

## 3. Anthropic (the AI that reads photos)
1. Sign in at platform.claude.com.
2. **Billing**: add a small prepaid credit (for example $5) and set a monthly spend limit.
3. **API keys**: create a key and paste it into the Supabase secret from step 2.5.

AI meal photos (Pro) use Claude Opus 5.5, about 1–2¢ each. Nutrition-label photos use Claude Haiku 5.5, about 0.03¢ each. Barcodes are looked up for free in Open Food Facts, no AI. This is billed separately from a Claude subscription.

## 4. Make yourself Pro
In Supabase **SQL Editor**, run (pick your own code):

```sql
insert into public.promo_codes (code, note) values ('YOUR-SECRET-CODE', 'Mine');
```

Then in the app: **Settings › Plan › Upgrade or enter a code**. Codes are case-insensitive.

Codes for friends, limited to 20 people and expiring at the end of 2026:

```sql
insert into public.promo_codes (code, max_uses, expires_at, note)
values ('AVRIX-FRIENDS', 20, '2026-12-31', 'Friends');
```

To make anyone Pro or Free by hand: **Table Editor › profiles**, change `plan`.

## 5. Support messages and wrong-estimate reports
People write to you from **Settings › Help › Contact support**, and tap **Wrong estimate? Tell us** under a scan result (the AI's answer is sent, never the photo). Read them in Supabase **Table Editor › feedback** and tick `handled` when done.

**Your support email isn't created yet.** Until it is, the legal pages tell people to use Contact support in the app. When you have it, tell Claude "my support email is …" and it will add it to the legal pages and the Help screen.

## 6. Put it on your iPhone
Open the link in **Safari** › **•••** › **Share** › **Add to Home Screen** › leave **Open as Web App** on › **Add**.

## Changing the free plan later
- Daily limits: Supabase **Edge Functions › Secrets** › `FREE_LABEL_SCANS` (default 3) and `PRO_LABEL_SCANS` (default 50) for label photos, barcodes and "fill in from the name"; `PRO_MEAL_PHOTOS` (default 20) for AI meal photos, recipes and menu picks (Pro only). Also update `src/services/plan.js` so the app shows the same numbers.
- History, workout and sport limits (Free = Food + 2 sports), and whether Free may swap a sport later (`FREE_CAN_SWAP`): `src/services/plan.js`.
- Ads: every ad spot goes through `src/services/ads.js`. Today it shows AVRIX's own "Go Pro" card. Swap in a real ad network there when AVRIX moves to the App Store.
- Safety limits (Supabase secrets): `AI_PER_MINUTE` (default 6 AI scans a minute per person) and `AI_DAILY_CAP_ALL_USERS` (default 2,000 AI calls a day across everyone, a circuit breaker for your bill; 0 turns it off). Uploads over 12 MB are refused. Raise the daily cap as you grow. Keep the monthly spend limit in the Anthropic console as the final backstop.
- AI models: Supabase secrets `AI_MODEL` for meal photos, recipes and Pro's menu picks (default `claude-opus-5-5`), `LABEL_AI_MODEL` for label photos (default `claude-haiku-5-5`, about 40 times cheaper) and `FREE_AI_MODEL` for Free's typed fill-ins and weekly menu try (default `claude-haiku-5-5`). Test labels on real packages; if Haiku misreads them, set `LABEL_AI_MODEL` to `claude-sonnet-5-5`. Meal photos think harder than the rest (`PHOTO_AI_EFFORT`, default `high`; `AI_EFFORT`, default `medium`, covers everything else). If photos cost more than you want, set `PHOTO_AI_EFFORT` to `medium`.
