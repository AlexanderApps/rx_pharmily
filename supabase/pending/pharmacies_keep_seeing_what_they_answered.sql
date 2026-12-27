-- Not applied yet. Adds only; safe with the current app.
--
-- The same for MediScope as suppliers_keep_seeing_what_they_quoted.sql: a pharmacy that said
-- "I have this" loses sight of the search the moment it is closed or found. "My answers" then
-- can't say what the answer was for, and the one that was chosen never learns it was chosen.
--
-- has_responded_to() is from 20261225000700_enforce_view_permissions.sql.

create policy "pharmacies keep seeing the searches they answered"
  on public.mediscope_requests for select
  to authenticated
  using (
    deleted_at is null
    and not is_removed
    and status <> 'draft'
    and public.has_responded_to('mediscope', id)
  );
