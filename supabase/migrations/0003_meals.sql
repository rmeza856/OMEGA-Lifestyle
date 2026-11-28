-- OMEGA Lifestyle: saved meals, recipe import and "What should I order?".
-- Run this after 0002_sports.sql (Supabase > SQL Editor > paste > Run). Safe to run again.
--
-- New record kind synced from the app:
--   meal  { name, items: [{ name, kcal, p, c }], servings, src: 'log'|'built'|'recipe', created }
--         For a recipe, items are the whole batch and one serving is the total divided by servings.
-- AI usage kinds written by the "omega" edge function now also include 'recipe', 'menu' (Pro, counts as a
-- daily scan) and 'menu_free' (Free's one try a week, which doesn't count toward the daily scans).

alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('settings', 'entry', 'workout', 'session', 'run', 'swim', 'bike', 'activity', 'meal'));

create or replace function public.ai_used_today(p_user uuid, p_tz text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.ai_usage
  where user_id = p_user and kind is distinct from 'menu_free'
    and created_at >= (date_trunc('day', now() at time zone p_tz) at time zone p_tz);
$$;
revoke all on function public.ai_used_today(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_used_today(uuid, text) to service_role;
