-- OMEGA Lifestyle: reports of wrong AI estimates and messages to support.
-- Run in Supabase SQL Editor after 0001-0004. Read them in Table Editor › feedback.
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('estimate', 'support')),
  reason text,
  message text check (char_length(message) <= 2000),
  data jsonb,
  app_version text,
  created_at timestamptz not null default now(),
  handled boolean not null default false
);
alter table public.feedback enable row level security;
-- People can send feedback for their own account but can't read anyone's, including their own (the owner reads it).
drop policy if exists "send own feedback" on public.feedback;
create policy "send own feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid());
create index if not exists feedback_new on public.feedback (created_at desc) where not handled;
