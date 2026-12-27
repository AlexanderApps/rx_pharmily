-- ============================================================================
-- Leaving a facility or organization, and deciding who joins, in one step
-- ============================================================================
-- Adds only; the current app keeps working as it does.

-- ----------------------------------------------------------------------
-- 1. People can leave by themselves. Until now only the owner or an admin
-- could take someone out. An owner can't: someone has to run it.
-- ----------------------------------------------------------------------
drop policy if exists "people leave a facility" on public.facility_memberships;
create policy "people leave a facility"
  on public.facility_memberships for delete
  to authenticated
  using (user_id = auth.uid() and role = 'Member');

drop policy if exists "people leave an organization" on public.organization_memberships;
create policy "people leave an organization"
  on public.organization_memberships for delete
  to authenticated
  using (user_id = auth.uid() and role = 'Member');

-- ----------------------------------------------------------------------
-- 2. A facility only gets into an organization with a yes. Its owner may
-- change the facility, and could set the organization directly. Taking it out
-- again stays free.
-- ----------------------------------------------------------------------
create or replace function public.protect_facility_organization()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.organization_id is not null
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'Ask to join the organization instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_facilities_organization on public.facilities;
create trigger protect_facilities_organization
  before update on public.facilities
  for each row when (new.organization_id is distinct from old.organization_id)
  execute function public.protect_facility_organization();

-- ----------------------------------------------------------------------
-- 3. Whoever runs an organization can take a facility out of it. They can't
-- change the facility itself, so the app's button for this did nothing.
-- ----------------------------------------------------------------------
create or replace function public.remove_facility_from_organization(p_facility_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.facilities
  set organization_id = null
  where id = p_facility_id
    and organization_id is not null
    and (public.is_admin() or public.is_organization_admin(organization_id));
  if not found then
    raise exception 'You can''t take this facility out.' using errcode = '42501';
  end if;
end;
$$;

-- ----------------------------------------------------------------------
-- 4. Who may say yes or no to someone who asks to join. The same people as
-- today: the platform's admins, and whoever runs an organization for people
-- who ask to join it.
-- ----------------------------------------------------------------------
create or replace function public.can_decide_join(p_kind text, p_target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or (p_kind = 'organization_member' and public.is_organization_admin(p_target));
$$;

-- The answer and what follows from it, together or not at all.
--   facility_member        a person asks to join a facility
--   organization_member    a person asks to join an organization
--   organization_facility  a facility asks to join an organization
create or replace function public.decide_join_request(
  p_kind text,
  p_request_id uuid,
  p_is_approved boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  asked record;
  answer public.request_status := case when p_is_approved then 'approved' else 'rejected' end;
  reason text := nullif(btrim(p_reason), '');
begin
  if public.is_account_restricted() then
    raise exception 'Your account is banned or suspended.' using errcode = '42501';
  end if;

  if p_kind = 'facility_member' then
    select facility_id as target, requested_by, status into asked
      from public.facility_membership_requests where id = p_request_id for update;
  elsif p_kind = 'organization_member' then
    select organization_id as target, requested_by, status into asked
      from public.organization_membership_requests where id = p_request_id for update;
  elsif p_kind = 'organization_facility' then
    select organization_id as target, requested_by, status, facility_id into asked
      from public.facility_organization_requests where id = p_request_id for update;
  else
    raise exception 'Unknown kind of request: %', p_kind;
  end if;

  if not found or not public.can_decide_join(p_kind, asked.target) then
    raise exception 'You can''t decide on this.' using errcode = '42501';
  end if;
  if asked.status <> 'pending' then
    raise exception 'This was decided already.' using errcode = 'P0001';
  end if;

  if p_kind = 'facility_member' then
    if p_is_approved then
      insert into public.facility_memberships (facility_id, user_id, role)
      values (asked.target, asked.requested_by, 'Member')
      on conflict (facility_id, user_id) do nothing;
    end if;
    update public.facility_membership_requests
    set status = answer, review_comment = reason, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
  elsif p_kind = 'organization_member' then
    if p_is_approved then
      insert into public.organization_memberships (organization_id, user_id, role)
      values (asked.target, asked.requested_by, 'Member')
      on conflict (organization_id, user_id) do nothing;
    end if;
    update public.organization_membership_requests
    set status = answer, review_comment = reason, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
  else
    if p_is_approved then
      update public.facilities set organization_id = asked.target
      where id = asked.facility_id and organization_id is null;
      if not found then
        raise exception 'This facility is in another organization already.' using errcode = 'P0001';
      end if;
    end if;
    update public.facility_organization_requests
    set status = answer, review_comment = reason, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
  end if;
end;
$$;

revoke execute on function public.remove_facility_from_organization(uuid) from public, anon;
revoke execute on function public.can_decide_join(text, uuid) from public, anon;
revoke execute on function public.decide_join_request(text, uuid, boolean, text) from public, anon;
grant execute on function public.remove_facility_from_organization(uuid) to authenticated;
grant execute on function public.can_decide_join(text, uuid) to authenticated;
grant execute on function public.decide_join_request(text, uuid, boolean, text) to authenticated;

-- ----------------------------------------------------------------------
-- 5. Someone who takes back what they asked, or asks a second time.
-- ----------------------------------------------------------------------
drop policy if exists "people take back a request to join" on public.facility_membership_requests;
create policy "people take back a request to join"
  on public.facility_membership_requests for delete
  to authenticated
  using (requested_by = auth.uid() and status = 'pending');

drop policy if exists "people take back a request to join" on public.organization_membership_requests;
create policy "people take back a request to join"
  on public.organization_membership_requests for delete
  to authenticated
  using (requested_by = auth.uid() and status = 'pending');
