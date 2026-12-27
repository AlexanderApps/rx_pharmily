-- ============================================================================
-- Deleting an account also removes its RxLink requests
-- ============================================================================
-- They are the person's own, with photos of prescriptions. 20261229000100 kept them. This is the
-- same function with two changes: the rxlink_requests line, and rxlink-images among the files.
-- The answers and the rows of the photos go along with a request.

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
    delete from public.rxlink_requests where created_by = p_user_id;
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
    where (o.bucket_id in ('post-media', 'ad-media', 'rxlink-images') and split_part(o.name, '/', 1) = p_user_id::text)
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
