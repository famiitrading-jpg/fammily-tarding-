-- FAMII FOOD COMPANY · Inventory — database setup for Supabase.
-- Run once in Supabase → SQL Editor → New query → paste → Run. Safe to run again.

-- 1) One row per entry (product, purchase, van sheet, kiosk day, stock count, …), owned by your login.
create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  coll       text        not null check (coll in ('settings','products','customers','purchases','vanSales','vanDays','kiosk','locations','stockCounts')),
  id         text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, coll, id)
);
create index if not exists records_user_updated_idx on public.records (user_id, updated_at);

-- 2) Every earlier version of every entry is kept here automatically (for recovery; not reachable from the app).
create table if not exists public.records_history (
  history_id bigint generated always as identity primary key,
  user_id    uuid        not null,
  coll       text        not null,
  id         text        not null,
  data       jsonb,
  deleted    boolean     not null,
  changed_at timestamptz not null default now()
);
create index if not exists records_history_lookup_idx on public.records_history (user_id, coll, id, changed_at desc);

-- 3) The server sets the change time (devices' clocks are never trusted) and archives the old version.
create or replace function public.records_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' then
    insert into public.records_history (user_id, coll, id, data, deleted)
    values (old.user_id, old.coll, old.id, old.data, old.deleted);
  end if;
  return new;
end $$;
revoke execute on function public.records_before_write() from public, anon, authenticated;
drop trigger if exists records_before_write on public.records;
create trigger records_before_write before insert or update on public.records
  for each row execute function public.records_before_write();

-- 4) Security: row level security on, only the signed-in owner can see / add / change their rows.
alter table public.records         enable row level security;
alter table public.records_history enable row level security;   -- no policies = no API access at all

revoke all on public.records         from anon, authenticated;
revoke all on public.records_history from anon, authenticated;
grant select, insert, update on public.records to authenticated;  -- explicit grant (new projects need it)

drop policy if exists records_select_own on public.records;
drop policy if exists records_insert_own on public.records;
drop policy if exists records_update_own on public.records;
create policy records_select_own on public.records for select to authenticated
  using ((select auth.uid()) = user_id);
create policy records_insert_own on public.records for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy records_update_own on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- No DELETE policy: the app marks entries as deleted (deleted = true) so other devices learn about it.
