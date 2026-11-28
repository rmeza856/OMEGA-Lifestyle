-- OMEGA Lifestyle database. Paste this whole file into Supabase > SQL Editor and press Run (safe to run again).

-- 1. Profiles: one row per account. "plan" is free or pro. People can read their own plan but never change it;
--    it only changes through redeem_code() below or by you in the Table Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_source text,
  promo_code text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists profiles_read_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- 2. Records: everything people log (food, workouts, runs, settings), synced from the app.
create table if not exists public.records (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('settings', 'entry', 'workout', 'session', 'run')),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists records_user_updated on public.records (user_id, updated_at);
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records for each row execute function public.touch_updated_at();
alter table public.records enable row level security;
drop policy if exists records_select on public.records;
drop policy if exists records_insert on public.records;
drop policy if exists records_update on public.records;
create policy records_select on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy records_insert on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy records_update on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 3. Pro codes. Nobody can read this table from the app; codes are checked by redeem_code().
create table if not exists public.promo_codes (
  code text primary key check (code = upper(code)),
  plan text not null default 'pro' check (plan in ('pro')),
  max_uses integer,
  uses integer not null default 0,
  expires_at timestamptz,
  note text,
  created_at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;
create table if not exists public.promo_redemptions (
  code text not null references public.promo_codes (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.promo_redemptions enable row level security;

create or replace function public.redeem_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  c public.promo_codes%rowtype;
  uid uuid := auth.uid();
begin
  if uid is null then return 'signed_out'; end if;
  select * into c from public.promo_codes where code = upper(trim(p_code)) for update;
  if not found then return 'invalid'; end if;
  if c.expires_at is not null and c.expires_at < now() then return 'expired'; end if;
  if not exists (select 1 from public.promo_redemptions where code = c.code and user_id = uid) then
    if c.max_uses is not null and c.uses >= c.max_uses then return 'used_up'; end if;
    insert into public.promo_redemptions (code, user_id) values (c.code, uid);
    update public.promo_codes set uses = uses + 1 where code = c.code;
  end if;
  insert into public.profiles (id) values (uid) on conflict (id) do nothing;
  update public.profiles set plan = c.plan, pro_source = 'code', promo_code = c.code where id = uid;
  return 'ok';
end $$;
revoke all on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;

-- 4. AI usage, for the daily scan limit (3 a day on Free). Written by the "omega" edge function.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text,
  model text,
  input_tokens integer,
  output_tokens integer
);
create index if not exists ai_usage_user_time on public.ai_usage (user_id, created_at);
alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_read_own on public.ai_usage;
create policy ai_usage_read_own on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.ai_used_today(p_user uuid, p_tz text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.ai_usage
  where user_id = p_user and created_at >= (date_trunc('day', now() at time zone p_tz) at time zone p_tz);
$$;
revoke all on function public.ai_used_today(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_used_today(uuid, text) to service_role;
