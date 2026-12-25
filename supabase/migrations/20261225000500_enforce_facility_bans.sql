-- ============================================================================
-- Banning or suspending a facility or organization has an effect
-- ============================================================================
-- Until now only the admin pages read this status. From here on, while the ban
-- or suspension lasts:
--   * its staff can't post, respond or change anything on its behalf, from the
--     app or from ERPNext;
--   * its listings are hidden from everyone but its own staff and admins.
-- Nothing is deleted: lifting the ban brings the listings back as they were.
-- Quotes and claims it already sent stay visible to whoever received them.

-- Same rule as is_account_restricted(): an expired suspension doesn't count.
create or replace function public.is_facility_restricted(p_facility_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.facilities
    where id = p_facility_id
      and (is_banned or (is_suspended and suspended_until > now()))
  );
$$;

create or replace function public.is_organization_restricted(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organizations
    where id = p_organization_id
      and (is_banned or (is_suspended and suspended_until > now()))
  );
$$;

-- ----------------------------------------------------------------------
-- 1. Staff can't act on its behalf.
-- A trigger, so it also covers the ERPNext functions, which bypass row-level
-- security. The other side may still act: an RFQ's owner can reject or award
-- a quote from a facility that has since been banned.
--
-- Arguments: the facility column; for item tables also the parent table and
-- the column pointing to it.
-- ----------------------------------------------------------------------
create or replace function public.block_restricted_facilities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_facility uuid;
begin
  if auth.uid() is null or public.is_admin() then
    return coalesce(new, old);
  end if;

  -- Both versions of an updated row, so it can't be moved out of (or into)
  -- the banned facility either.
  foreach v_row in array array_remove(array[to_jsonb(old), to_jsonb(new)], null) loop
    if tg_nargs = 3 then
      execute format('select %I from public.%I where id = $1', tg_argv[0], tg_argv[1])
        into v_facility using (v_row ->> tg_argv[2])::uuid;
    else
      v_facility := (v_row ->> tg_argv[0])::uuid;
    end if;

    if public.is_facility_restricted(v_facility)
       and (tg_op = 'INSERT' and tg_nargs = 1
            or public.is_facility_member(v_facility)
            or v_row ->> 'posted_by' = auth.uid()::text) then
      raise exception 'This facility is banned or suspended.';
    end if;

    if tg_table_name = 'jobs'
       and public.is_organization_restricted((v_row ->> 'organization_id')::uuid) then
      raise exception 'This organization is banned or suspended.';
    end if;
  end loop;

  return coalesce(new, old);
end;
$$;

drop trigger if exists block_restricted_facilities on public.rxrfqs;
create trigger block_restricted_facilities
  before insert or update or delete on public.rxrfqs
  for each row execute function public.block_restricted_facilities('facility_id');

drop trigger if exists block_restricted_facilities on public.donations;
create trigger block_restricted_facilities
  before insert or update or delete on public.donations
  for each row execute function public.block_restricted_facilities('facility_id');

drop trigger if exists block_restricted_facilities on public.mediscope_requests;
create trigger block_restricted_facilities
  before insert or update or delete on public.mediscope_requests
  for each row execute function public.block_restricted_facilities('facility_id');

drop trigger if exists block_restricted_facilities on public.jobs;
create trigger block_restricted_facilities
  before insert or update or delete on public.jobs
  for each row execute function public.block_restricted_facilities('facility_id');

drop trigger if exists block_restricted_facilities on public.rxrfq_responses;
create trigger block_restricted_facilities
  before insert or update or delete on public.rxrfq_responses
  for each row execute function public.block_restricted_facilities('vendor_facility_id');

drop trigger if exists block_restricted_facilities on public.mediscope_responses;
create trigger block_restricted_facilities
  before insert or update or delete on public.mediscope_responses
  for each row execute function public.block_restricted_facilities('vendor_facility_id');

drop trigger if exists block_restricted_facilities on public.donation_responses;
create trigger block_restricted_facilities
  before insert or update or delete on public.donation_responses
  for each row execute function public.block_restricted_facilities('responder_facility_id');

drop trigger if exists block_restricted_facilities on public.rxrfq_response_items;
create trigger block_restricted_facilities
  before insert or update or delete on public.rxrfq_response_items
  for each row execute function public.block_restricted_facilities('vendor_facility_id', 'rxrfq_responses', 'response_id');

drop trigger if exists block_restricted_facilities on public.rxrfq_additional_costs;
create trigger block_restricted_facilities
  before insert or update or delete on public.rxrfq_additional_costs
  for each row execute function public.block_restricted_facilities('vendor_facility_id', 'rxrfq_responses', 'response_id');

drop trigger if exists block_restricted_facilities on public.donation_response_items;
create trigger block_restricted_facilities
  before insert or update or delete on public.donation_response_items
  for each row execute function public.block_restricted_facilities('responder_facility_id', 'donation_responses', 'response_id');

-- ----------------------------------------------------------------------
-- 2. Its listings are hidden.
-- RxRFQs, donations and MediScope requests all go through can_view_*: the
-- select policies, their item lists, and the ERPNext feeds. Staff and admins
-- pass the policies before reaching these. Otherwise unchanged.
-- ----------------------------------------------------------------------
create or replace function public.can_view_rxrfq(p_rxrfq_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1 from public.rxrfqs r
      where r.id = p_rxrfq_id and public.is_facility_restricted(r.facility_id)
    )
    and (
      exists (
        select 1 from public.rxrfqs r
        where r.id = p_rxrfq_id and r.visibility_scope = 'All'
      )
      or exists (
        select 1
        from public.rxrfq_visibility_rules vr
        join public.facility_memberships fm on fm.user_id = auth.uid()
        join public.facilities f on f.id = fm.facility_id
        where vr.rxrfq_id = p_rxrfq_id
          and (
            (vr.rule_type = 'Specific Facility' and vr.facility_id = f.id)
            or (vr.rule_type = 'Region' and vr.region = f.region)
            or (vr.rule_type = 'Facility Type' and vr.facility_type = any(f.type))
          )
      )
    );
$$;

create or replace function public.can_view_donation(p_donation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1 from public.donations d
      where d.id = p_donation_id and public.is_facility_restricted(d.facility_id)
    )
    and (
      exists (
        select 1 from public.donations d
        where d.id = p_donation_id and d.visibility_scope = 'All'
      )
      or exists (
        select 1
        from public.donation_visibility_rules vr
        join public.facility_memberships fm on fm.user_id = auth.uid()
        join public.facilities f on f.id = fm.facility_id
        where vr.donation_id = p_donation_id
          and (
            (vr.rule_type = 'Specific Facility' and vr.facility_id = f.id)
            or (vr.rule_type = 'Region' and vr.region = f.region)
            or (vr.rule_type = 'Facility Type' and vr.facility_type = any(f.type))
          )
      )
    );
$$;

create or replace function public.can_view_mediscope(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    not exists (
      select 1 from public.mediscope_requests r
      where r.id = p_request_id and public.is_facility_restricted(r.facility_id)
    )
    and (
      exists (
        select 1 from public.mediscope_requests r
        where r.id = p_request_id and r.visibility_scope = 'All'
      )
      or exists (
        select 1
        from public.mediscope_visibility_rules vr
        join public.facility_memberships fm on fm.user_id = auth.uid()
        join public.facilities f on f.id = fm.facility_id
        where vr.request_id = p_request_id
          and (
            (vr.rule_type = 'Specific Facility' and vr.facility_id = f.id)
            or (vr.rule_type = 'Region' and vr.region = f.region)
            or (vr.rule_type = 'Facility Type' and vr.facility_type = any(f.type))
          )
      )
    );
$$;

drop policy if exists "open jobs public, others visible to poster or admin" on public.jobs;
create policy "open jobs public, others visible to poster or admin"
  on public.jobs for select
  to authenticated
  using (
    (deleted_at is null or public.is_admin())
    and (
      (status = 'open'
        and not public.is_facility_restricted(facility_id)
        and not public.is_organization_restricted(organization_id))
      or posted_by = auth.uid()
      or public.is_admin()
    )
  );
