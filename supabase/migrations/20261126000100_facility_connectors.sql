-- ============================================================================
-- Facility connectors (ERPNext connector, step 2)
-- ============================================================================
-- A connector is a non-person account that a facility's ERP system signs
-- in as. It is an ordinary *Member* of exactly one facility: every policy
-- the connector needs (RFQs, responses, donations, price templates) checks
-- is_facility_member(), so it gets no extra rights. It never goes through
-- KYC or the join-request flow; a platform admin links it directly.
--
-- The auth user itself is created the normal way (Supabase dashboard
-- "Add user", or sign-up) so the app never needs the service-role key.
-- link_facility_connector() then turns that account into the facility's
-- connector.
--
-- Connectors are hidden from people: chat search, member lists (app side)
-- and the facility group chat (below).

alter table public.profiles add column is_connector boolean not null default false;

-- Only a platform admin may set or clear is_connector (RLS can't protect
-- one column; same approach as protect_kyc_decision_columns).
create or replace function public.protect_connector_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_connector is distinct from old.is_connector
     and not (public.is_admin() or public.is_superadmin()) then
    raise exception 'Only an admin can change whether an account is a connector.';
  end if;
  return new;
end;
$$;

create trigger protect_profiles_connector_column
  before update on public.profiles
  for each row execute function public.protect_connector_column();

create or replace function public.is_connector(check_user_id uuid default auth.uid())
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select is_connector from public.profiles where id = check_user_id), false);
$$;

-- ----------------------------------------------------------------------------
-- Link / unlink (platform admin only)
-- ----------------------------------------------------------------------------
create or replace function public.link_facility_connector(p_email text, p_facility_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_facility_name text;
begin
  if not (public.is_admin() or public.is_superadmin()) then
    raise exception 'Only a platform admin can link a connector.';
  end if;

  select name into v_facility_name from public.facilities where id = p_facility_id and deleted_at is null;
  if v_facility_name is null then
    raise exception 'Facility not found.';
  end if;

  select id into v_user_id from public.profiles where lower(email) = lower(trim(p_email));
  if v_user_id is null then
    raise exception 'No account with the email %. Create it first (Supabase dashboard > Authentication > Add user).', p_email;
  end if;

  -- A connector serves one facility, and a person's account can't become one.
  if exists (select 1 from public.facility_memberships where user_id = v_user_id and facility_id <> p_facility_id) then
    raise exception 'That account already belongs to another facility. Use a new, dedicated account.';
  end if;
  if exists (select 1 from public.facility_memberships
             where facility_id = p_facility_id and user_id <> v_user_id
               and user_id in (select id from public.profiles where is_connector)) then
    raise exception 'This facility already has a connector. Unlink it first.';
  end if;

  update public.profiles
     set is_connector = true,
         full_name = 'ERP connector - ' || v_facility_name,
         public_show_email = false,
         public_show_phone = false
   where id = v_user_id;

  insert into public.facility_memberships (facility_id, user_id, role)
  values (p_facility_id, v_user_id, 'Member')
  on conflict (facility_id, user_id) do update set role = 'Member';

  return v_user_id;
end;
$$;

create or replace function public.unlink_facility_connector(p_facility_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_superadmin()) then
    raise exception 'Only a platform admin can unlink a connector.';
  end if;
  -- The account stays a connector (so it can't quietly become a person);
  -- it just loses access to the facility.
  delete from public.facility_memberships fm
   using public.profiles p
   where fm.user_id = p.id and p.is_connector and fm.facility_id = p_facility_id;
end;
$$;

revoke all on function public.link_facility_connector(text, uuid) from public, anon;
revoke all on function public.unlink_facility_connector(uuid) from public, anon;
grant execute on function public.link_facility_connector(text, uuid) to authenticated;
grant execute on function public.unlink_facility_connector(uuid) to authenticated;

-- Admin overview: each facility with its connector, if any.
create or replace function public.facility_connectors()
returns table (facility_id uuid, facility_name text, connector_id uuid, connector_email text, linked_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select f.id, f.name, p.id, p.email, fm.joined_at
    from public.facilities f
    left join public.facility_memberships fm on fm.facility_id = f.id
      and fm.user_id in (select id from public.profiles where is_connector)
    left join public.profiles p on p.id = fm.user_id
   where f.deleted_at is null
     and (public.is_admin() or public.is_superadmin())
   order by f.name;
$$;

revoke all on function public.facility_connectors() from public, anon;
grant execute on function public.facility_connectors() to authenticated;

-- ----------------------------------------------------------------------------
-- Keep connectors out of facility and organization group chats
-- ----------------------------------------------------------------------------
-- Same as 20260953000000 (facility + organization branches), plus: a
-- connector never gets group-chat access through membership.
create or replace function public.can_access_conversation(target_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  conv_facility_id uuid;
  conv_organization_id uuid;
begin
  if public.is_conversation_participant(target_conversation_id) then
    return true;
  end if;

  if public.is_connector() then
    return false;
  end if;

  select facility_id, organization_id into conv_facility_id, conv_organization_id
    from public.conversations where id = target_conversation_id;

  if conv_facility_id is not null and public.is_facility_member(conv_facility_id) then
    return true;
  end if;

  if conv_organization_id is not null and public.is_organization_member(conv_organization_id) then
    return true;
  end if;

  return false;
end;
$$;
