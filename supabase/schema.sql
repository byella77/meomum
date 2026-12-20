-- Private per-account QT records. Execute in the Supabase SQL editor.
-- Only an authenticated owner can read/write their own records; no public access.
create table if not exists public.meomum_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.meomum_records enable row level security;
revoke all on public.meomum_records from anon, authenticated;
grant select, insert, update on public.meomum_records to authenticated;
drop policy if exists "read own QT" on public.meomum_records;
create policy "read own QT" on public.meomum_records for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "insert own QT" on public.meomum_records;
create policy "insert own QT" on public.meomum_records for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own QT" on public.meomum_records;
create policy "update own QT" on public.meomum_records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Optimistic revision checks are required by the client. Server-generated revision/time.
create or replace function public.meomum_bump_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.day <> old.day then
    raise exception 'record identity cannot be changed';
  end if;
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists meomum_record_revision on public.meomum_records;
create trigger meomum_record_revision before update on public.meomum_records
for each row execute function public.meomum_bump_revision();
