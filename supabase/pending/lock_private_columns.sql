-- ============================================================================
-- NOT A MIGRATION YET - lock the private profile, facility and organization fields
-- ============================================================================
-- Kept out of supabase/migrations on purpose, so "supabase db push" does not
-- apply it. Older copies of the app read these columns directly; once this
-- runs, they can't load their own user's profile, the facilities or the
-- organizations.
--
-- Before moving it to supabase/migrations (with a current timestamp):
--   1. 20261225000800 and 20261225000900 are live.
--   2. Everyone runs an app build that uses my_profile(), profile_card(),
--      join_requester_emails(), admin_profiles(), visible_facilities() and
--      visible_organizations().
-- The ERPNext connector is not affected (checked 2026-12-25): it only calls
-- database functions, sign-in and photo storage, never these tables.
--
-- To undo:
--   grant select on public.profiles, public.facilities, public.organizations
--     to authenticated;
--
-- A column added later is private until it is granted here.

revoke select on public.profiles, public.facilities, public.organizations
  from anon, authenticated;

-- Private: email, phone and its approval, licence number, location, roles,
-- bans, KYC notes, terms.
grant select (
  id, full_name, avatar_color, avatar_url, title, profession, bio, region,
  kyc_status, is_pharmacist, is_pss, is_available_as_superintendent,
  is_connector, public_show_email, public_show_phone, avg_rating,
  rating_count, created_at
) on public.profiles to authenticated;

-- Private: phone, email, registration number, ban reason, KYC notes.
grant select (
  id, name, type, location, region, address, latitude, longitude, logo_url,
  organization_id, admin_user_id, kyc_status, public_show_email,
  public_show_phone, insurance_accepted, delivery_options, is_banned,
  is_suspended, suspended_until, avg_rating, rating_count, created_at,
  deleted_at
) on public.facilities to authenticated;

grant select (
  id, name, type, headquarters_location, region, address, latitude, longitude,
  logo_url, admin_user_id, kyc_status, public_show_email, public_show_phone,
  is_banned, is_suspended, suspended_until, avg_rating, rating_count,
  created_at, deleted_at
) on public.organizations to authenticated;
