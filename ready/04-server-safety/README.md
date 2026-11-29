# 04 · Server safety limits

**What it adds (all in the `omega` edge function):**
- **6 AI scans a minute per person** (`AI_PER_MINUTE`). Stops a stuck loop or a script from burning scans; the app
  says "Too many scans at once. Wait a minute, then try again."
- **A daily cap on AI calls across all users** (`AI_DAILY_CAP_ALL_USERS`, default 2,000; 0 turns it off). A circuit
  breaker for your bill: if something unusual happens, AI scans pause until midnight UTC and the app says so
  (barcodes and typing still work). Raise it as you grow (2,000 photo calls ≈ $20–60 a day at worst).
- **Uploads over 12 MB are refused** before any work is done.

Files: `supabase/functions/omega/index.ts`, `supabase/migrations/0006_ai_usage_time.sql` (an index so the daily
count stays fast; tested on Postgres 16), and two messages in `food.js` `aiFail()`.

## Your steps
1. Supabase **SQL Editor**: run `supabase/migrations/0006_ai_usage_time.sql`.
2. Redeploy the `omega` edge function with the new `index.ts` (same as the first deploy: paste and Deploy).
3. Optional secrets: `AI_PER_MINUTE`, `AI_DAILY_CAP_ALL_USERS`.
4. Also set a **monthly spend limit** in the Anthropic console (Billing › Limits). That's the final backstop.

## Apply
`git apply --3way ready/04-server-safety/server-safety.patch`. No new smoke steps (server-only); check with
`npx esbuild supabase/functions/omega/index.ts --format=esm --log-level=error > /dev/null`.

## After
CLAUDE.md: remove "Add a per-minute rate limit to the edge function" from the launch checklist; list the two new secrets.
