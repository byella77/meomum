-- Apply as database owner. Push endpoints and encryption keys are service-only.
create table if not exists public.meomum_push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription jsonb not null,
  settings jsonb not null,
  morning_sent date,
  evening_sent date,
  updated_at timestamptz not null default now()
);
alter table public.meomum_push_subscriptions enable row level security;
revoke all on public.meomum_push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.meomum_push_subscriptions to service_role;
