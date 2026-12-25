-- ============================================================================
-- Let people delete their own donations, jobs, MediScope requests and ads
-- ============================================================================
-- 20260810000000 made hard delete superadmin-only and meant everyone else's
-- "delete" to stamp deleted_at / deleted_by. The app kept calling DELETE,
-- which row-level security turns into "0 rows, no error": it looked deleted
-- until the next refresh.
--
-- A plain UPDATE can't do it either: the select policies hide deleted rows,
-- and Postgres refuses an update whose result the caller may not see. Hence
-- a function that checks the caller itself.
--
-- Who may delete: the person who created it (for donations and MediScope
-- requests, while still a member of the facility, as their update policies
-- require), or an admin. Returns whether something was deleted; an item that
-- is missing, already deleted or not the caller's all return false.
--
-- To restore one, an admin sets deleted_at and deleted_by back to null.

create or replace function public.soft_delete_content(p_type text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_admin boolean := public.is_admin();
begin
  if v_user is null then
    raise exception 'Sign in first.';
  end if;

  if p_type = 'donation' then
    update public.donations set deleted_at = now(), deleted_by = v_user
     where id = p_id and deleted_at is null
       and (v_admin or (created_by = v_user and public.is_facility_member(facility_id)));
  elsif p_type = 'mediscope_request' then
    update public.mediscope_requests set deleted_at = now(), deleted_by = v_user
     where id = p_id and deleted_at is null
       and (v_admin or (created_by = v_user and public.is_facility_member(facility_id)));
  elsif p_type = 'job' then
    update public.jobs set deleted_at = now(), deleted_by = v_user
     where id = p_id and deleted_at is null and (v_admin or posted_by = v_user);
  elsif p_type = 'ad' then
    update public.ads set deleted_at = now(), deleted_by = v_user
     where id = p_id and deleted_at is null and (v_admin or advertiser_id = v_user);
  else
    raise exception 'Unknown content type %.', p_type;
  end if;

  return found;
end;
$$;

revoke all on function public.soft_delete_content(text, uuid) from public, anon;
grant execute on function public.soft_delete_content(text, uuid) to authenticated;
