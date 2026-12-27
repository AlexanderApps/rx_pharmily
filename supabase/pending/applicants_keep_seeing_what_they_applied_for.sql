-- Not applied yet. Adds only; safe with the current app.
--
-- The same for jobs as suppliers_keep_seeing_what_they_quoted.sql: someone who applied loses
-- sight of the job the moment it is closed, also when they were hired. "Applied" then can't
-- say which job it was.
--
-- has_responded_to() is from 20261225000700_enforce_view_permissions.sql.

create policy "applicants keep seeing the jobs they applied for"
  on public.jobs for select
  to authenticated
  using (
    deleted_at is null
    and not is_removed
    and public.has_responded_to('job', id)
  );
