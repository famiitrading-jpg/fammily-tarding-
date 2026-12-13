-- Fix: "permission denied for table records_history" when an entry is updated.
-- The history trigger now runs with the table owner's rights (security definer). Nobody can call it
-- directly: it only runs inside the trigger, and EXECUTE is revoked from every API role.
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
