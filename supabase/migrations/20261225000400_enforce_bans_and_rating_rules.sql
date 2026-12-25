-- ============================================================================
-- Bans and suspensions stop writes; no rating your own facility/organization
-- ============================================================================

-- ----------------------------------------------------------------------
-- 1. A banned or suspended account can't change anything.
-- The app only shows such people the "Account Banned/Suspended" screen, but
-- the database still accepted their API calls. A trigger rather than policies,
-- because it also covers security definer functions (likes, votes, starting a
-- chat, ERP calls), which row-level security doesn't.
--
-- Same rule as isCurrentlyRestricted() in the app: an expired suspension no
-- longer counts, even before the hourly job clears it.
-- auth.uid() is null for the service role, cron and the SQL editor.
-- ----------------------------------------------------------------------
create or replace function public.is_account_restricted()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (is_banned or (is_suspended and suspended_until > now()))
  );
$$;

create or replace function public.block_restricted_accounts()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and public.is_account_restricted() then
    raise exception 'Your account is banned or suspended.';
  end if;
  return null;
end;
$$;

-- Every table except the person's own device and notification settings.
-- A table added by a later migration needs this trigger too.
do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and not c.relispartition
      -- skip anything owned by an extension or by Supabase itself
      and pg_has_role(current_user, c.relowner, 'usage')
      and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
      and c.relname not in ('push_subscriptions', 'notification_settings')
  loop
    execute format('drop trigger if exists block_restricted_accounts on public.%I', t.relname);
    execute format(
      'create trigger block_restricted_accounts before insert or update or delete on public.%I
         for each statement execute function public.block_restricted_accounts()',
      t.relname
    );
  end loop;
end;
$$;

-- ----------------------------------------------------------------------
-- 2. Facility staff can't rate their facility, nor an organization's admin
-- their organization. The app already hides the button from exactly these
-- people. Restrictive, so it also applies on top of the admin policy.
-- Ratings that already exist stay, and can still be deleted.
-- ----------------------------------------------------------------------
drop policy if exists "no rating your own facility or organization" on public.ratings;
create policy "no rating your own facility or organization"
  on public.ratings as restrictive for insert
  to authenticated
  with check (
    not (entity_type = 'facility' and public.is_facility_member(entity_id))
    and not (entity_type = 'organization' and public.is_organization_admin(entity_id))
  );

drop policy if exists "no changing a rating of your own facility or organization" on public.ratings;
create policy "no changing a rating of your own facility or organization"
  on public.ratings as restrictive for update
  to authenticated
  using (true)
  with check (
    not (entity_type = 'facility' and public.is_facility_member(entity_id))
    and not (entity_type = 'organization' and public.is_organization_admin(entity_id))
  );
