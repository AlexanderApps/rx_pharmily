-- ============================================================================
-- An admin's decision is saved as a whole, or not at all
-- ============================================================================
-- Until now the app wrote a decision in steps: create the facility, add its
-- owner, then mark the request. When the connection dropped in between, a
-- facility was left without an owner, or a request stayed open and could be
-- approved twice. Two admins could also decide the same one.
--
-- These functions do each decision in one go, check that it still waits, and
-- tell the person. Joining already works like this (decide_join_request).
--
-- This changes nothing for the current app, which keeps its own steps.

-- For the functions below only. As everywhere, someone who decides about their
-- own request isn't told.
create or replace function public.tell_person(
  p_user_id uuid,
  p_category public.notification_category,
  p_title text,
  p_body text,
  p_pathname text,
  p_params jsonb default null
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifications (user_id, category, title, body, link_pathname, link_params)
  select p.id, p_category, p_title, p_body, p_pathname, p_params
  from public.profiles p
  where p.id = p_user_id and p.id is distinct from auth.uid();
$$;

revoke all on function public.tell_person(uuid, public.notification_category, text, text, text, jsonb)
  from public, anon, authenticated;

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() or public.is_account_restricted() then
    raise exception 'Only an admin can decide this.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.require_admin() from public, anon, authenticated;

-- What a checked profession brings. The app did this itself, in two steps.
create or replace function public.roles_with_profession(p_roles text[], p_profession text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case
    when extra is null or extra = any (roles) then roles
    else roles || extra
  end
  from (
    select coalesce(p_roles, array['public']) as roles,
           case p_profession
             when 'Pharmacist' then 'pharmacist'
             when 'Technician' then 'pss'
             when 'MCA' then 'pss'
           end as extra
  ) known;
$$;

revoke all on function public.roles_with_profession(text[], text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Verification of a person, facility or organization
-- ----------------------------------------------------------------------------
create or replace function public.decide_verification(
  p_type text,
  p_id uuid,
  p_is_approved boolean,
  p_reason text default null,
  p_profession text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  answer public.kyc_status := case when p_is_approved then 'verified' else 'rejected' end;
  why text := nullif(btrim(p_reason), '');
  stands public.kyc_status;
  owner_id uuid;
  place_name text;
begin
  perform public.require_admin();
  if not p_is_approved and why is null then
    raise exception 'Say why it isn''t accepted.' using errcode = 'P0001';
  end if;

  if p_type = 'user' then
    select kyc_status into stands from public.profiles where id = p_id for update;
  elsif p_type = 'facility' then
    select kyc_status, admin_user_id, name into stands, owner_id, place_name
      from public.facilities where id = p_id and deleted_at is null for update;
  elsif p_type = 'organization' then
    select kyc_status, admin_user_id, name into stands, owner_id, place_name
      from public.organizations where id = p_id and deleted_at is null for update;
  else
    raise exception 'Unknown kind: %', p_type;
  end if;

  if stands is null then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if stands <> 'pending' then
    raise exception 'This was decided already.' using errcode = 'P0001';
  end if;

  if p_type = 'user' then
    if p_is_approved and nullif(p_profession, '') is null then
      raise exception 'Choose what this person is.' using errcode = 'P0001';
    end if;
    -- notify-dispatch tells the person.
    update public.profiles
    set kyc_status = answer,
        kyc_reviewed_at = now(),
        kyc_reviewed_by = auth.uid(),
        kyc_rejection_reason = case when p_is_approved then null else why end,
        profession = case when p_is_approved then p_profession::public.user_profession else profession end,
        roles = case when p_is_approved then public.roles_with_profession(roles, p_profession) else roles end
    where id = p_id;
    return;
  end if;

  if p_type = 'facility' then
    update public.facilities
    set kyc_status = answer, kyc_reviewed_at = now(), kyc_reviewed_by = auth.uid(),
        kyc_rejection_reason = case when p_is_approved then null else why end
    where id = p_id;
  else
    update public.organizations
    set kyc_status = answer, kyc_reviewed_at = now(), kyc_reviewed_by = auth.uid(),
        kyc_rejection_reason = case when p_is_approved then null else why end
    where id = p_id;
  end if;

  perform public.tell_person(
    owner_id,
    'kyc_decision',
    case when p_is_approved then place_name || ' is verified' else 'Verification needs attention' end,
    case when p_is_approved then 'An admin checked its documents.'
         else place_name || ' was not verified: ' || why end,
    case p_type when 'facility' then '/profile/facility-profile' else '/profile/organization-profile' end,
    jsonb_build_object('id', p_id)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- A new facility or organization
-- ----------------------------------------------------------------------------
create or replace function public.decide_new_place(
  p_kind text,
  p_request_id uuid,
  p_is_approved boolean,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  answer public.request_status := case when p_is_approved then 'approved' else 'rejected' end;
  why text := nullif(btrim(p_reason), '');
  new_facility public.facility_creation_requests;
  new_organization public.organization_creation_requests;
  made uuid;
begin
  perform public.require_admin();
  if not p_is_approved and why is null then
    raise exception 'Say why it isn''t accepted.' using errcode = 'P0001';
  end if;

  if p_kind = 'facility' then
    select * into new_facility from public.facility_creation_requests where id = p_request_id for update;
    if not found then
      raise exception 'This is not here any more.' using errcode = 'P0001';
    end if;
    if new_facility.status <> 'pending' then
      raise exception 'This was decided already.' using errcode = 'P0001';
    end if;
    if p_is_approved then
      insert into public.facilities
        (name, type, location, region, address, phone, email, registration_number, admin_user_id, latitude, longitude)
      values
        (new_facility.name, new_facility.type, new_facility.location, new_facility.region, new_facility.address,
         new_facility.phone, new_facility.email, new_facility.registration_number, new_facility.requested_by,
         new_facility.latitude, new_facility.longitude)
      returning id into made;
      insert into public.facility_memberships (facility_id, user_id, role)
      values (made, new_facility.requested_by, 'Owner')
      on conflict (facility_id, user_id) do update set role = 'Owner';
    end if;
    update public.facility_creation_requests
    set status = answer, review_comment = why, reviewed_by = auth.uid(), reviewed_at = now(), resulting_facility_id = made
    where id = p_request_id;

  elsif p_kind = 'organization' then
    select * into new_organization from public.organization_creation_requests where id = p_request_id for update;
    if not found then
      raise exception 'This is not here any more.' using errcode = 'P0001';
    end if;
    if new_organization.status <> 'pending' then
      raise exception 'This was decided already.' using errcode = 'P0001';
    end if;
    if p_is_approved then
      -- Whoever asked becomes its admin member by a trigger.
      insert into public.organizations
        (name, type, registration_number, headquarters_location, region, email, phone, admin_user_id, latitude, longitude)
      values
        (new_organization.name, new_organization.type, new_organization.registration_number,
         new_organization.headquarters_location, new_organization.region, new_organization.email, new_organization.phone,
         new_organization.requested_by, new_organization.latitude, new_organization.longitude)
      returning id into made;
    end if;
    update public.organization_creation_requests
    set status = answer, review_comment = why, reviewed_by = auth.uid(), reviewed_at = now(), resulting_organization_id = made
    where id = p_request_id;

  else
    raise exception 'Unknown kind: %', p_kind;
  end if;

  -- notify-dispatch tells the person who asked.
  return made;
end;
$$;

-- ----------------------------------------------------------------------------
-- A change to details that an admin checked before
-- ----------------------------------------------------------------------------
-- One that was approved in the current app and not merged there still waits, so
-- it can be decided here too.
create or replace function public.decide_profile_update(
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
  why text := nullif(btrim(p_reason), '');
  asked public.profile_update_requests;
  c jsonb;
  place_name text;
  types text[];
begin
  perform public.require_admin();
  select * into asked from public.profile_update_requests where id = p_request_id for update;
  if not found then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if asked.status not in ('pending', 'approved') then
    raise exception 'This was decided already.' using errcode = 'P0001';
  end if;

  if not p_is_approved then
    if why is null then
      raise exception 'Say why it isn''t accepted.' using errcode = 'P0001';
    end if;
    update public.profile_update_requests
    set status = 'rejected', review_comment = why, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
    insert into public.profile_update_request_events (request_id, event_type, actor_id, comment)
    values (p_request_id, 'rejected', auth.uid(), why);
  else
    -- An emptied field arrives as "" or null, and both mean nothing.
    select coalesce(jsonb_object_agg(key, nullif(btrim(value), '')), '{}'::jsonb) into c
    from jsonb_each_text(asked.changes);

    if asked.entity_type = 'user' then
      update public.profiles set
        full_name = case when c ? 'fullName' then coalesce(c ->> 'fullName', full_name) else full_name end,
        phone = case when c ? 'phone' then c ->> 'phone' else phone end,
        title = case when c ? 'title' then (c ->> 'title')::public.user_title else title end,
        license_number = case when c ? 'licenseNumber' then c ->> 'licenseNumber' else license_number end,
        role = case when c ? 'role' then coalesce((c ->> 'role')::public.user_role, role) else role end,
        profession = case when c ? 'profession' then (c ->> 'profession')::public.user_profession else profession end,
        roles = case when c ? 'profession' then public.roles_with_profession(roles, c ->> 'profession') else roles end
      where id = asked.entity_id;
    elsif asked.entity_type = 'facility' then
      select array_agg(btrim(one)) into types
      from unnest(string_to_array(c ->> 'type', ',')) one where btrim(one) <> '';
      update public.facilities set
        name = case when c ? 'name' then coalesce(c ->> 'name', name) else name end,
        type = case when types is not null then types else type end,
        registration_number = case when c ? 'registrationNumber' then c ->> 'registrationNumber' else registration_number end,
        region = case when c ? 'region' then coalesce(c ->> 'region', region) else region end,
        location = case when c ? 'location' then coalesce(c ->> 'location', location) else location end,
        address = case when c ? 'address' then c ->> 'address' else address end,
        phone = case when c ? 'phone' then c ->> 'phone' else phone end,
        email = case when c ? 'email' then c ->> 'email' else email end
      where id = asked.entity_id and deleted_at is null;
    else
      update public.organizations set
        name = case when c ? 'name' then coalesce(c ->> 'name', name) else name end,
        type = case when c ? 'type' then coalesce((c ->> 'type')::public.organization_type, type) else type end,
        region = case when c ? 'region' then c ->> 'region' else region end,
        headquarters_location = case when c ? 'location' then c ->> 'location' else headquarters_location end,
        address = case when c ? 'address' then c ->> 'address' else address end,
        phone = case when c ? 'phone' then c ->> 'phone' else phone end,
        email = case when c ? 'email' then c ->> 'email' else email end
      where id = asked.entity_id and deleted_at is null;
    end if;
    if not found then
      raise exception 'This is not here any more.' using errcode = 'P0001';
    end if;

    -- A new number loses the admin's approval by a trigger, so it comes back in a step of its own.
    if c ->> 'phone' is not null then
      if asked.entity_type = 'user' then
        update public.profiles set phone_admin_approved = true where id = asked.entity_id;
      elsif asked.entity_type = 'facility' then
        update public.facilities set phone_admin_approved = true where id = asked.entity_id;
      else
        update public.organizations set phone_admin_approved = true where id = asked.entity_id;
      end if;
    end if;

    update public.profile_update_requests
    set status = 'merged', review_comment = why, reviewed_by = auth.uid(), reviewed_at = now(), merged_at = now()
    where id = p_request_id;
    insert into public.profile_update_request_events (request_id, event_type, actor_id, comment)
    values (p_request_id, 'merged', auth.uid(), why);
  end if;

  if asked.entity_type = 'facility' then
    select name into place_name from public.facilities where id = asked.entity_id;
  elsif asked.entity_type = 'organization' then
    select name into place_name from public.organizations where id = asked.entity_id;
  end if;
  perform public.tell_person(
    asked.requested_by,
    'kyc_decision',
    case when p_is_approved then 'Your change is made' else 'Your change was not accepted' end,
    coalesce(place_name, 'Your profile')
      || case when p_is_approved then ' shows the new details.' || coalesce(' ' || why, '') else ': ' || why end,
    case asked.entity_type
      when 'user' then '/profile/user-profile'
      when 'facility' then '/profile/facility-profile'
      else '/profile/organization-profile'
    end,
    case when asked.entity_type = 'user' then null else jsonb_build_object('id', asked.entity_id) end
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Another owner for a facility or organization
-- ----------------------------------------------------------------------------
create or replace function public.decide_ownership(
  p_request_id uuid,
  p_is_approved boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  why text := nullif(btrim(p_reason), '');
  asked public.ownership_transfer_requests;
  place_name text;
  path text;
  former uuid[];
  one uuid;
begin
  perform public.require_admin();
  -- Both read it, so it is needed either way.
  if why is null then
    raise exception 'Say why you decide this.' using errcode = 'P0001';
  end if;
  select * into asked from public.ownership_transfer_requests where id = p_request_id for update;
  if not found then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if asked.status <> 'pending' then
    raise exception 'This was decided already.' using errcode = 'P0001';
  end if;

  if asked.entity_type = 'facility' then
    path := '/profile/facility-profile';
    select name into place_name from public.facilities where id = asked.entity_id and deleted_at is null for update;
  else
    path := '/profile/organization-profile';
    select name into place_name from public.organizations where id = asked.entity_id and deleted_at is null for update;
  end if;

  if p_is_approved then
    if place_name is null then
      raise exception 'This is not here any more.' using errcode = 'P0001';
    end if;
    if not exists (
      select 1 from public.profiles where id = asked.requested_by and kyc_status = 'verified' and deleted_at is null
    ) then
      raise exception 'Whoever asked isn''t verified any more.' using errcode = 'P0001';
    end if;

    if asked.entity_type = 'facility' then
      select array_agg(user_id) into former from public.facility_memberships
      where facility_id = asked.entity_id and role = 'Owner' and user_id <> asked.requested_by;
      update public.facilities set admin_user_id = asked.requested_by where id = asked.entity_id;
      update public.facility_memberships set role = 'Member'
      where facility_id = asked.entity_id and role = 'Owner' and user_id <> asked.requested_by;
      insert into public.facility_memberships (facility_id, user_id, role)
      values (asked.entity_id, asked.requested_by, 'Owner')
      on conflict (facility_id, user_id) do update set role = 'Owner';
    else
      select array_agg(admin_user_id) into former from public.organizations
      where id = asked.entity_id and admin_user_id <> asked.requested_by;
      -- The memberships follow by a trigger.
      update public.organizations set admin_user_id = asked.requested_by where id = asked.entity_id;
    end if;
  end if;

  update public.ownership_transfer_requests
  set status = case when p_is_approved then 'approved'::public.ownership_transfer_status else 'rejected' end,
      admin_comment = why, reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_request_id;
  insert into public.ownership_transfer_events (request_id, event_type, actor_id, comment)
  values (p_request_id, case when p_is_approved then 'approved' else 'rejected' end, auth.uid(), why);

  perform public.tell_person(
    asked.requested_by,
    'ownership_transfer_decision',
    case when p_is_approved then 'You now run ' || place_name else 'Ownership request declined' end,
    why, path, jsonb_build_object('id', asked.entity_id)
  );
  foreach one in array coalesce(former, '{}'::uuid[]) loop
    perform public.tell_person(
      one, 'ownership_transferred', 'Ownership has changed',
      'You no longer run ' || place_name || ', and are a member now. ' || why,
      path, jsonb_build_object('id', asked.entity_id)
    );
  end loop;
end;
$$;

do $$
declare
  one text;
begin
  foreach one in array array[
    'decide_verification(text, uuid, boolean, text, text)',
    'decide_new_place(text, uuid, boolean, text)',
    'decide_profile_update(uuid, boolean, text)',
    'decide_ownership(uuid, boolean, text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', one);
    execute format('grant execute on function public.%s to authenticated', one);
  end loop;
end $$;
