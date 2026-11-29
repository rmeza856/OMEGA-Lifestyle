-- OMEGA Lifestyle: Stripe subscriptions. Run in Supabase SQL Editor after the earlier migrations.
-- Written only by the "billing" edge function (service role); people can read their own row, never change it.
alter table public.profiles add column if not exists stripe_customer_id text unique;
alter table public.profiles add column if not exists stripe_subscription_id text;
alter table public.profiles add column if not exists sub_status text;          -- Stripe's status: active, trialing, past_due, canceled...
alter table public.profiles add column if not exists sub_interval text;        -- 'month' or '6month'
alter table public.profiles add column if not exists pro_until timestamptz;    -- end of the paid period
alter table public.profiles add column if not exists cancel_at_period_end boolean not null default false;

-- Stripe sends each event at least once; remembering the ids makes repeats harmless.
create table if not exists public.stripe_events (
  id text primary key,
  type text,
  received_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;  -- no policies: only the edge function reads or writes it
