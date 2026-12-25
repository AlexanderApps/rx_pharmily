-- ============================================================================
-- Only the server and admins create notifications
-- ============================================================================
-- 20260903000001 let every signed-in user insert a notification for anyone,
-- with any text, because the app created them itself. That also allowed fake
-- ones ("Your account will be closed, go to ...").
--
-- What still created them from the app:
--   * admin decisions (verification, ownership): still allowed, below;
--   * "New RxRFQ" / "New MediScope request" when posted straight away. The
--     notify-dispatch function only handles a draft being published later, so
--     the triggers below take these over.
-- Everything else already comes from notify-dispatch (service role).

drop policy if exists "authenticated users create notifications for anyone" on public.notifications;
drop policy if exists "admins create notifications" on public.notifications;
create policy "admins create notifications"
  on public.notifications for insert
  to authenticated
  with check (public.is_admin());

-- Same text, link and recipients (everyone who switched the category on) as
-- the app and notify-dispatch, minus people who may not open the listing.
create or replace function public.notify_new_listing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'rxrfqs' then
    insert into public.notifications (user_id, category, title, body, link_pathname, link_params)
    select s.user_id, 'rxrfq_new_entry', 'New RxRFQ posted',
           new.code || ' — ' || coalesce(nullif(new.description, ''), 'a new request for quote') || ' was posted.',
           '/rfqs/rxrfq-market-details', jsonb_build_object('id', new.id)
    from public.notification_settings s
    where s.category = 'rxrfq_new_entry' and s.enabled
      and s.user_id is distinct from new.created_by
      and public.user_has_permission(s.user_id, 'rxrfq.view');
  else
    insert into public.notifications (user_id, category, title, body, link_pathname, link_params)
    select s.user_id, 'mediscope_new_entry', 'New MediScope request',
           coalesce((select f.name from public.facilities f where f.id = new.facility_id), 'A facility')
             || ' is searching for ' || new.product || '.',
           '/mediscope/mediscope-market-details', jsonb_build_object('id', new.id)
    from public.notification_settings s
    where s.category = 'mediscope_new_entry' and s.enabled
      and s.user_id is distinct from new.created_by
      and public.user_has_permission(s.user_id, 'mediscope.view');
  end if;
  return null;
exception when others then
  -- Posting matters more than telling people about it.
  raise warning 'notify_new_listing (%): %', tg_table_name, sqlerrm;
  return null;
end;
$$;

revoke all on function public.notify_new_listing() from public, anon, authenticated;

drop trigger if exists notify_new_listing on public.rxrfqs;
create trigger notify_new_listing
  after insert on public.rxrfqs
  for each row when (new.status = 'published')
  execute function public.notify_new_listing();

drop trigger if exists notify_new_listing on public.mediscope_requests;
create trigger notify_new_listing
  after insert on public.mediscope_requests
  for each row when (new.status = 'published')
  execute function public.notify_new_listing();

-- Opened to everyone in 20260906000000 only so the app could look up who to
-- notify. Without it, older copies of the app find no one, so nobody is
-- notified twice.
drop policy if exists "any authenticated user reads notification settings" on public.notification_settings;
drop policy if exists "users read their own notification settings" on public.notification_settings;
create policy "users read their own notification settings"
  on public.notification_settings for select
  to authenticated
  using (user_id = auth.uid());
