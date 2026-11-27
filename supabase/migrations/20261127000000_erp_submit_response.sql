-- ============================================================================
-- Quote an RxRFQ from the facility's ERP (ERPNext connector)
-- ============================================================================
-- erp_submit_response(): the connector sends a submitted ERPNext Quotation
-- as this facility's response, in the RFQ's own units and currency. One
-- call, all or nothing. While the RFQ is open (published, before the
-- deadline, not awarded) sending again REPLACES the facility's response
-- (an amended Quotation); after that it's refused, as in the app.

create or replace function public.erp_submit_response(p_rfq_id uuid, p_response jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_rfq public.rxrfqs%rowtype;
  v_response_id uuid;
  v_replaced boolean := false;
  v_item jsonb;
  v_cost jsonb;
  v_rfq_item public.rxrfq_items%rowtype;
  v_items numeric := 0;
  v_required numeric := 0;
  v_optional numeric := 0;
  v_amount numeric;
  v_lines integer := 0;
  v_valid timestamptz := (p_response->>'quote_valid_until')::timestamptz;
  v_delivery timestamptz := (p_response->>'estimated_delivery_date')::timestamptz;
  v_choices jsonb := '[]'::jsonb;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can send a quote.';
  end if;

  select * into v_rfq from public.rxrfqs where id = p_rfq_id for update;
  if v_rfq.id is null or v_rfq.deleted_at is not null or v_rfq.is_banned or v_rfq.is_removed then
    raise exception 'This RFQ is no longer available.';
  end if;
  if v_rfq.facility_id = v_facility then
    raise exception 'A facility can''t quote its own RFQ.';
  end if;
  if v_rfq.status = 'awarded' then
    raise exception 'This RFQ has already been awarded; quotes can''t change now.';
  end if;
  if v_rfq.status <> 'published' or v_rfq.submission_deadline <= now() then
    raise exception 'This RFQ is closed for quotes (deadline %).', to_char(v_rfq.submission_deadline, 'DD Mon YYYY HH24:MI');
  end if;
  if not public.can_view_rxrfq(p_rfq_id) then
    raise exception 'This RFQ isn''t open to your facility.';
  end if;
  if coalesce(p_response->>'currency', '') <> v_rfq.currency then
    raise exception 'Quote in % (the RFQ''s currency), not %.', v_rfq.currency, coalesce(p_response->>'currency', 'none');
  end if;
  if v_valid is null or v_valid <= now() then
    raise exception 'Set a "valid until" date in the future.';
  end if;
  if v_delivery is null then
    raise exception 'Set a delivery date.';
  end if;
  if jsonb_array_length(coalesce(p_response->'items', '[]'::jsonb)) = 0 then
    raise exception 'Quote at least one line.';
  end if;

  -- An earlier response from this facility: replace it (keeps its id, so
  -- the requester sees one response that changed, not two).
  select id into v_response_id from public.rxrfq_responses
   where rxrfq_id = p_rfq_id and vendor_facility_id = v_facility and not is_removed
   order by created_at desc limit 1;

  if v_response_id is not null then
    v_replaced := true;
    delete from public.rxrfq_response_items where response_id = v_response_id;
    delete from public.rxrfq_additional_costs where response_id = v_response_id;
  else
    insert into public.rxrfq_responses (rxrfq_id, vendor_facility_id, status, quote_valid_until,
        estimated_delivery_date, currency, created_by)
    values (p_rfq_id, v_facility, 'submitted', v_valid, v_delivery, v_rfq.currency, auth.uid())
    returning id into v_response_id;
  end if;

  for v_item in select * from jsonb_array_elements(p_response->'items') loop
    select * into v_rfq_item from public.rxrfq_items
     where id = (v_item->>'rfq_item_id')::uuid and rxrfq_id = p_rfq_id;
    if v_rfq_item.id is null then
      raise exception 'A line doesn''t belong to this RFQ.';
    end if;
    if coalesce((v_item->>'quantity')::numeric, 0) <= 0 or coalesce((v_item->>'rate')::numeric, 0) <= 0 then
      raise exception 'Every quoted line needs a quantity and a rate above 0.';
    end if;
    v_amount := round((v_item->>'quantity')::numeric * (v_item->>'rate')::numeric, 2);
    insert into public.rxrfq_response_items (response_id, rfq_item_id, product_id, quantity, rate, amount,
        offered_alternative, alternative_product_details, comment,
        facility_item_code, facility_item_name, units_per_pack, match_confidence)
    values (v_response_id, v_rfq_item.id, v_rfq_item.product_id,
        (v_item->>'quantity')::numeric, (v_item->>'rate')::numeric, v_amount,
        coalesce((v_item->>'offered_alternative')::boolean, false),
        nullif(trim(v_item->>'alternative_product_details'), ''),
        nullif(trim(v_item->>'comment'), ''),
        nullif(trim(v_item->>'facility_item_code'), ''),
        nullif(trim(v_item->>'facility_item_name'), ''),
        nullif(v_item->>'units_per_pack', '')::numeric,
        100);
    v_items := v_items + v_amount;
    v_lines := v_lines + 1;
    if nullif(trim(v_item->>'facility_item_code'), '') is not null then
      v_choices := v_choices || jsonb_build_object('product_id', v_rfq_item.product_id, 'item_key', trim(v_item->>'facility_item_code'));
    end if;
  end loop;

  for v_cost in select * from jsonb_array_elements(coalesce(p_response->'costs', '[]'::jsonb)) loop
    if coalesce((v_cost->>'amount')::numeric, 0) = 0 then
      continue;
    end if;
    insert into public.rxrfq_additional_costs (response_id, cost_type, description, amount, is_required)
    values (v_response_id,
        coalesce(nullif(v_cost->>'cost_type', ''), 'other')::rxrfq_additional_cost_type,
        coalesce(nullif(trim(v_cost->>'description'), ''), 'Charge'),
        round((v_cost->>'amount')::numeric, 2),
        coalesce((v_cost->>'is_required')::boolean, true));
    if coalesce((v_cost->>'is_required')::boolean, true) then
      v_required := v_required + round((v_cost->>'amount')::numeric, 2);
    else
      v_optional := v_optional + round((v_cost->>'amount')::numeric, 2);
    end if;
  end loop;

  update public.rxrfq_responses
     set status = 'submitted',
         quote_valid_until = v_valid,
         estimated_delivery_date = v_delivery,
         incoterms = coalesce(p_response->>'incoterms', ''),
         payment_terms = coalesce(p_response->>'payment_terms', ''),
         vendor_comment = nullif(trim(concat_ws(E'\n', nullif(trim(p_response->>'vendor_comment'), ''),
                                                'Sent from ERPNext' || coalesce(' by ' || nullif(trim(p_response->>'via_user'), ''), ''))), ''),
         submitted_at = now(),
         total_items_amount = v_items,
         total_required_costs = v_required,
         total_optional_costs = v_optional,
         grand_total = v_items + v_required + v_optional
   where id = v_response_id;

  if not v_replaced then
    update public.rxrfqs set response_count = response_count + 1 where id = p_rfq_id;
  end if;

  perform public.record_quote_choices(v_facility, v_choices);

  return jsonb_build_object('response_id', v_response_id, 'replaced', v_replaced, 'lines', v_lines,
                            'grand_total', v_items + v_required + v_optional);
end;
$$;

revoke all on function public.erp_submit_response(uuid, jsonb) from public, anon;
grant execute on function public.erp_submit_response(uuid, jsonb) to authenticated;

-- The open-RFQ feed now tells the ERP whether its facility already quoted.
create or replace function public.erp_open_rfqs()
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
    select jsonb_agg(public.erp_rfq_json(r.id) || jsonb_build_object(
             'my_response_id', (select s.id from public.rxrfq_responses s
                                 where s.rxrfq_id = r.id and s.vendor_facility_id = v_facility and not s.is_removed
                                 order by s.created_at desc limit 1))
           order by r.submission_deadline)
      from public.rxrfqs r
     where r.status = 'published'
       and r.submission_deadline > now()
       and r.facility_id <> v_facility
       and r.deleted_at is null and not r.is_banned and not r.is_removed
       and public.can_view_rxrfq(r.id)), '[]'::jsonb);
end;
$$;
