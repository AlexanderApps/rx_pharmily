-- Not applied yet. Adds only; safe with the current app.
--
-- Today a supplier loses sight of a request the moment it is closed or awarded, because
-- only published ones are shown to them. "My quotes" then can't say what the quote was
-- for, and a supplier who won can't read the request they have to deliver.
--
-- has_responded_to() is from 20261225000700_enforce_view_permissions.sql. The restrictive
-- policy there already lets these people through; what is missing is a permissive one.

create policy "suppliers keep seeing the rxrfqs they quoted on"
  on public.rxrfqs for select
  to authenticated
  using (
    deleted_at is null
    and not is_removed
    and status <> 'draft'
    and public.has_responded_to('rxrfq', id)
  );

create policy "suppliers keep seeing the items they quoted on"
  on public.rxrfq_items for select
  to authenticated
  using (public.has_responded_to('rxrfq', rxrfq_id));
