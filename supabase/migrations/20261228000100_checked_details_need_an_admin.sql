-- ============================================================================
-- What an admin checked stays as it was checked
-- ============================================================================
-- Once someone is verified, the app locks their name, licence number and the
-- like, and a change goes past an admin. Only the app did that: the database
-- still let a verified person, facility or organization change them directly,
-- or swap the documents an admin had looked at.
--
-- This changes nothing for the current app, which already sends these fields
-- unchanged after verification.

create or replace function public.protect_checked_details()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  field text;
  was jsonb := to_jsonb(old);
  becomes jsonb := to_jsonb(new);
begin
  -- Server functions run as their owner, and may.
  if current_user not in ('authenticated', 'anon') or old.kyc_status <> 'verified' or public.is_admin() then
    return new;
  end if;

  foreach field in array tg_argv loop
    if coalesce(btrim(was ->> field), '') <> coalesce(btrim(becomes ->> field), '') then
      raise exception 'An admin checked this. Ask for a change instead.' using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists protect_profiles_checked_details on public.profiles;
create trigger protect_profiles_checked_details
  before update on public.profiles
  for each row execute function public.protect_checked_details(
    'full_name', 'title', 'license_number', 'role', 'phone'
  );

drop trigger if exists protect_facilities_checked_details on public.facilities;
create trigger protect_facilities_checked_details
  before update on public.facilities
  for each row execute function public.protect_checked_details(
    'name', 'type', 'location', 'region', 'address', 'phone', 'email', 'registration_number'
  );

drop trigger if exists protect_organizations_checked_details on public.organizations;
create trigger protect_organizations_checked_details
  before update on public.organizations
  for each row execute function public.protect_checked_details(
    'name', 'type', 'headquarters_location', 'region', 'address', 'phone', 'email'
  );

-- Documents can be added and removed until they are sent, and again after they
-- were not accepted.
create or replace function public.can_change_kyc_documents(p_entity_type text, p_entity_id text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  entity uuid;
  status public.kyc_status;
begin
  if public.is_admin() then
    return true;
  end if;
  -- It comes from the name of a file, which can be anything.
  if p_entity_id is null or p_entity_id !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;
  entity := p_entity_id::uuid;
  if p_entity_type = 'user' then
    select kyc_status into status from public.profiles where id = entity;
  elsif p_entity_type = 'facility' then
    select kyc_status into status from public.facilities where id = entity;
  elsif p_entity_type = 'organization' then
    select kyc_status into status from public.organizations where id = entity;
  end if;
  return coalesce(status in ('unverified', 'rejected'), false);
end;
$$;

revoke execute on function public.can_change_kyc_documents(text, text) from public, anon;
grant execute on function public.can_change_kyc_documents(text, text) to authenticated;

drop policy if exists "no adding documents while they are checked" on public.kyc_documents;
create policy "no adding documents while they are checked"
  on public.kyc_documents as restrictive for insert
  to authenticated
  with check (public.can_change_kyc_documents(entity_type::text, entity_id::text));

drop policy if exists "no removing documents while they are checked" on public.kyc_documents;
create policy "no removing documents while they are checked"
  on public.kyc_documents as restrictive for delete
  to authenticated
  using (public.can_change_kyc_documents(entity_type::text, entity_id::text));

-- The photos themselves are stored as entity_type/entity_id/file name.
drop policy if exists "no removing document photos while they are checked" on storage.objects;
create policy "no removing document photos while they are checked"
  on storage.objects as restrictive for delete
  to authenticated
  using (
    bucket_id <> 'kyc-documents'
    or public.can_change_kyc_documents(split_part(name, '/', 1), split_part(name, '/', 2))
  );

-- An admin who verifies someone has seen the phone number too, so it can be
-- confirmed with a code from then on. Until now that needed a request to change
-- the number first.
create or replace function public.approve_phone_when_verified()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.phone is not null and new.phone is not distinct from old.phone then
    new.phone_admin_approved := true;
  end if;
  return new;
end;
$$;

do $$
declare
  entity text;
begin
  foreach entity in array array['profiles', 'facilities', 'organizations'] loop
    execute format('drop trigger if exists approve_phone_when_verified on public.%I', entity);
    execute format(
      'create trigger approve_phone_when_verified before update on public.%I
         for each row when (new.kyc_status = ''verified'' and old.kyc_status <> ''verified'')
         execute function public.approve_phone_when_verified()',
      entity
    );
    execute format(
      'update public.%I set phone_admin_approved = true
         where kyc_status = ''verified'' and phone is not null and not phone_admin_approved',
      entity
    );
  end loop;
end $$;
