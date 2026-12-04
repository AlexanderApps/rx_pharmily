-- ============================================================================
-- MediScope from a facility's ERP, part 2: asking
-- ============================================================================
-- erp_create_mediscope(): the connector publishes a request for its own
-- facility. It's made as a draft and then published, so notify-dispatch
-- broadcasts it exactly as it does a request published in the app.
-- erp_my_mediscope(): those requests (by id) with their responses.
-- erp_mediscope_action(): fulfilled (with the response chosen), closed or
-- cancelled, as the app's owner actions.

create or replace function public.erp_create_mediscope(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_region text;
  v_product text := nullif(trim(p_request->>'product'), '');
  v_deadline timestamptz := nullif(p_request->>'deadline', '')::timestamptz;
  v_scope text := coalesce(nullif(p_request->>'visibility', ''), 'All');
  v_id uuid := gen_random_uuid();
  v_code text;
  v_row public.mediscope_requests%rowtype;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can ask on MediScope.';
  end if;
  if v_product is null then
    raise exception 'Say what you''re looking for.';
  end if;
  if v_deadline is not null and v_deadline <= now() then
    raise exception 'The deadline must be in the future.';
  end if;
  if v_scope not in ('All', 'Region') then
    raise exception 'Visibility is All or Region.';
  end if;
  select region into v_region from public.facilities where id = v_facility;
  if v_scope = 'Region' and nullif(v_region, '') is null then
    raise exception 'Your facility has no region on RxPharmily: ask everyone instead.';
  end if;

  -- the app's code shape: MS-<year>-<8 characters>
  loop
    v_code := 'MS-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.mediscope_requests where code = v_code);
  end loop;

  insert into public.mediscope_requests (id, code, facility_id, product, is_custom_product, comment, status,
      is_active, visibility_scope, submission_deadline, created_by)
  values (v_id, v_code, v_facility, left(v_product, 200),
      not exists (select 1 from public.products p where lower(p.name) = lower(v_product)),
      nullif(trim(concat_ws(E'\n', nullif(trim(p_request->>'comment'), ''),
             'Sent from ERPNext' || coalesce(' by ' || nullif(trim(p_request->>'via_user'), ''), ''))), ''),
      'draft', true,
      (case when v_scope = 'Region' then 'Restricted' else 'All' end)::rxrfq_visibility_scope,
      v_deadline, auth.uid());

  if v_scope = 'Region' then
    insert into public.mediscope_visibility_rules (request_id, rule_type, region)
    values (v_id, 'Region', v_region);
  end if;

  update public.mediscope_requests set status = 'published', published_at = now()
   where id = v_id
  returning * into v_row;

  return jsonb_build_object('id', v_row.id, 'code', v_row.code, 'deadline', public.erp_mediscope_deadline(v_row));
end;
$$;

revoke all on function public.erp_create_mediscope(jsonb) from public, anon;
grant execute on function public.erp_create_mediscope(jsonb) to authenticated;

create or replace function public.erp_my_mediscope(p_ids uuid[])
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
        'status', case when r.status = 'published' and public.erp_mediscope_deadline(r) <= now()
                       then 'expired' else r.status::text end,
        'is_removed', r.is_removed or r.deleted_at is not null,
        'deadline', public.erp_mediscope_deadline(r),
        'fulfilled_response_id', r.fulfilled_response_id,
        'responses', coalesce((
          select jsonb_agg(jsonb_build_object(
              'id', x.id, 'availability', x.availability, 'facility_where_available', x.facility_where_available,
              'cost', x.cost, 'currency', x.currency, 'comment', x.comment, 'created_at', x.created_at,
              'facility', jsonb_build_object('id', f.id, 'name', f.name, 'phone', f.phone,
                                             'address', f.address, 'region', f.region))
              order by x.created_at)
            from public.mediscope_responses x join public.facilities f on f.id = x.vendor_facility_id
           where x.request_id = r.id and not x.is_removed), '[]'::jsonb)))
      from public.mediscope_requests r
     where r.id = any(p_ids) and r.facility_id = v_facility), '[]'::jsonb);
end;
$$;

revoke all on function public.erp_my_mediscope(uuid[]) from public, anon;
grant execute on function public.erp_my_mediscope(uuid[]) to authenticated;

create or replace function public.erp_mediscope_action(p_request_id uuid, p_action text, p_response_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_request public.mediscope_requests%rowtype;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can do this.';
  end if;
  select * into v_request from public.mediscope_requests where id = p_request_id for update;
  if v_request.id is null or v_request.facility_id <> v_facility then
    raise exception 'That isn''t one of your facility''s MediScope requests.';
  end if;
  if v_request.status not in ('published', 'expired') then
    raise exception 'This request is already %.', v_request.status;
  end if;

  if p_action = 'fulfil' then
    if not exists (select 1 from public.mediscope_responses
                    where id = p_response_id and request_id = p_request_id and not is_removed) then
      raise exception 'Pick one of this request''s responses.';
    end if;
    update public.mediscope_requests set status = 'fulfilled', fulfilled_response_id = p_response_id
     where id = p_request_id;
  elsif p_action = 'close' then
    update public.mediscope_requests set status = 'closed' where id = p_request_id;
  elsif p_action = 'cancel' then
    update public.mediscope_requests set status = 'cancelled' where id = p_request_id;
  else
    raise exception 'Unknown action %.', p_action;
  end if;
  return jsonb_build_object('id', p_request_id, 'status',
    (select status from public.mediscope_requests where id = p_request_id));
end;
$$;

revoke all on function public.erp_mediscope_action(uuid, text, uuid) from public, anon;
grant execute on function public.erp_mediscope_action(uuid, text, uuid) to authenticated;
