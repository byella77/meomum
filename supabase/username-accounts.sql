-- Additive migration: does not alter existing auth users or meomum_records.
-- Only the server-side service role may access account aliases or recovery hashes.
begin;
create table if not exists public.meomum_username_accounts (
  username text primary key check (username ~ '^[a-z0-9_]{3,24}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  internal_email text not null unique,
  recovery_hash text not null check (recovery_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.meomum_username_accounts enable row level security;
revoke all on public.meomum_username_accounts from public, anon, authenticated;
grant select, insert, update, delete on public.meomum_username_accounts to service_role;

create table if not exists public.meomum_username_limits (
  scope text not null,
  bucket timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (scope, bucket)
);
alter table public.meomum_username_limits enable row level security;
revoke all on public.meomum_username_limits from public, anon, authenticated;
grant select, insert, update, delete on public.meomum_username_limits to service_role;

create or replace function public.meomum_username_attempt(p_scope text, p_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  b timestamptz := pg_catalog.date_bin('10 minutes'::interval, pg_catalog.now(), '2000-01-01'::timestamptz);
  n integer;
begin
  if p_limit < 1 or p_limit > 500 or pg_catalog.length(p_scope) > 100 then
    return false;
  end if;
  insert into public.meomum_username_limits(scope,bucket,hits)
  values (p_scope,b,1)
  on conflict (scope,bucket) do update
    set hits=public.meomum_username_limits.hits+1
    where public.meomum_username_limits.hits < p_limit
  returning hits into n;
  -- Keep the table bounded. Expired rate-limit records contain no passwords or recovery codes.
  delete from public.meomum_username_limits where bucket < b-'1 day'::interval;
  return n is not null;
end;
$$;
revoke all on function public.meomum_username_attempt(text,integer) from public, anon, authenticated;
grant execute on function public.meomum_username_attempt(text,integer) to service_role;
commit;
