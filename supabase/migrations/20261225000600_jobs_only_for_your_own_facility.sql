-- ============================================================================
-- Post jobs only under a facility or organization you belong to
-- ============================================================================
-- The app only offers your own facilities and organizations, but the insert
-- policy just checked posted_by, so a direct API call could post a job that
-- looked like it came from any pharmacy.
--
-- A trigger rather than a policy, because on update only a *change* of
-- facility or organization matters: someone who has left a facility can still
-- close the jobs they posted for it.

create or replace function public.check_job_represents_own_entity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.facility_id is not null
     and (tg_op = 'INSERT' or new.facility_id is distinct from old.facility_id)
     and not public.is_facility_member(new.facility_id) then
    raise exception 'You can only post jobs for a facility you belong to.';
  end if;

  if new.organization_id is not null
     and (tg_op = 'INSERT' or new.organization_id is distinct from old.organization_id)
     and not public.is_organization_admin(new.organization_id) then
    raise exception 'You can only post jobs for an organization you manage.';
  end if;

  return new;
end;
$$;

drop trigger if exists check_job_represents_own_entity on public.jobs;
create trigger check_job_represents_own_entity
  before insert or update on public.jobs
  for each row execute function public.check_job_represents_own_entity();
