-- ============================================================================
-- MediScope for a facility's ERP (ERPNext connector)
-- ============================================================================
-- erp_open_mediscope(): the MediScope requests the connector's facility can
-- answer, as the app's marketplace shows them: published, active, before
-- the deadline (or, without one, mediscope_default_deadline_days after it
-- was made), not its own, not removed, and open to it by the request's
-- visibility rules. Each says whether this facility already responded, and
-- with what.
--
-- erp_submit_mediscope_response(): the facility's answer from ERPNext.
-- One response per facility: sending again while the request is open
-- REPLACES it (the requester sees one response that changed), as the
-- RxRFQ quotes do.

create or replace function public.erp_mediscope_deadline(p_request public.mediscope_requests)
returns timestamptz
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    p_request.submission_deadline,
    p_request.created_at + make_interval(days => coalesce(
      (select (s.value #>> '{}')::int from public.app_settings s where s.key = 'mediscope_default_deadline_days'),
      30)));
$$;

revoke all on function public.erp_mediscope_deadline(public.mediscope_requests) from public, anon, authenticated;

create or replace function public.erp_open_mediscope()
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_facility uuid := public.erp_my_facility();
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can read this.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'code', r.code,
        'product', r.product,
        'is_custom_product', r.is_custom_product,
        'comment', r.comment,
        'image_url', r.image_url,
        'created_at', r.created_at,
        'deadline', public.erp_mediscope_deadline(r),
        'response_count', r.response_count,
        'requester', jsonb_build_object('facility_id', f.id, 'name', f.name, 'phone', f.phone,
                                        'address', f.address, 'region', f.region),
        'my_response', (
          select jsonb_build_object('id', x.id, 'availability', x.availability,
                                    'facility_where_available', x.facility_where_available,
                                    'cost', x.cost, 'currency', x.currency, 'comment', x.comment,
                                    'created_at', x.created_at)
            from public.mediscope_responses x
           where x.request_id = r.id and x.vendor_facility_id = v_facility and not x.is_removed
           order by x.created_at desc limit 1))
        order by public.erp_mediscope_deadline(r))
      from public.mediscope_requests r join public.facilities f on f.id = r.facility_id
     where r.status = 'published'
       and r.is_active
       and r.deleted_at is null and not r.is_removed
       and r.facility_id <> v_facility
       and public.erp_mediscope_deadline(r) > now()
       and public.can_view_mediscope(r.id)), '[]'::jsonb);
end;
$$;

revoke all on function public.erp_open_mediscope() from public, anon;
grant execute on function public.erp_open_mediscope() to authenticated;

create or replace function public.erp_submit_mediscope_response(p_request_id uuid, p_response jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_request public.mediscope_requests%rowtype;
  v_response_id uuid;
  v_replaced boolean := false;
  v_availability text := coalesce(nullif(p_response->>'availability', ''), 'full');
  v_where text := nullif(trim(p_response->>'facility_where_available'), '');
  v_cost numeric := round(coalesce(nullif(p_response->>'cost', '')::numeric, 0), 2);
  v_currency text := coalesce(nullif(trim(p_response->>'currency'), ''), 'GHS');
  v_comment text := nullif(trim(concat_ws(E'\n', nullif(trim(p_response->>'comment'), ''),
                       'Sent from ERPNext' || coalesce(' by ' || nullif(trim(p_response->>'via_user'), ''), ''))), '');
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can respond.';
  end if;

  select * into v_request from public.mediscope_requests where id = p_request_id for update;
  if v_request.id is null or v_request.deleted_at is not null or v_request.is_removed then
    raise exception 'This MediScope request is no longer available.';
  end if;
  if v_request.facility_id = v_facility then
    raise exception 'A facility can''t respond to its own request.';
  end if;
  if v_request.status <> 'published' or not v_request.is_active then
    raise exception 'This MediScope request is closed (%).', v_request.status;
  end if;
  if public.erp_mediscope_deadline(v_request) <= now() then
    raise exception 'This MediScope request has passed its deadline (%).',
      to_char(public.erp_mediscope_deadline(v_request), 'DD Mon YYYY HH24:MI');
  end if;
  if not public.can_view_mediscope(p_request_id) then
    raise exception 'This MediScope request isn''t open to your facility.';
  end if;
  if v_availability not in ('full', 'partial') then
    raise exception 'Availability is full or partial.';
  end if;
  if v_where is null then
    raise exception 'Say where it''s available.';
  end if;
  if v_cost <= 0 then
    raise exception 'Give a cost above 0.';
  end if;

  select id into v_response_id from public.mediscope_responses
   where request_id = p_request_id and vendor_facility_id = v_facility and not is_removed
   order by created_at desc limit 1;

  if v_response_id is not null then
    v_replaced := true;
    update public.mediscope_responses
       set availability = v_availability::mediscope_availability,
           facility_where_available = v_where,
           cost = v_cost,
           currency = v_currency,
           comment = v_comment
     where id = v_response_id;
  else
    insert into public.mediscope_responses (request_id, vendor_facility_id, availability,
        facility_where_available, cost, currency, comment, created_by)
    values (p_request_id, v_facility, v_availability::mediscope_availability, v_where, v_cost,
        v_currency, v_comment, auth.uid())
    returning id into v_response_id;
    update public.mediscope_requests set response_count = response_count + 1 where id = p_request_id;
  end if;

  return jsonb_build_object('response_id', v_response_id, 'replaced', v_replaced);
end;
$$;

revoke all on function public.erp_submit_mediscope_response(uuid, jsonb) from public, anon;
grant execute on function public.erp_submit_mediscope_response(uuid, jsonb) to authenticated;
