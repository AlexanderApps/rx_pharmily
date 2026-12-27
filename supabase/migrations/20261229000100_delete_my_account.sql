-- ============================================================================
-- Deleting your own account
-- ============================================================================
-- Google Play asks for this in every app where people can make an account.
--
-- What someone wrote for a facility has to stay: quotes, awards, claims, payments. Those rows
-- point at the person, so the profile stays too, but empty: "Deleted account", with no name,
-- phone, email, licence or photo. Everything that was only theirs is removed.
--
-- The app calls the function supabase/functions/delete-account, which checks the password, calls
-- delete_account() below, ends the sign-in and removes the files. Deploy it as well:
--   npx supabase functions deploy delete-account
--
-- Adds only; the current app keeps working as it does.

alter table public.profiles add column if not exists deleted_at timestamptz;

-- ----------------------------------------------------------------------
-- 1. A deleted account can't change anything any more, also not from a device
-- that was still signed in. Same as in 20261225000400, with the last line new.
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
      and (is_banned or (is_suspended and suspended_until > now()) or deleted_at is not null)
  );
$$;

-- ----------------------------------------------------------------------
-- 2. Two columns only an admin may change, and that have to be emptied here. The setting
-- below lasts until the end of delete_account(), and can't be set through the API.
-- ----------------------------------------------------------------------
create or replace function public.protect_kyc_decision_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() or current_setting('rx.deleting_account', true) = 'on' then
    return new;
  end if;
  if new.kyc_status is distinct from old.kyc_status and new.kyc_status <> 'pending' then
    raise exception 'Only an admin can change verification status.';
  end if;

  if new.kyc_reviewed_at is distinct from old.kyc_reviewed_at
    or new.kyc_reviewed_by is distinct from old.kyc_reviewed_by then
    raise exception 'Only an admin can record a verification decision.';
  end if;

  if new.kyc_rejection_reason is distinct from old.kyc_rejection_reason
    and new.kyc_rejection_reason is not null then
    raise exception 'Only an admin can set a rejection reason.';
  end if;

  return new;
end;
$$;

create or replace function public.enforce_profession_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.profession is distinct from old.profession
     and not public.is_admin()
     and current_setting('rx.deleting_account', true) is distinct from 'on' then
    raise exception 'profession can only be set by an admin during KYC review';
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------
-- 3. What stands in the way, and what goes along with it.
--   isStaff   an admin: another admin takes that role away first
--   handOver  facilities and organizations they run where others still are
--   closes    the ones where nobody else is
--   ads       ads that are running or waiting, which stop
-- ----------------------------------------------------------------------
create or replace function public.account_closing(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with run as (
    select 'facility' as kind, f.id, f.name,
           exists (
             select 1 from public.facility_memberships m
             join public.profiles p on p.id = m.user_id
             where m.facility_id = f.id and m.user_id <> p_user_id and not p.is_connector
           ) as has_others
    from public.facilities f
    where f.admin_user_id = p_user_id and f.deleted_at is null
    union all
    select 'organization', o.id, o.name,
           exists (
             select 1 from public.organization_memberships m
             where m.organization_id = o.id and m.user_id <> p_user_id
           ) or exists (
             select 1 from public.facilities f
             where f.organization_id = o.id and f.deleted_at is null and f.admin_user_id <> p_user_id
           )
    from public.organizations o
    where o.admin_user_id = p_user_id and o.deleted_at is null
  )
  select jsonb_build_object(
    'isStaff', coalesce((select account_role <> 'user' or is_connector from public.profiles where id = p_user_id), false),
    'handOver', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'name', name) order by name) from run where has_others), '[]'),
    'closes', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'name', name) order by name) from run where not has_others), '[]'),
    'ads', (
      select count(*) from public.ads
      where advertiser_id = p_user_id and deleted_at is null and status in ('pending', 'approved')
        and (expires_at is null or expires_at > now())
    )
  );
$$;

/* For the page itself, about whoever asks. */
create or replace function public.my_account_closing()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.account_closing(auth.uid()) where auth.uid() is not null;
$$;

-- ----------------------------------------------------------------------
-- 4. The deletion itself, all of it or nothing. Only the server function can call it.
-- Returns the files that have to go, because those can't be removed from here. Calling it
-- again for an account that is gone changes nothing and returns them again.
-- ----------------------------------------------------------------------
create or replace function public.delete_account(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me public.profiles;
  closing jsonb;
  shut_facilities uuid[];
  shut_organizations uuid[];
begin
  select * into me from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'No such account.' using errcode = 'P0002';
  end if;

  if me.deleted_at is null then
    closing := public.account_closing(p_user_id);
    if (closing ->> 'isStaff')::boolean then
      raise exception 'is_staff' using errcode = 'P0001';
    end if;
    if jsonb_array_length(closing -> 'handOver') > 0 then
      raise exception 'hand_over_first' using errcode = 'P0001';
    end if;
    perform set_config('rx.deleting_account', 'on', true);

    select coalesce(array_agg((one ->> 'id')::uuid) filter (where one ->> 'kind' = 'facility'), '{}'),
           coalesce(array_agg((one ->> 'id')::uuid) filter (where one ->> 'kind' = 'organization'), '{}')
      into shut_facilities, shut_organizations
      from jsonb_array_elements(closing -> 'closes') as one;

    -- A facility nobody is left in. What others have on file about it stays readable.
    update public.rxrfqs set status = 'cancelled', is_active = false
      where facility_id = any (shut_facilities) and status in ('draft', 'published');
    update public.mediscope_requests set status = 'cancelled', is_active = false
      where facility_id = any (shut_facilities) and status in ('draft', 'published');
    update public.donations set status = 'closed', is_active = false
      where facility_id = any (shut_facilities) and status <> 'closed';
    update public.jobs set status = 'closed'
      where (facility_id = any (shut_facilities) or organization_id = any (shut_organizations)) and status = 'open';
    delete from public.price_templates where facility_id = any (shut_facilities) and source = 'upload';
    delete from public.kyc_documents
      where (entity_type = 'facility' and entity_id = any (shut_facilities))
         or (entity_type = 'organization' and entity_id = any (shut_organizations));
    delete from public.facility_memberships where facility_id = any (shut_facilities);
    update public.facilities
      set deleted_at = now(), deleted_by = p_user_id, organization_id = null, phone = null, email = null,
          public_show_phone = false, public_show_email = false
      where id = any (shut_facilities);
    update public.organizations
      set deleted_at = now(), deleted_by = p_user_id, phone = null, email = null,
          public_show_phone = false, public_show_email = false
      where id = any (shut_organizations);
    update public.facilities set organization_id = null where organization_id = any (shut_organizations);

    -- What they posted as themselves is taken down.
    update public.posts set deleted_at = now(), deleted_by = p_user_id where author_id = p_user_id and deleted_at is null;
    update public.comments set deleted_at = now(), deleted_by = p_user_id where author_id = p_user_id and deleted_at is null;
    delete from public.ad_comments where author_id = p_user_id;
    update public.jobs set status = 'closed', deleted_at = now(), deleted_by = p_user_id
      where posted_by = p_user_id and facility_id is null and organization_id is null and deleted_at is null;
    update public.ads set status = 'closed', deleted_at = now(), deleted_by = p_user_id
      where advertiser_id = p_user_id and deleted_at is null;

    -- What was only theirs is removed.
    delete from public.job_applications where applicant_id = p_user_id;
    delete from public.consult_requests where created_by = p_user_id;
    delete from public.pharmacist_questions where created_by = p_user_id;
    delete from public.vital_readings where user_id = p_user_id;
    delete from public.cover_letter_templates where user_id = p_user_id;
    delete from public.bookmarks where user_id = p_user_id;
    delete from public.notifications where user_id = p_user_id;
    delete from public.notification_settings where user_id = p_user_id;
    delete from public.listing_alerts where user_id = p_user_id;
    delete from public.push_subscriptions where user_id = p_user_id;
    delete from public.user_permission_overrides where user_id = p_user_id;
    delete from public.erp_connection_requests where user_id = p_user_id;
    delete from public.kyc_documents where entity_type = 'user' and entity_id = p_user_id;
    delete from public.profile_update_requests where entity_type = 'user' and entity_id = p_user_id;
    delete from public.ratings where entity_type = 'user' and entity_id = p_user_id;
    delete from public.phone_otp_codes where entity_type::text = 'user' and entity_id = p_user_id;
    delete from public.phone_verification_requests where entity_type::text = 'user' and entity_id = p_user_id;
    delete from public.facility_membership_requests where requested_by = p_user_id;
    delete from public.organization_membership_requests where requested_by = p_user_id;
    delete from public.facility_creation_requests where requested_by = p_user_id and status = 'pending';
    delete from public.organization_creation_requests where requested_by = p_user_id and status = 'pending';
    delete from public.facility_memberships where user_id = p_user_id;
    delete from public.organization_memberships where user_id = p_user_id;

    -- Last, because removing ratings writes to the profile as well.
    update public.profiles
      set full_name = 'Deleted account',
          email = 'deleted-' || p_user_id || '@deleted.invalid',
          phone = null, title = null, gender = null, role = 'Other', profession = null,
          license_number = null, bio = null, avatar_url = null, avatar_color = '#6b7280',
          location = null, region = null, latitude = null, longitude = null,
          is_available_as_superintendent = false,
          public_show_email = false, public_show_phone = false,
          kyc_status = 'unverified', kyc_submitted_at = null, kyc_rejection_reason = null,
          deleted_at = now()
      where id = p_user_id;
    perform set_config('rx.deleting_account', 'off', true);
  end if;

  -- Their photos and papers, and the papers of a facility that closed with them. Pictures in a
  -- chat stay with the people who got them.
  return coalesce((
    select jsonb_agg(jsonb_build_object('bucket', o.bucket_id, 'name', o.name))
    from storage.objects o
    where (o.bucket_id in ('post-media', 'ad-media') and split_part(o.name, '/', 1) = p_user_id::text)
       or (o.bucket_id = 'app-images' and split_part(o.name, '/', 1) = 'avatars' and split_part(o.name, '/', 2) = p_user_id::text)
       or (o.bucket_id in ('kyc-documents', 'profile-update-documents') and (
            (split_part(o.name, '/', 1) = 'user' and split_part(o.name, '/', 2) = p_user_id::text)
            or (split_part(o.name, '/', 1) = 'facility' and split_part(o.name, '/', 2) in (
                  select id::text from public.facilities where deleted_by = p_user_id and admin_user_id = p_user_id))
            or (split_part(o.name, '/', 1) = 'organization' and split_part(o.name, '/', 2) in (
                  select id::text from public.organizations where deleted_by = p_user_id and admin_user_id = p_user_id))
          ))
  ), '[]');
end;
$$;

revoke execute on function public.account_closing(uuid) from public, anon, authenticated;
revoke execute on function public.delete_account(uuid) from public, anon, authenticated;
revoke execute on function public.my_account_closing() from public, anon;
grant execute on function public.account_closing(uuid) to service_role;
grant execute on function public.delete_account(uuid) to service_role;
grant execute on function public.my_account_closing() to authenticated;
