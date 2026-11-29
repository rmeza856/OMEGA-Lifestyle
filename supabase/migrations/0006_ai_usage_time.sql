-- OMEGA Lifestyle: lets the edge function count today's AI calls across all users quickly
-- (the AI_DAILY_CAP_ALL_USERS safety limit). Run after 0001-0005 (or 0001-0004 if you skipped 0005).
create index if not exists ai_usage_time on public.ai_usage (created_at);
