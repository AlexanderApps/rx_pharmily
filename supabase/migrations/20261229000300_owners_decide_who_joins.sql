-- ============================================================================
-- Owners decide who joins their facility
-- ============================================================================
-- Since 20260817000000 only the platform's admins decided who joins a facility, and which
-- facilities join an organization, "for now". From here on whoever runs it decides: the owner of
-- the facility, or the admin of the organization. The platform's admins still can.
--
-- The app asks this function, so Approve and Decline show up by themselves.
-- To undo it, run part 4 of 20261228000200_people_can_leave.sql again.

create or replace function public.can_decide_join(p_kind text, p_target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or case p_kind
         when 'facility_member' then public.is_facility_owner(p_target)
         when 'organization_member' then public.is_organization_admin(p_target)
         when 'organization_facility' then public.is_organization_admin(p_target)
         else false
       end;
$$;
