-- ============================================================================
-- NOT A MIGRATION YET - owners decide who joins their facility
-- ============================================================================
-- Kept out of supabase/migrations on purpose. Since 20260817000000 only the
-- platform's admins decide who joins a facility, and which facilities join an
-- organization, "for now". The new screens can leave it to whoever runs them:
-- the owner of the facility, or the admin of the organization.
--
-- Until this runs, those screens say that an admin decides. Afterwards they show
-- Approve and Decline by themselves. The platform's admins can always decide.
--
-- It needs 20261228000200_people_can_leave.sql first. To undo it, run part 4 of
-- that file again.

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
