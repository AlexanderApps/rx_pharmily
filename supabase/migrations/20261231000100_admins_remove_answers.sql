-- The previous app let admins take down one quote, answer, claim or application, but it only
-- hid them in the app. Now it is one step with a reason, and the database keeps it to itself.
-- Runs safely more than once.

create or replace function public.moderate_answer(p_type text, p_id uuid, p_is_removed boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  why text := nullif(btrim(p_reason), '');
  person_id uuid;
  record_id uuid;
  words text;
  was_removed boolean;
  is_chosen boolean;
  table_name text;
begin
  perform public.require_admin();
  if p_is_removed and why is null then
    raise exception 'Say why. They read it.' using errcode = 'P0001';
  end if;

  if p_type = 'rxrfq_response' then
    table_name := 'rxrfq_responses';
    select a.created_by, a.id, r.code, a.is_removed, a.status::text = 'accepted'
      into person_id, record_id, words, was_removed, is_chosen
      from public.rxrfq_responses a join public.rxrfqs r on r.id = a.rxrfq_id where a.id = p_id for update of a;
  elsif p_type = 'mediscope_response' then
    table_name := 'mediscope_responses';
    select a.created_by, r.id, r.product, a.is_removed, r.fulfilled_response_id is not distinct from a.id
      into person_id, record_id, words, was_removed, is_chosen
      from public.mediscope_responses a join public.mediscope_requests r on r.id = a.request_id where a.id = p_id for update of a;
  elsif p_type = 'donation_response' then
    table_name := 'donation_responses';
    select a.created_by, r.id, r.code, a.is_removed, a.status::text = 'approved'
      into person_id, record_id, words, was_removed, is_chosen
      from public.donation_responses a join public.donations r on r.id = a.donation_id where a.id = p_id for update of a;
  elsif p_type = 'job_application' then
    table_name := 'job_applications';
    select a.applicant_id, r.id, r.title, a.is_removed, a.status::text = 'hired'
      into person_id, record_id, words, was_removed, is_chosen
      from public.job_applications a join public.jobs r on r.id = a.job_id where a.id = p_id for update of a;
  else
    raise exception 'Unknown kind: %', p_type;
  end if;

  if person_id is null then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if was_removed = p_is_removed then
    raise exception 'This was done already.' using errcode = 'P0001';
  end if;
  -- Both sides may be acting on it by now.
  if p_is_removed and is_chosen then
    raise exception 'This one was chosen already, so it stays.' using errcode = 'P0001';
  end if;

  execute format(
    'update public.%I set is_removed = $1, removed_reason = $2, removed_by = $3, removed_at = $4 where id = $5', table_name
  ) using
    p_is_removed,
    case when p_is_removed then why end,
    case when p_is_removed then auth.uid() end,
    case when p_is_removed then now() end,
    p_id;

  insert into public.content_moderation_actions (content_type, content_id, action_type, reason, actor_id)
  values (p_type::public.content_moderation_type, p_id, case when p_is_removed then 'removed' else 'restored' end, why, auth.uid());

  perform public.tell_person(
    person_id,
    case p_type
      when 'rxrfq_response' then 'rxrfq_award_decision'
      when 'mediscope_response' then 'mediscope_response_received'
      when 'donation_response' then 'donation_claim_decision'
      else 'jobs_application_status'
    end::public.notification_category,
    case p_type
      when 'rxrfq_response' then 'Your quote' when 'mediscope_response' then 'Your answer'
      when 'donation_response' then 'Your claim' else 'Your application'
    end || case when p_is_removed then ' was removed' else ' is shown again' end,
    words || case when p_is_removed then ': ' || why else '' end,
    case p_type
      when 'rxrfq_response' then '/rfqs/response-details' when 'mediscope_response' then '/mediscope/mediscope-market-details'
      when 'donation_response' then '/donations/donation-market-details' else '/jobs/job-market-details'
    end,
    jsonb_build_object('id', record_id)
  );
end;
$$;

revoke execute on function public.moderate_answer(text, uuid, boolean, text) from public, anon;
grant execute on function public.moderate_answer(text, uuid, boolean, text) to authenticated;

-- Whoever sent it still sees it, with the reason.
drop policy if exists "removed ones are for whoever sent them" on public.rxrfq_responses;
create policy "removed ones are for whoever sent them" on public.rxrfq_responses as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(vendor_facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever sent them" on public.mediscope_responses;
create policy "removed ones are for whoever sent them" on public.mediscope_responses as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(vendor_facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever sent them" on public.donation_responses;
create policy "removed ones are for whoever sent them" on public.donation_responses as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(responder_facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever sent them" on public.job_applications;
create policy "removed ones are for whoever sent them" on public.job_applications as restrictive for select to authenticated
  using (not is_removed or applicant_id = auth.uid() or public.is_admin());
