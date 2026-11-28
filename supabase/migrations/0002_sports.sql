-- OMEGA Lifestyle: swimming, biking and custom sports.
-- Run this after 0001_omega.sql (Supabase > SQL Editor > paste > Run). Safe to run again.
--
-- New record kinds synced from the app:
--   swim      { date, type, d, u: 'yd'|'m', t (seconds), ts }
--   bike      { date, type, mi, t (seconds), ts }
--   activity  { sport: custom sport id, log: 'sets'|'dist'|'dur', date, ts, ... } for custom sports (Pro)
-- Which sports someone tracks, and their custom sport definitions, live in their settings record
-- (sports: ['lift', 'run'] by default, customSports: [...]), so no new table is needed.

alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('settings', 'entry', 'workout', 'session', 'run', 'swim', 'bike', 'activity'));
