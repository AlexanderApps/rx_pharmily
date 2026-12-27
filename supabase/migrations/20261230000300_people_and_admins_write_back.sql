-- ============================================================================
-- Asking for advice becomes a talk, and nothing an admin has to answer gets lost
-- ============================================================================
-- 1. People can write back under a request for advice. Until now only an admin
--    could write there, and nothing said who wrote what.
-- 2. "waits_since" says since when someone waits for an admin: from the first
--    message nobody answered. Without it, a second message on a request that was
--    answered once showed up nowhere.
-- 3. An answer from a pharmacist marks the question as answered. The app tried
--    to do that itself, but no rule allowed it, so answered questions kept
--    waiting.
-- 4. A decision about an ad is saved as a whole, as the others are since
--    20261230000200. That file has to be there first.
--
-- Adds only. The current app keeps working, and its answers count too.
-- Deploy the function that sends notifications before this file:
--   npx supabase functions deploy notify-dispatch --no-verify-jwt

-- ----------------------------------------------------------------------------
-- Who wrote it
-- ----------------------------------------------------------------------------
-- Empty for the older ones, which only admins could write.
alter table public.consult_responses
  add column if not exists sender_id uuid default auth.uid() references public.profiles (id);

create or replace function public.sign_consult_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  new.sender_id := auth.uid();
  -- Whoever asked writes under their own name, and can't pass for an adviser.
  if exists (select 1 from public.consult_requests where id = new.request_id and created_by = auth.uid()) then
    select full_name into new.consultant_name from public.profiles where id = auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.sign_consult_response() from public, anon, authenticated;
drop trigger if exists sign_consult_response on public.consult_responses;
create trigger sign_consult_response
  before insert on public.consult_responses
  for each row execute function public.sign_consult_response();

drop policy if exists "people write back about their own request" on public.consult_responses;
create policy "people write back about their own request"
  on public.consult_responses for insert
  to authenticated
  with check (
    btrim(message) <> ''
    and exists (
      select 1 from public.consult_requests r
      where r.id = request_id and r.created_by = auth.uid() and r.status in ('pending', 'accepted')
    )
  );

-- ----------------------------------------------------------------------------
-- Since when someone waits
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'consult_requests' and column_name = 'waits_since'
  ) then
    alter table public.consult_requests add column waits_since timestamptz;
    update public.consult_requests r set waits_since = r.created_at
    where r.status in ('pending', 'accepted')
      and not exists (select 1 from public.consult_responses m where m.request_id = r.id);
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rxlink_requests' and column_name = 'waits_since'
  ) then
    alter table public.rxlink_requests add column waits_since timestamptz;
    -- The first message since the last answer, or the request itself when there is no answer.
    update public.rxlink_requests r set waits_since = case
      when answered.at is null then r.created_at
      else (
        select min(m.created_at) from public.rxlink_responses m
        where m.request_id = r.id and m.sender_id = r.created_by and m.created_at > answered.at
      )
    end
    from (
      select one.id, (
        select max(m.created_at) from public.rxlink_responses m
        where m.request_id = one.id and m.sender_id <> one.created_by
      ) as at
      from public.rxlink_requests one
    ) answered
    where answered.id = r.id and r.status in ('pending', 'acknowledged', 'responded');
  end if;
end $$;

alter table public.consult_requests alter column waits_since set default now();
alter table public.rxlink_requests alter column waits_since set default now();

create index if not exists consult_requests_waits_since on public.consult_requests (waits_since) where waits_since is not null;
create index if not exists rxlink_requests_waits_since on public.rxlink_requests (waits_since) where waits_since is not null;

create or replace function public.track_consult_waiting()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.consult_requests
  set waits_since = case when new.sender_id = created_by then coalesce(waits_since, now()) end,
      -- The current app does the next two itself, a moment later.
      status = case when new.sender_id is distinct from created_by and status = 'pending' then 'accepted' else status end,
      consultant_name = case when new.sender_id is distinct from created_by then coalesce(consultant_name, new.consultant_name) else consultant_name end
  where id = new.request_id;
  return null;
end;
$$;

revoke all on function public.track_consult_waiting() from public, anon, authenticated;
drop trigger if exists track_consult_waiting on public.consult_responses;
create trigger track_consult_waiting
  after insert on public.consult_responses
  for each row execute function public.track_consult_waiting();

create or replace function public.track_rxlink_waiting()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.rxlink_requests
  set waits_since = case when new.sender_id = created_by then coalesce(waits_since, now()) end,
      -- Someone who writes again needs an admin again.
      admin_closed_at = case when new.sender_id = created_by and status <> 'resolved' then null else admin_closed_at end,
      admin_closed_by = case when new.sender_id = created_by and status <> 'resolved' then null else admin_closed_by end
  where id = new.request_id;
  return null;
end;
$$;

revoke all on function public.track_rxlink_waiting() from public, anon, authenticated;
drop trigger if exists track_rxlink_waiting on public.rxlink_responses;
create trigger track_rxlink_waiting
  after insert on public.rxlink_responses
  for each row execute function public.track_rxlink_waiting();

-- ----------------------------------------------------------------------------
-- RxLink: hearing that nobody could help
-- ----------------------------------------------------------------------------
create or replace function public.tell_rxlink_rejected()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.tell_person(
    new.created_by, 'rxlink_response_received', 'We couldn''t help with ' || new.code,
    coalesce(new.rejection_reason, 'Nobody could help with this one.'),
    '/rxlink/request-details', jsonb_build_object('id', new.id)
  );
  return null;
end;
$$;

revoke all on function public.tell_rxlink_rejected() from public, anon, authenticated;
drop trigger if exists tell_rxlink_rejected on public.rxlink_requests;
create trigger tell_rxlink_rejected
  after update on public.rxlink_requests
  for each row when (new.status = 'rejected' and old.status <> 'rejected')
  execute function public.tell_rxlink_rejected();

-- ----------------------------------------------------------------------------
-- Questions for a pharmacist
-- ----------------------------------------------------------------------------
create or replace function public.mark_question_answered()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pharmacist_questions set status = 'answered' where id = new.question_id;
  return null;
end;
$$;

revoke all on function public.mark_question_answered() from public, anon, authenticated;
drop trigger if exists mark_question_answered on public.pharmacist_answers;
create trigger mark_question_answered
  after insert on public.pharmacist_answers
  for each row execute function public.mark_question_answered();

update public.pharmacist_questions q set status = 'answered'
where q.status = 'pending' and exists (select 1 from public.pharmacist_answers a where a.question_id = q.id);

-- To close one without an answer.
drop policy if exists "admins close questions" on public.pharmacist_questions;
create policy "admins close questions"
  on public.pharmacist_questions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- Advice: when they talk
-- ----------------------------------------------------------------------------
create or replace function public.plan_advice(p_request_id uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  asked public.consult_requests;
begin
  perform public.require_admin();
  update public.consult_requests
  set scheduled_at = p_at
  where id = p_request_id and status in ('pending', 'accepted')
  returning * into asked;
  if asked.id is null then
    raise exception 'This was closed already.' using errcode = 'P0001';
  end if;
  perform public.tell_person(
    asked.created_by, 'consult_response_received', 'You have a time to talk',
    '"' || asked.subject || '": ' || to_char(p_at at time zone 'Africa/Accra', 'FMDD Mon, FMHH12:MI am') || '.',
    '/help/consult-details', jsonb_build_object('id', asked.id)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Ads
-- ----------------------------------------------------------------------------
create or replace function public.decide_ad(p_ad_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  why text := nullif(btrim(p_reason), '');
  ad public.ads;
begin
  perform public.require_admin();
  select * into ad from public.ads where id = p_ad_id and deleted_at is null for update;
  if not found then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if p_action in ('reject', 'suspend', 'ban') and why is null then
    raise exception 'Say why.' using errcode = 'P0001';
  end if;

  if p_action = 'ignore' then
    null;
  elsif (p_action in ('approve', 'reject') and ad.status <> 'pending')
     or (p_action = 'suspend' and ad.status <> 'approved')
     or (p_action = 'ban' and ad.status not in ('approved', 'suspended', 'inactive'))
     or (p_action = 'show' and ad.status not in ('suspended', 'banned')) then
    raise exception 'This was decided already.' using errcode = 'P0001';
  elsif p_action = 'approve' then
    if not public.ad_payment_is_paid(ad.payment_id) then
      raise exception 'This ad isn''t paid yet.' using errcode = 'P0001';
    end if;
    -- notify-dispatch tells the advertiser about this one and the next.
    update public.ads
    set status = 'approved', status_reason = null, reviewed_by = auth.uid(), reviewed_at = now(),
        starts_at = now(), expires_at = now() + make_interval(days => plan_duration_days)
    where id = p_ad_id;
  elsif p_action = 'reject' then
    update public.ads
    set status = 'rejected', status_reason = why, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_ad_id;
  elsif p_action in ('suspend', 'ban') then
    update public.ads
    set status = case p_action when 'suspend' then 'suspended'::public.ad_status else 'banned' end,
        status_reason = why, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_ad_id;
    perform public.tell_person(
      ad.advertiser_id, 'ads_status_decision',
      case p_action when 'suspend' then 'Your ad is taken down for now' else 'Your ad is taken down' end,
      '"' || ad.title || '": ' || why, '/ads/ad-details', jsonb_build_object('id', ad.id)
    );
  elsif p_action = 'show' then
    if ad.expires_at <= now() then
      raise exception 'The days it was paid for are over.' using errcode = 'P0001';
    end if;
    update public.ads
    set status = 'approved', status_reason = null, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_ad_id;
    perform public.tell_person(
      ad.advertiser_id, 'ads_status_decision', 'Your ad is live again',
      '"' || ad.title || '" shows until ' || to_char(ad.expires_at, 'FMDD Mon') || '.',
      '/ads/ad-details', jsonb_build_object('id', ad.id)
    );
  else
    raise exception 'Unknown action: %', p_action;
  end if;

  -- Whatever was decided about a live ad also answers what people reported.
  if p_action in ('ignore', 'suspend', 'ban') then
    update public.ad_reports
    set status = 'dismissed', resolved_by = auth.uid(), resolved_at = now()
    where ad_id = p_ad_id and status = 'open';
  end if;
end;
$$;

revoke execute on function public.plan_advice(uuid, timestamptz) from public, anon;
grant execute on function public.plan_advice(uuid, timestamptz) to authenticated;
revoke execute on function public.decide_ad(uuid, text, text) from public, anon;
grant execute on function public.decide_ad(uuid, text, text) to authenticated;
