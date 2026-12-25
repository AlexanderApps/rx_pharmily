-- ============================================================================
-- Functions for reading facilities and organizations
-- ============================================================================
-- Same step as 20261225000800, for facilities and organizations. They return
-- the same rows and columns as reading the table, but with the fields the
-- caller may not see left empty (the rules the app already applies on screen):
--   * phone and email: owner / organization admin and platform admins, or
--     everyone when the facility switched them on;
--   * registration number, ban reason and KYC notes: its members and platform
--     admins.
--
-- This migration only adds functions: it changes nothing for the current app.

create or replace function public.visible_facilities()
returns setof public.facilities
language sql
stable
security definer
set search_path = public
as $$
  select r.*
  from public.facilities x
  cross join lateral (
    select public.is_admin() as admin,
           public.is_facility_owner(x.id) as manager,
           public.is_facility_member(x.id) as member
  ) me
  cross join lateral jsonb_populate_record(x,
    case when me.admin or me.manager or x.public_show_phone then '{}'::jsonb
         else '{"phone": null}'::jsonb end
    || case when me.admin or me.manager or x.public_show_email then '{}'::jsonb
         else '{"email": null}'::jsonb end
    || case when me.admin or me.member then '{}'::jsonb
         else '{"registration_number": null, "moderation_reason": null,
                "kyc_rejection_reason": null, "kyc_reviewed_by": null}'::jsonb end
  ) r
  where auth.uid() is not null
    and (x.deleted_at is null or me.admin);
$$;

revoke execute on function public.visible_facilities() from public, anon;
grant execute on function public.visible_facilities() to authenticated;

create or replace function public.visible_organizations()
returns setof public.organizations
language sql
stable
security definer
set search_path = public
as $$
  select r.*
  from public.organizations x
  cross join lateral (
    select public.is_admin() as admin,
           (public.is_organization_admin(x.id) or exists (
             select 1 from public.organization_memberships m
             where m.organization_id = x.id and m.user_id = auth.uid() and m.role = 'Admin')) as manager,
           (public.is_organization_admin(x.id) or public.is_organization_member(x.id)) as member
  ) me
  cross join lateral jsonb_populate_record(x,
    case when me.admin or me.manager or x.public_show_phone then '{}'::jsonb
         else '{"phone": null}'::jsonb end
    || case when me.admin or me.manager or x.public_show_email then '{}'::jsonb
         else '{"email": null}'::jsonb end
    || case when me.admin or me.member then '{}'::jsonb
         else '{"registration_number": null, "moderation_reason": null,
                "kyc_rejection_reason": null, "kyc_reviewed_by": null}'::jsonb end
  ) r
  where auth.uid() is not null
    and (x.deleted_at is null or me.admin);
$$;

revoke execute on function public.visible_organizations() from public, anon;
grant execute on function public.visible_organizations() to authenticated;
