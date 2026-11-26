-- ============================================================================
-- ERP connection requests (ERPNext connector, revised flow)
-- ============================================================================
-- A facility's ERP signs in with a Supabase email code (proves the address;
-- creates the account with the terms flag the sign-up trigger requires; no
-- password ever exists), then calls request_erp_connection(). An admin
-- approves it against a facility, which links the account as that
-- facility's connector (link_facility_connector, 20261126000100). The ERP
-- polls erp_connection_status() until it's linked.
--
-- Guard: the account must be a fresh one made for this, not a person's.
-- The facility email is often the Owner's own sign-in; a code to it would
-- sign the ERP in as that person.

create table public.erp_connection_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  erp_site text,
  suggested_facility_id uuid references public.facilities(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  terms_version text,
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_reason text
);

create unique index erp_connection_requests_one_pending
  on public.erp_connection_requests (user_id) where status = 'pending';

alter table public.erp_connection_requests enable row level security;

-- Read only through RLS; every write goes through the functions below.
create policy "requester sees own erp connection requests, admins see all"
  on public.erp_connection_requests for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- The connector flag may also be set by these functions (security definer),
-- which run as the requesting account, not an admin.
-- ----------------------------------------------------------------------------
create or replace function public.protect_connector_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_connector is distinct from old.is_connector
     and not (public.is_admin() or public.is_superadmin()
              or current_setting('rx.erp_connection', true) = 'on') then
    raise exception 'Only an admin can change whether an account is a connector.';
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- request_erp_connection: called by the ERP right after the email code
-- ----------------------------------------------------------------------------
create or replace function public.request_erp_connection(p_erp_site text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_request public.erp_connection_requests%rowtype;
  v_suggested uuid;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null then
    raise exception 'Sign in first.';
  end if;

  select * into v_request from public.erp_connection_requests
   where user_id = v_profile.id and status = 'pending';
  if v_request.id is not null then
    return jsonb_build_object('request_id', v_request.id, 'status', v_request.status);
  end if;

  -- A person's account can't become a connector: it must be new (made by
  -- this email-code sign-in) or already a connector (re-connecting after an
  -- unlink), and belong to no facility and no review process.
  if not v_profile.is_connector and (
       v_profile.created_at < now() - interval '1 day'
       or v_profile.kyc_status <> 'unverified'
       or exists (select 1 from public.facility_memberships where user_id = v_profile.id)) then
    raise exception 'This email already has a RxPharmily account. Use a different address for the ERP connection.';
  end if;
  if exists (select 1 from public.facility_memberships where user_id = v_profile.id) then
    raise exception 'This ERP connection is already linked to a facility.';
  end if;
  if v_profile.terms_accepted_at is null then
    raise exception 'Accept the Terms of Service first.';
  end if;

  select id into v_suggested from public.facilities
   where lower(email) = lower(v_profile.email) and deleted_at is null
   order by created_at limit 1;

  perform set_config('rx.erp_connection', 'on', true);
  update public.profiles
     set is_connector = true,
         full_name = 'ERP connector (pending)',
         public_show_email = false,
         public_show_phone = false
   where id = v_profile.id;
  perform set_config('rx.erp_connection', 'off', true);

  insert into public.erp_connection_requests (user_id, email, erp_site, suggested_facility_id, terms_version)
  values (v_profile.id, v_profile.email, left(nullif(trim(p_erp_site), ''), 300), v_suggested, v_profile.terms_version)
  returning * into v_request;

  return jsonb_build_object('request_id', v_request.id, 'status', v_request.status);
end;
$$;

-- ----------------------------------------------------------------------------
-- erp_connection_status: what the ERP polls
-- ----------------------------------------------------------------------------
create or replace function public.erp_connection_status()
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select jsonb_build_object(
        'status', case when f.id is not null then 'linked' else r.status end,
        'facility_id', f.id,
        'facility_name', f.name,
        'reason', r.review_reason,
        'requested_at', r.created_at)
       from public.erp_connection_requests r
       left join public.facility_memberships fm on fm.user_id = r.user_id
       left join public.facilities f on f.id = fm.facility_id
      where r.user_id = auth.uid()
      order by r.created_at desc
      limit 1),
    jsonb_build_object('status', 'none'));
$$;

-- ----------------------------------------------------------------------------
-- Admin review
-- ----------------------------------------------------------------------------
create or replace function public.approve_erp_connection(p_request_id uuid, p_facility_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.erp_connection_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only a platform admin can approve an ERP connection.';
  end if;
  select * into v_request from public.erp_connection_requests where id = p_request_id for update;
  if v_request.id is null or v_request.status <> 'pending' then
    raise exception 'This request is no longer pending.';
  end if;

  perform public.link_facility_connector(v_request.email, p_facility_id);

  update public.erp_connection_requests
     set status = 'approved', facility_id = p_facility_id,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request_id;
end;
$$;

create or replace function public.reject_erp_connection(p_request_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only a platform admin can reject an ERP connection.';
  end if;
  if nullif(trim(p_reason), '') is null then
    raise exception 'Give a reason: the facility sees it in its ERP.';
  end if;
  update public.erp_connection_requests
     set status = 'rejected', review_reason = trim(p_reason),
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request_id and status = 'pending';
  if not found then
    raise exception 'This request is no longer pending.';
  end if;
end;
$$;

-- The ERP can withdraw its own pending request (e.g. typed the wrong email).
create or replace function public.cancel_erp_connection()
returns void
language sql
security definer
set search_path = public
as $$
  update public.erp_connection_requests
     set status = 'cancelled', reviewed_at = now()
   where user_id = auth.uid() and status = 'pending';
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'request_erp_connection(text)', 'erp_connection_status()', 'approve_erp_connection(uuid, uuid)',
    'reject_erp_connection(uuid, text)', 'cancel_erp_connection()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
