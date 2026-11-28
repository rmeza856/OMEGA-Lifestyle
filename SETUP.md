# Setting up Ambi

Ambi runs in **demo mode** until it's connected to your accounts: everything works, data stays on the device, and AI answers are samples. Connecting it takes three free accounts, each set up once.

## 1. GitHub (where the app lives online)
1. Create a free account at github.com.
2. Create a new **public** repository named `ambi`, with no files in it.
3. Tell Claude the repository name. Claude pushes the code to it.
4. In the repository: **Settings › Pages › Build and deployment › Source: GitHub Actions**.
5. After a minute or two the app is live at `https://YOUR-USERNAME.github.io/ambi/`.

The code is public, but it contains no keys or personal data. Your data lives in your Supabase account.

## 2. Supabase (logins, your saved data, Pro codes)
1. Create a free account at supabase.com and a new project named `ambi`. Pick the region closest to you and save the database password somewhere safe.
2. **SQL Editor › New query**: paste all of `supabase/migrations/0001_ambi.sql` and press **Run**.
3. **Authentication › Sign In / Providers › Email**: turn **Confirm email** off. (On the free plan, Supabase's built-in email only reaches you, so friends couldn't confirm their accounts otherwise.)
4. **Edge Functions › Deploy a new function › Via Editor**: name it `ambi`, replace the sample code with all of `supabase/functions/ambi/index.ts`, and deploy.
5. **Edge Functions › Secrets**: add `ANTHROPIC_API_KEY` with your key from step 3 below.
6. **Project Settings › API keys**: copy the **Project URL** and the **anon / publishable** key.
7. On GitHub, open `public/config.js`, press the pencil to edit, paste both values, and commit. The site redeploys by itself.

Free Supabase projects pause after about a week with no activity. Using the app keeps it awake; if it pauses, press **Restore** on the project's page.

## 3. Anthropic (the AI that reads photos)
1. Sign in at platform.claude.com.
2. **Billing**: add a small prepaid credit (for example $5) and set a monthly spend limit.
3. **API keys**: create a key and paste it into the Supabase secret from step 2.5.

Photo scans cost about 1–2¢ each with the default model (Claude Opus 5.5). This is billed separately from a Claude subscription.

## 4. Make yourself Pro
In Supabase **SQL Editor**, run (pick your own code):

```sql
insert into public.promo_codes (code, note) values ('YOUR-SECRET-CODE', 'Mine');
```

Then in Ambi: **Settings › Plan › Upgrade or enter a code**. Codes are case-insensitive.

Codes for friends, limited to 20 people and expiring at the end of 2026:

```sql
insert into public.promo_codes (code, max_uses, expires_at, note)
values ('AMBI-FRIENDS', 20, '2026-12-31', 'Friends');
```

To make anyone Pro or Free by hand: **Table Editor › profiles**, change `plan`.

## 5. Put it on your iPhone
Open the link in **Safari** › **•••** › **Share** › **Add to Home Screen** › leave **Open as Web App** on › **Add**.

## Changing the free plan later
- Daily AI scans: Supabase **Edge Functions › Secrets** › `FREE_DAILY_SCANS` (default 3) and `PRO_DAILY_SCANS` (default 100). Also update `src/services/plan.js` so the app shows the same number.
- History and workout limits: `src/services/plan.js`.
- Ads: every ad spot goes through `src/services/ads.js`. Today it shows Ambi's own "Go Pro" card. Swap in a real ad network there when Ambi moves to the App Store.
- AI model: Supabase secret `AI_MODEL` (default `claude-opus-5-5`). A cheaper model such as `claude-haiku-5-5` cuts the cost a lot; test it on real meals first.
