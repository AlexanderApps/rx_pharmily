-- ============================================================================
-- Functions for reading the private parts of a profile
-- ============================================================================
-- Every signed-in user can read every column of public.profiles, so the "show
-- my email / phone" switches only hide things on screen. These functions are
-- how the app reads private fields from now on. A later migration then takes
-- direct read access to those columns away.
--
-- This migration only adds functions: it changes nothing for the current app.
-- All of them return nothing when nobody is signed in.

-- Your own full profile.
create or replace function public.my_profile()
returns setof public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where id = auth.uid();
$$;

-- What anyone may see of a person: email and phone only if they switched it on.
create or replace function public.profile_card(p_user_id uuid)
returns table (
  id uuid,
  full_name text,
  avatar_color text,
  profession public.user_profession,
  title public.user_title,
  kyc_status public.kyc_status,
  email text,
  phone text,
  public_show_email boolean,
  public_show_phone boolean,
  avg_rating numeric,
  rating_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.avatar_color, p.profession, p.title, p.kyc_status,
         case when p.public_show_email or p.id = auth.uid() then p.email end,
         case when p.public_show_phone or p.id = auth.uid() then p.phone end,
         p.public_show_email, p.public_show_phone, p.avg_rating, p.rating_count
  from public.profiles p
  where p.id = p_user_id and auth.uid() is not null;
$$;

-- Emails of people asking to join: for the facility's owner or organization's
-- admin while the request is pending, for platform admins always, and your own.
create or replace function public.join_requester_emails()
returns table (user_id uuid, email text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.email
  from public.profiles p
  where auth.uid() is not null
    and (
      p.id = auth.uid()
      or exists (
        select 1 from public.facility_membership_requests r
        where r.requested_by = p.id
          and (public.is_admin() or (r.status = 'pending' and public.is_facility_owner(r.facility_id)))
      )
      or exists (
        select 1 from public.organization_membership_requests r
        where r.requested_by = p.id
          and (public.is_admin() or (r.status = 'pending' and public.is_organization_admin(r.organization_id)))
      )
    );
$$;

-- Everyone's full profile, for the admin screens. Empty for anyone else.
create or replace function public.admin_profiles()
returns setof public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from public.profiles where public.is_admin();
$$;

revoke execute on function public.my_profile() from public, anon;
revoke execute on function public.profile_card(uuid) from public, anon;
revoke execute on function public.join_requester_emails() from public, anon;
revoke execute on function public.admin_profiles() from public, anon;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.profile_card(uuid) to authenticated;
grant execute on function public.join_requester_emails() to authenticated;
grant execute on function public.admin_profiles() to authenticated;
