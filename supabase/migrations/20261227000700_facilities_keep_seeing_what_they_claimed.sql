-- Not applied yet. Adds only; safe with the current app.
--
-- The same for donations as suppliers_keep_seeing_what_they_quoted.sql: a facility loses
-- sight of a donation the moment it is closed or hidden, also when its claim was approved.
-- "My claims" then can't say who gives it or how to collect it.
--
-- has_responded_to() is from 20261225000700_enforce_view_permissions.sql.

create policy "facilities keep seeing the donations they claimed from"
  on public.donations for select
  to authenticated
  using (
    deleted_at is null
    and not is_removed
    and public.has_responded_to('donation', id)
  );

create policy "facilities keep seeing the items they claimed from"
  on public.donation_items for select
  to authenticated
  using (exists (
    select 1 from public.donations d
    where d.id = donation_id
      and d.deleted_at is null
      and not d.is_removed
      and public.has_responded_to('donation', d.id)
  ));
