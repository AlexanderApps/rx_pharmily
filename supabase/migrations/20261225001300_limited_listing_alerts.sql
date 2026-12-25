-- ============================================================================
-- New-listing alerts only go to people who can open the listing
-- ============================================================================
-- A listing limited to certain regions, facility types or facilities still
-- alerted everyone who switched the category on, with its code and
-- description. Donations, and drafts published later (notify-dispatch), did
-- the same.
--
-- The limits are saved in a separate step after the listing, so:
--   1. every new-listing alert is checked as it is created, whoever sends it,
--      and dropped when the recipient can't open the listing or was already
--      alerted about it;
--   2. saving the limits of a live listing alerts the people they let in.

-- Who was alerted about what. Not derived from notifications, because people
-- delete those. Only the functions below touch it.
create table if not exists public.listing_alerts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category public.notification_category not null,
  listing_id uuid not null,
  primary key (user_id, category, listing_id)
);
alter table public.listing_alerts enable row level security;
revoke all on public.listing_alerts from anon, authenticated;

-- Same rules as can_view_rxrfq() and its siblings plus the view permission,
-- but for a given person instead of the caller.
create or replace function public.user_can_open_listing(p_user_id uuid, p_category text, p_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_open boolean;
begin
  if p_category = 'jobs_new_entry' then
    return public.user_has_permission(p_user_id, 'jobs.view');
  end if;

  if p_category = 'rxrfq_new_entry' then
    if not public.user_has_permission(p_user_id, 'rxrfq.view') then return false; end if;
    select visibility_scope = 'All' into v_open from public.rxrfqs where id = p_id;
  elsif p_category = 'mediscope_new_entry' then
    if not public.user_has_permission(p_user_id, 'mediscope.view') then return false; end if;
    select visibility_scope = 'All' into v_open from public.mediscope_requests where id = p_id;
  elsif p_category = 'donation_new_entry' then
    if not public.user_has_permission(p_user_id, 'donations.view') then return false; end if;
    select visibility_scope = 'All' into v_open from public.donations where id = p_id;
  else
    return true;
  end if;

  return coalesce(v_open, false) or exists (
    select 1
    from (
      select rule_type, region, facility_type, facility_id from public.rxrfq_visibility_rules
        where p_category = 'rxrfq_new_entry' and rxrfq_id = p_id
      union all
      select rule_type, region, facility_type, facility_id from public.mediscope_visibility_rules
        where p_category = 'mediscope_new_entry' and request_id = p_id
      union all
      select rule_type, region, facility_type, facility_id from public.donation_visibility_rules
        where p_category = 'donation_new_entry' and donation_id = p_id
    ) vr
    join public.facility_memberships fm on fm.user_id = p_user_id
    join public.facilities f on f.id = fm.facility_id
    where (vr.rule_type = 'Specific Facility' and vr.facility_id = f.id)
       or (vr.rule_type = 'Region' and vr.region = f.region)
       or (vr.rule_type = 'Facility Type' and vr.facility_type = any(f.type))
  );
end;
$$;

-- 1. The check. Returning null skips just this row.
create or replace function public.check_listing_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := (new.link_params ->> 'id')::uuid;
begin
  if v_id is null then
    return new;
  end if;
  if not public.user_can_open_listing(new.user_id, new.category::text, v_id) then
    return null;
  end if;
  insert into public.listing_alerts (user_id, category, listing_id)
  values (new.user_id, new.category, v_id)
  on conflict do nothing;
  if not found then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists check_listing_alert on public.notifications;
create trigger check_listing_alert
  before insert on public.notifications
  for each row
  when (new.category in ('rxrfq_new_entry', 'mediscope_new_entry', 'donation_new_entry', 'jobs_new_entry'))
  execute function public.check_listing_alert();

-- Sends one listing's alert to everyone who switched its category on; the
-- check above decides who really gets it. Same texts as notify-dispatch.
create or replace function public.send_listing_alerts(p_category text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_by uuid;
  v_title text;
  v_body text;
  v_path text;
begin
  if p_category = 'rxrfq_new_entry' then
    select r.created_by, 'New RxRFQ posted',
           r.code || ' — ' || coalesce(nullif(r.description, ''), 'a new request for quote') || ' was posted.',
           '/rfqs/rxrfq-market-details'
      into v_by, v_title, v_body, v_path
      from public.rxrfqs r where r.id = p_id and r.status = 'published' and r.deleted_at is null;
  elsif p_category = 'mediscope_new_entry' then
    select r.created_by, 'New MediScope request',
           coalesce(f.name, 'A facility') || ' is searching for ' || r.product || '.',
           '/mediscope/mediscope-market-details'
      into v_by, v_title, v_body, v_path
      from public.mediscope_requests r left join public.facilities f on f.id = r.facility_id
     where r.id = p_id and r.status = 'published' and r.deleted_at is null;
  elsif p_category = 'donation_new_entry' then
    select d.created_by, 'New donation posted',
           coalesce(f.name, 'A facility') || ' posted a new donation (' || d.code || ').',
           '/donations/donation-market-details'
      into v_by, v_title, v_body, v_path
      from public.donations d left join public.facilities f on f.id = d.facility_id
     where d.id = p_id and d.status = 'opened' and d.deleted_at is null;
  end if;
  if v_title is null then
    return;  -- a draft, closed or deleted: nothing to announce
  end if;

  insert into public.notifications (user_id, category, title, body, link_pathname, link_params)
  select s.user_id, s.category, v_title, v_body, v_path, jsonb_build_object('id', p_id)
  from public.notification_settings s
  where s.category::text = p_category and s.enabled and s.user_id is distinct from v_by;
exception when others then
  -- Posting matters more than telling people about it.
  raise warning 'send_listing_alerts (% %): %', p_category, p_id, sqlerrm;
end;
$$;

-- Replaces the version in 20261225001200, which wrote the alerts itself.
create or replace function public.notify_new_listing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.send_listing_alerts(
    case tg_table_name when 'rxrfqs' then 'rxrfq_new_entry' else 'mediscope_new_entry' end, new.id);
  return null;
end;
$$;

-- 2. Limits saved. Argument: the category. Once per save, not per rule, so
-- all of a listing's limits are there.
create or replace function public.notify_limited_listing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  for v_id in
    select distinct (to_jsonb(n) ->> tg_argv[1])::uuid from new_rules n
  loop
    perform public.send_listing_alerts(tg_argv[0], v_id);
  end loop;
  return null;
end;
$$;

drop trigger if exists notify_limited_listing on public.rxrfq_visibility_rules;
create trigger notify_limited_listing
  after insert on public.rxrfq_visibility_rules
  referencing new table as new_rules
  for each statement execute function public.notify_limited_listing('rxrfq_new_entry', 'rxrfq_id');

drop trigger if exists notify_limited_listing on public.mediscope_visibility_rules;
create trigger notify_limited_listing
  after insert on public.mediscope_visibility_rules
  referencing new table as new_rules
  for each statement execute function public.notify_limited_listing('mediscope_new_entry', 'request_id');

drop trigger if exists notify_limited_listing on public.donation_visibility_rules;
create trigger notify_limited_listing
  after insert on public.donation_visibility_rules
  referencing new table as new_rules
  for each statement execute function public.notify_limited_listing('donation_new_entry', 'donation_id');

revoke all on function public.user_can_open_listing(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.check_listing_alert() from public, anon, authenticated;
revoke all on function public.send_listing_alerts(text, uuid) from public, anon, authenticated;
revoke all on function public.notify_limited_listing() from public, anon, authenticated;

-- Listings that are already live count as announced, so editing an old one
-- doesn't alert people about it again.
insert into public.listing_alerts (user_id, category, listing_id)
select s.user_id, s.category, l.id
from public.notification_settings s
join (
  select id, 'rxrfq_new_entry' as category from public.rxrfqs where status = 'published'
  union all select id, 'mediscope_new_entry' from public.mediscope_requests where status = 'published'
  union all select id, 'donation_new_entry' from public.donations where status = 'opened'
) l on l.category = s.category::text
where s.enabled
on conflict do nothing;
