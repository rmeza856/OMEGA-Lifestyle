-- OMEGA Lifestyle: separate daily limits for label scans and meal photos.
-- Run this after 0003_meals.sql (Supabase > SQL Editor > paste > Run). Safe to run again.
--
-- The "omega" edge function now counts two things per day:
--   label scans: kinds 'label' (label photo), 'barcode' (database lookup) and 'text' (fill in from the name)
--   meal photos: kinds 'photo' (AI meal photo), 'recipe' and 'menu' (Pro only)
-- 'menu_free' (Free's one "What should I order?" try a week) counts toward neither.

create or replace function public.ai_used_today_kinds(p_user uuid, p_tz text, p_kinds text[]) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.ai_usage
  where user_id = p_user and kind = any (p_kinds)
    and created_at >= (date_trunc('day', now() at time zone p_tz) at time zone p_tz);
$$;
revoke all on function public.ai_used_today_kinds(uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.ai_used_today_kinds(uuid, text, text[]) to service_role;
