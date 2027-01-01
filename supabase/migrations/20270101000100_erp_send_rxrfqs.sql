-- ============================================================================
-- RxRFQs from a facility's ERP (the buying side)
-- ============================================================================
-- A pharmacy makes a Request for Quotation in ERPNext and publishes it here as
-- an RxRFQ. Other facilities answer it in the app as usual; the ERP reads the
-- answers, and awards, closes, cancels or extends from its side.
--
--   erp_suggest_products(lines)   candidate products for each ERP line
--   erp_create_rfq(rfq)           publishes an RxRFQ for the connector's facility
--   erp_request_formulary(req)    asks for products the catalogue doesn't have
--   erp_formulary_status(ids)     how those requests were decided
--   erp_my_rfqs(ids)              those RxRFQs with their submitted responses
--   erp_rfq_action(...)           close, cancel, extend or award, as the app does
--
-- Every function is security definer, works only for the connector's own
-- facility (erp_my_facility()), and is granted to authenticated only, like the
-- other erp_* functions. Reading never changes anything.

-- The ERP's own name for the RFQ, so sending again after a dropped connection
-- finds the RxRFQ already made instead of publishing a second one. A cancelled
-- one no longer counts: the ERP can send the same RFQ again after cancelling.
alter table public.rxrfqs add column if not exists source_ref text;

create unique index if not exists rxrfqs_facility_source_ref_idx
  on public.rxrfqs (facility_id, source_ref)
  where source_ref is not null and status <> 'cancelled' and deleted_at is null;

-- ----------------------------------------------------------------------------
-- Matching ERP lines to catalogue products
-- ----------------------------------------------------------------------------

-- The strength and form in a product name, the way product_matching_fields
-- filled them in: "Amoxicillin 500 mg Capsules" -> '500mg', 'Capsule'.
create or replace function public.erp_strength_of(p_text text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(
           substring(p_text from '(?i)(\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%)(?:\s*/\s*\d*(?:\.\d+)?\s*(?:ml|g))?)'),
           '\s+', '', 'g'));
$$;

create or replace function public.erp_form_of(p_text text)
returns text
language sql
immutable
as $$
  select case
    when p_text ~* '\m(tab|tabs|tablet|tablets|caplet|caplets)\M' then 'Tablet'
    when p_text ~* '\m(cap|caps|capsule|capsules)\M' then 'Capsule'
    when p_text ~* '\m(syr|syrup|suspension|susp|elixir)\M' then 'Syrup'
    when p_text ~* '\m(inj|injection|vial|ampoule|amp)\M' then 'Injection'
    when p_text ~* '\m(cream|crm)\M' then 'Cream'
    when p_text ~* '\m(ointment|oint)\M' then 'Ointment'
    when p_text ~* '\m(drop|drops)\M' then 'Drops'
    when p_text ~* '\m(inhaler|puff)\M' then 'Inhaler'
    when p_text ~* '\m(supp|suppository|suppositories)\M' then 'Suppository'
  end;
$$;

-- p_lines: [{key, item_code?, name, generic_name?, strength?, dosage_form?, atc_code?}]
-- Returns [{key, candidates: [{id, name, generic_name, strength, dosage_form,
-- atc_code, default_unit, pack_size, confidence 0-100, why: [...]}]}], the best
-- first, up to 5 a line. A product chosen before for the same item code (the
-- facility's remembered choices, facility_quote_choices) comes first.
create or replace function public.erp_suggest_products(p_lines jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_line jsonb;
  v_out jsonb := '[]'::jsonb;
  v_name text; v_gen text; v_str text; v_form text; v_atc text; v_key text; v_tok text;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can match products.';
  end if;
  if jsonb_typeof(coalesce(p_lines, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_lines, '[]'::jsonb)) > 500 then
    raise exception 'Send up to 500 lines as a list.';
  end if;

  for v_line in select * from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) loop
    v_name := nullif(trim(v_line->>'name'), '');
    v_gen  := lower(nullif(trim(v_line->>'generic_name'), ''));
    v_str  := coalesce(lower(regexp_replace(nullif(trim(v_line->>'strength'), ''), '\s+', '', 'g')), public.erp_strength_of(v_name));
    v_form := coalesce(nullif(trim(v_line->>'dosage_form'), ''), public.erp_form_of(v_name));
    v_atc  := upper(nullif(trim(v_line->>'atc_code'), ''));
    v_key  := left(coalesce(nullif(trim(v_line->>'item_code'), ''), v_name, ''), 300);
    -- the name's first word of 3 or more letters, for a loose name match
    v_tok  := lower(substring(coalesce(v_name, '') from '([[:alpha:]]{3,})'));

    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'key', v_line->'key',
      'candidates', coalesce((
        select jsonb_agg(c.j order by c.score desc, c.name)
          from (
            select s.name, least(100, greatest(0, s.score)) as score,
                   jsonb_build_object(
                     'id', s.id, 'name', s.name, 'generic_name', s.generic_name, 'strength', s.strength,
                     'dosage_form', s.dosage_form, 'atc_code', s.atc_code, 'default_unit', s.default_unit,
                     'pack_size', s.pack_size, 'confidence', least(100, greatest(0, s.score)),
                     'why', to_jsonb(array_remove(s.why, null))) as j
              from (
                select p.*,
                       case when q.product_id is not null then 100
                         else (case when v_name is not null and lower(p.name) = lower(v_name) then 90 else 0 end)
                            + (case when v_atc is not null and upper(p.atc_code) = v_atc then 35 else 0 end)
                            + (case when v_gen is not null and lower(p.generic_name) = v_gen then 30
                                    when v_gen is not null and lower(p.name) like '%' || v_gen || '%' then 15 else 0 end)
                            + (case when v_str is not null and coalesce(p.strength, public.erp_strength_of(p.name)) = v_str then 20
                                    when v_str is not null and coalesce(p.strength, public.erp_strength_of(p.name)) is not null then -25 else 0 end)
                            + (case when v_form is not null and lower(coalesce(p.dosage_form, public.erp_form_of(p.name))) = lower(v_form) then 10
                                    when v_form is not null and coalesce(p.dosage_form, public.erp_form_of(p.name)) is not null then -15 else 0 end)
                            + (case when v_tok is not null and lower(p.name) like '%' || v_tok || '%' then 15 else 0 end)
                       end as score,
                       array[
                         case when q.product_id is not null then 'chosen before' end,
                         case when v_name is not null and lower(p.name) = lower(v_name) then 'same name' end,
                         case when v_atc is not null and upper(p.atc_code) = v_atc then 'same ATC code' end,
                         case when v_gen is not null and lower(p.generic_name) = v_gen then 'same generic name' end,
                         case when v_str is not null and coalesce(p.strength, public.erp_strength_of(p.name)) = v_str then 'same strength'
                              when v_str is not null and coalesce(p.strength, public.erp_strength_of(p.name)) is not null then 'different strength' end,
                         case when v_form is not null and lower(coalesce(p.dosage_form, public.erp_form_of(p.name))) = lower(v_form) then 'same form'
                              when v_form is not null and coalesce(p.dosage_form, public.erp_form_of(p.name)) is not null then 'different form' end
                       ] as why
                  from public.products p
                  left join public.facility_quote_choices q
                    on q.facility_id = v_facility and q.product_id = p.id and q.item_key = v_key
                 where p.deleted_at is null
                   and (q.product_id is not null
                        or (v_atc is not null and upper(p.atc_code) = v_atc)
                        or (v_gen is not null and (lower(p.generic_name) = v_gen or lower(p.name) like '%' || v_gen || '%'))
                        or (v_tok is not null and lower(p.name) like '%' || v_tok || '%'))
              ) s
             where s.score > 0
             order by s.score desc, s.name
             limit 5
          ) c), '[]'::jsonb)));
  end loop;
  return v_out;
end;
$$;

revoke all on function public.erp_suggest_products(jsonb) from public, anon;
grant execute on function public.erp_suggest_products(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- Publishing
-- ----------------------------------------------------------------------------

-- p_rfq: {source_ref, description?, comment?, via_user?, terms?, incoterms?,
--   currency?, deadline, delivery_date, min_shelf_life_months?, strict_min_shelf_life?,
--   categories?, visibility?: {scope: All | Region | Facility Type | Facilities,
--   facility_types?: [...], facility_ids?: [...]},
--   items: [{product_id, quantity, uom?, allow_alternatives?, comment?}]}
-- Made as a draft and then published, so notify-dispatch announces it exactly
-- as it does one published in the app. Returns item_ids: the new lines' ids in the
-- order sent. Sending the same source_ref again returns the RxRFQ already made
-- ("existing": true, with its items) and changes nothing.
create or replace function public.erp_create_rfq(p_rfq jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_ref text := left(nullif(trim(p_rfq->>'source_ref'), ''), 140);
  v_deadline timestamptz := nullif(p_rfq->>'deadline', '')::timestamptz;
  v_delivery timestamptz := nullif(p_rfq->>'delivery_date', '')::timestamptz;
  v_vis jsonb := coalesce(p_rfq->'visibility', '{}'::jsonb);
  v_scope text := coalesce(nullif(v_vis->>'scope', ''), 'All');
  v_items jsonb := coalesce(p_rfq->'items', '[]'::jsonb);
  v_region text;
  v_existing public.rxrfqs%rowtype;
  v_row public.rxrfqs%rowtype;
  v_id uuid := gen_random_uuid();
  v_code text;
  v_bad text;
  v_categories text[];
  v_item_ids jsonb;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can publish an RxRFQ.';
  end if;
  if v_ref is null then
    raise exception 'Say which ERP request this is (source_ref).';
  end if;

  select * into v_existing from public.rxrfqs
   where facility_id = v_facility and source_ref = v_ref and status <> 'cancelled' and deleted_at is null;
  if v_existing.id is not null then
    return jsonb_build_object('id', v_existing.id, 'code', v_existing.code, 'status', v_existing.status,
                              'deadline', v_existing.submission_deadline, 'existing', true,
                              'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'product_id', i.product_id,
                                                  'quantity', i.quantity)) from public.rxrfq_items i
                                                 where i.rxrfq_id = v_existing.id), '[]'::jsonb));
  end if;

  if v_deadline is null or v_deadline <= now() then
    raise exception 'The deadline must be in the future.';
  end if;
  if v_delivery is null or v_delivery <= v_deadline then
    raise exception 'The delivery date must come after the deadline.';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'Add at least one product.';
  end if;
  if jsonb_array_length(v_items) > 500 then
    raise exception 'An RxRFQ takes up to 500 products.';
  end if;
  select coalesce(string_agg(coalesce(e->>'product_id', '(none)'), ', '), '') into v_bad
    from jsonb_array_elements(v_items) e
   where e->>'product_id' is null
      or not exists (select 1 from public.products p
                      where p.id::text = e->>'product_id' and p.deleted_at is null);
  if v_bad <> '' then
    raise exception 'These aren''t products in the catalogue: %.', v_bad;
  end if;
  if exists (select 1 from jsonb_array_elements(v_items) e
              where coalesce(nullif(e->>'quantity', '')::numeric, 0) <= 0) then
    raise exception 'Every quantity must be more than zero.';
  end if;

  select region into v_region from public.facilities where id = v_facility;
  if v_scope not in ('All', 'Region', 'Facility Type', 'Facilities') then
    raise exception 'Visibility is All, Region, Facility Type or Facilities.';
  end if;
  if v_scope = 'Region' and nullif(v_region, '') is null then
    raise exception 'Your facility has no region on RxPharmily: ask everyone instead.';
  end if;
  if v_scope = 'Facility Type' then
    if jsonb_array_length(coalesce(v_vis->'facility_types', '[]'::jsonb)) = 0 then
      raise exception 'Choose at least one type of facility.';
    end if;
    select string_agg(t, ', ') into v_bad
      from jsonb_array_elements_text(v_vis->'facility_types') t
     where not exists (select 1 from public.facility_types ft where ft.name = t);
    if v_bad is not null then
      raise exception 'Not a type of facility here: %.', v_bad;
    end if;
  end if;
  if v_scope = 'Facilities' then
    if jsonb_array_length(coalesce(v_vis->'facility_ids', '[]'::jsonb)) = 0 then
      raise exception 'Choose at least one facility to invite.';
    end if;
    select string_agg(t, ', ') into v_bad
      from jsonb_array_elements_text(v_vis->'facility_ids') t
     where t = v_facility::text
        or not exists (select 1 from public.facilities f where f.id::text = t and f.deleted_at is null);
    if v_bad is not null then
      raise exception 'These can''t be invited: %.', v_bad;
    end if;
  end if;

  -- categories as sent; otherwise those of its products that are RxRFQ categories
  select coalesce(array_agg(distinct c), '{}') into v_categories
    from (select jsonb_array_elements_text(coalesce(p_rfq->'categories', '[]'::jsonb)) c) x
   where exists (select 1 from public.rxrfq_categories rc where rc.name = x.c);
  if cardinality(v_categories) = 0 then
    select coalesce(array_agg(distinct p.category), '{}') into v_categories
      from jsonb_array_elements(v_items) e
      join public.products p on p.id::text = e->>'product_id'
     where exists (select 1 from public.rxrfq_categories rc where rc.name = p.category);
  end if;

  -- the app's code shape: RFQ-<milliseconds>
  loop
    v_code := 'RFQ-' || (extract(epoch from clock_timestamp()) * 1000)::bigint;
    exit when not exists (select 1 from public.rxrfqs where code = v_code);
    perform pg_sleep(0.002);
  end loop;

  insert into public.rxrfqs (id, code, facility_id, description, categories, terms_of_service, incoterms,
      currency, submission_deadline, min_shelf_life_months, strict_min_shelf_life, delivery_date, comment,
      status, visibility_scope, created_by, product_count, source_ref)
  values (v_id, v_code, v_facility,
      left(coalesce(nullif(trim(p_rfq->>'description'), ''), 'Request ' || v_ref), 500),
      v_categories,
      coalesce(p_rfq->>'terms', ''),
      coalesce(p_rfq->>'incoterms', ''),
      coalesce(nullif(upper(trim(p_rfq->>'currency')), ''), 'GHS'),
      v_deadline,
      greatest(0, coalesce(nullif(p_rfq->>'min_shelf_life_months', '')::integer, 0)),
      coalesce((p_rfq->>'strict_min_shelf_life')::boolean, false),
      v_delivery,
      trim(concat_ws(E'\n', nullif(trim(p_rfq->>'comment'), ''),
           'Sent from ERPNext' || coalesce(' by ' || nullif(trim(p_rfq->>'via_user'), ''), ''))),
      'draft',
      (case when v_scope = 'All' then 'All' else 'Restricted' end)::rxrfq_visibility_scope,
      auth.uid(), jsonb_array_length(v_items), v_ref);

  -- the ids are chosen here, in the order sent, so the ERP learns which line became which
  select coalesce(jsonb_agg(gen_random_uuid() order by n), '[]'::jsonb) into v_item_ids
    from jsonb_array_elements(v_items) with ordinality t(e, n);
  insert into public.rxrfq_items (id, rxrfq_id, product_id, quantity, uom, allow_alternatives, comment)
  select (v_item_ids->>(n - 1)::int)::uuid, v_id, p.id, (e->>'quantity')::numeric,
         coalesce(nullif(trim(e->>'uom'), ''), nullif(p.default_unit, ''), 'Unit'),
         coalesce((e->>'allow_alternatives')::boolean, false),
         nullif(trim(e->>'comment'), '')
    from jsonb_array_elements(v_items) with ordinality t(e, n)
    join public.products p on p.id::text = e->>'product_id';

  if v_scope = 'Region' then
    insert into public.rxrfq_visibility_rules (rxrfq_id, rule_type, region) values (v_id, 'Region', v_region);
  elsif v_scope = 'Facility Type' then
    insert into public.rxrfq_visibility_rules (rxrfq_id, rule_type, facility_type)
    select distinct v_id, 'Facility Type'::rxrfq_visibility_rule_type, t
      from jsonb_array_elements_text(v_vis->'facility_types') t;
  elsif v_scope = 'Facilities' then
    insert into public.rxrfq_visibility_rules (rxrfq_id, rule_type, facility_id)
    select distinct v_id, 'Specific Facility'::rxrfq_visibility_rule_type, t::uuid
      from jsonb_array_elements_text(v_vis->'facility_ids') t;
  end if;

  update public.rxrfqs set status = 'published', published_at = now()
   where id = v_id
  returning * into v_row;

  -- items: the new lines' ids, in the order of p_rfq->'items'
  return jsonb_build_object('id', v_row.id, 'code', v_row.code, 'status', v_row.status,
                            'deadline', v_row.submission_deadline, 'existing', false, 'item_ids', v_item_ids);
end;
$$;

revoke all on function public.erp_create_rfq(jsonb) from public, anon;
grant execute on function public.erp_create_rfq(jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- Formulary requests for lines the catalogue doesn't have
-- ----------------------------------------------------------------------------

-- p_request: {source_ref?, via_user?, lines: [{key, product_name, default_unit?, category?, notes?}]}
-- One pending request per line, made by the connector, so the admins see which
-- facility asked. A pending request by this connector for the same name is
-- returned instead of a second one. Returns [{key, id, status, existing}].
create or replace function public.erp_request_formulary(p_request jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_line jsonb;
  v_name text;
  v_found public.formulary_requests%rowtype;
  v_id uuid;
  v_out jsonb := '[]'::jsonb;
  v_note text := 'From ERPNext'
    || coalesce(' RFQ ' || nullif(trim(p_request->>'source_ref'), ''), '')
    || coalesce(' by ' || nullif(trim(p_request->>'via_user'), ''), '');
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can ask for new products.';
  end if;
  if jsonb_typeof(coalesce(p_request->'lines', '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_request->'lines', '[]'::jsonb)) > 200 then
    raise exception 'Send up to 200 lines as a list.';
  end if;

  for v_line in select * from jsonb_array_elements(coalesce(p_request->'lines', '[]'::jsonb)) loop
    v_name := left(nullif(trim(v_line->>'product_name'), ''), 200);
    if v_name is null then
      raise exception 'Every line needs a product name.';
    end if;
    select * into v_found from public.formulary_requests
     where created_by = auth.uid() and status = 'pending' and lower(product_name) = lower(v_name)
     order by created_at limit 1;
    if v_found.id is not null then
      v_out := v_out || jsonb_build_array(jsonb_build_object('key', v_line->'key', 'id', v_found.id,
                                                             'status', v_found.status, 'existing', true));
      continue;
    end if;
    insert into public.formulary_requests (product_name, category, default_unit, notes, created_by)
    values (v_name, nullif(trim(v_line->>'category'), ''), nullif(trim(v_line->>'default_unit'), ''),
            trim(concat_ws(E'\n', nullif(trim(v_line->>'notes'), ''), v_note)), auth.uid())
    returning id into v_id;
    v_out := v_out || jsonb_build_array(jsonb_build_object('key', v_line->'key', 'id', v_id,
                                                           'status', 'pending', 'existing', false));
  end loop;
  return v_out;
end;
$$;

revoke all on function public.erp_request_formulary(jsonb) from public, anon;
grant execute on function public.erp_request_formulary(jsonb) to authenticated;

-- How the connector's requests were decided: [{id, status, review_comment,
-- reviewed_at, merged, product: {...} once there is one}].
create or replace function public.erp_formulary_status(p_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if public.erp_my_facility() is null then
    raise exception 'Only a facility''s ERP connector can read this.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'id', r.id, 'product_name', r.product_name, 'status', r.status,
        'review_comment', r.review_comment, 'reviewed_at', r.reviewed_at,
        'merged', r.merged_at is not null,
        'product', case when p.id is not null then jsonb_build_object(
            'id', p.id, 'name', p.name, 'generic_name', p.generic_name, 'strength', p.strength,
            'dosage_form', p.dosage_form, 'atc_code', p.atc_code, 'default_unit', p.default_unit) end)
        order by r.created_at)
      from public.formulary_requests r
      left join public.products p on p.id = r.resulting_product_id and p.deleted_at is null
     where r.id = any(p_ids) and r.created_by = auth.uid()), '[]'::jsonb);
end;
$$;

revoke all on function public.erp_formulary_status(uuid[]) from public, anon;
grant execute on function public.erp_formulary_status(uuid[]) to authenticated;

-- ----------------------------------------------------------------------------
-- Reading the facility's RxRFQs and their responses
-- ----------------------------------------------------------------------------

-- Submitted responses only (not drafts, not removed ones). A responder's
-- phone and email show when it shares them publicly or once it has won, as
-- the requester's do in erp_rfq_json.
create or replace function public.erp_my_rfqs(p_ids uuid[])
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
        'source_ref', r.source_ref,
        'status', case when r.status = 'published' and r.submission_deadline <= now()
                       then 'expired' else r.status::text end,
        'is_removed', r.is_removed or r.deleted_at is not null,
        'deadline', r.submission_deadline,
        'delivery_date', r.delivery_date,
        'awarded_response_id', r.awarded_vendor_id,
        'award_date', r.award_date,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object('id', i.id, 'product_id', i.product_id, 'product_name', p.name,
                                              'quantity', i.quantity, 'uom', i.uom,
                                              'allow_alternatives', i.allow_alternatives) order by p.name)
            from public.rxrfq_items i join public.products p on p.id = i.product_id
           where i.rxrfq_id = r.id), '[]'::jsonb),
        'responses', coalesce((
          select jsonb_agg(jsonb_build_object(
              'id', s.id, 'status', s.status, 'submitted_at', s.submitted_at,
              'quote_valid_until', s.quote_valid_until, 'estimated_delivery_date', s.estimated_delivery_date,
              'incoterms', s.incoterms, 'currency', s.currency, 'payment_terms', s.payment_terms,
              'comment', s.vendor_comment,
              'total_items_amount', s.total_items_amount, 'total_required_costs', s.total_required_costs,
              'total_optional_costs', s.total_optional_costs, 'grand_total', s.grand_total,
              'facility', jsonb_build_object('id', f.id, 'name', f.name, 'address', f.address, 'region', f.region,
                  'email', case when f.public_show_email or r.awarded_vendor_id = s.id then f.email end,
                  'phone', case when f.public_show_phone or r.awarded_vendor_id = s.id then f.phone end),
              'lines', coalesce((
                select jsonb_agg(jsonb_build_object(
                    'id', x.id, 'rfq_item_id', x.rfq_item_id, 'product_id', x.product_id, 'quantity', x.quantity,
                    'rate', x.rate, 'amount', x.amount, 'offered_alternative', x.offered_alternative,
                    'alternative_product_details', x.alternative_product_details, 'comment', x.comment,
                    'units_per_pack', x.units_per_pack))
                  from public.rxrfq_response_items x where x.response_id = s.id), '[]'::jsonb),
              'costs', coalesce((
                select jsonb_agg(jsonb_build_object('type', c.cost_type, 'description', c.description,
                                                    'amount', c.amount, 'required', c.is_required))
                  from public.rxrfq_additional_costs c where c.response_id = s.id), '[]'::jsonb))
              order by s.submitted_at)
            from public.rxrfq_responses s join public.facilities f on f.id = s.vendor_facility_id
           where s.rxrfq_id = r.id and s.submitted_at is not null and not coalesce(s.is_removed, false)),
          '[]'::jsonb)))
      from public.rxrfqs r
     where r.id = any(p_ids) and r.facility_id = v_facility), '[]'::jsonb);
end;
$$;

revoke all on function public.erp_my_rfqs(uuid[]) from public, anon;
grant execute on function public.erp_my_rfqs(uuid[]) to authenticated;

-- ----------------------------------------------------------------------------
-- Close, cancel, extend, award
-- ----------------------------------------------------------------------------

-- The app's owner actions, with the app's rules:
--   close   published or expired -> closed
--   cancel  anything not yet awarded or cancelled -> cancelled
--   extend  a new deadline (in the future, before delivery); opens an expired
--           or closed one again, as the app does
--   award   one submitted response; the request becomes awarded, that response
--           accepted, the other submitted ones rejected. notify-dispatch tells
--           the winner, as it does for an award made in the app.
create or replace function public.erp_rfq_action(p_rfq_id uuid, p_action text, p_response_id uuid default null,
                                                 p_deadline timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_rfq public.rxrfqs%rowtype;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can do this.';
  end if;
  select * into v_rfq from public.rxrfqs where id = p_rfq_id for update;
  if v_rfq.id is null or v_rfq.facility_id <> v_facility or v_rfq.deleted_at is not null then
    raise exception 'That isn''t one of your facility''s RxRFQs.';
  end if;
  if v_rfq.is_removed then
    raise exception 'This RxRFQ was removed by RxPharmily''s admins.';
  end if;

  if p_action = 'close' then
    if v_rfq.status not in ('published', 'expired') then
      raise exception 'This RxRFQ is %, not open.', v_rfq.status;
    end if;
    update public.rxrfqs set status = 'closed' where id = p_rfq_id;
  elsif p_action = 'cancel' then
    if v_rfq.status in ('awarded', 'cancelled') then
      raise exception 'This RxRFQ is already %.', v_rfq.status;
    end if;
    update public.rxrfqs set status = 'cancelled' where id = p_rfq_id;
  elsif p_action = 'extend' then
    if v_rfq.status not in ('published', 'expired', 'closed') then
      raise exception 'This RxRFQ is %; only an open, expired or closed one can be extended.', v_rfq.status;
    end if;
    if p_deadline is null or p_deadline <= now() then
      raise exception 'The new deadline must be in the future.';
    end if;
    if p_deadline >= v_rfq.delivery_date then
      raise exception 'The new deadline must come before the delivery date.';
    end if;
    update public.rxrfqs set submission_deadline = p_deadline, status = 'published' where id = p_rfq_id;
  elsif p_action = 'award' then
    if v_rfq.status not in ('published', 'expired', 'closed') then
      raise exception 'This RxRFQ is already %.', v_rfq.status;
    end if;
    if not exists (select 1 from public.rxrfq_responses
                    where id = p_response_id and rxrfq_id = p_rfq_id
                      and submitted_at is not null and not coalesce(is_removed, false)) then
      raise exception 'Pick one of this RxRFQ''s submitted responses.';
    end if;
    update public.rxrfqs set status = 'awarded', awarded_vendor_id = p_response_id, award_date = now()
     where id = p_rfq_id;
    update public.rxrfq_responses set status = 'accepted' where id = p_response_id;
    update public.rxrfq_responses set status = 'rejected'
     where rxrfq_id = p_rfq_id and id <> p_response_id and submitted_at is not null;
  else
    raise exception 'Unknown action %.', p_action;
  end if;

  select * into v_rfq from public.rxrfqs where id = p_rfq_id;
  return jsonb_build_object('id', v_rfq.id, 'status', v_rfq.status, 'deadline', v_rfq.submission_deadline,
                            'awarded_response_id', v_rfq.awarded_vendor_id, 'award_date', v_rfq.award_date);
end;
$$;

revoke all on function public.erp_rfq_action(uuid, text, uuid, timestamptz) from public, anon;
grant execute on function public.erp_rfq_action(uuid, text, uuid, timestamptz) to authenticated;

-- ----------------------------------------------------------------------------
-- Lines added to an RxRFQ already published (a product RxPharmily added after
-- a formulary request), only while nobody has responded: a response always
-- answers the lines it saw.
-- p_items: [{product_id, quantity, uom?, allow_alternatives?, comment?}]
-- Returns {id, item_ids} with the new lines' ids in the order sent.
-- ----------------------------------------------------------------------------
create or replace function public.erp_add_rfq_items(p_rfq_id uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility uuid := public.erp_my_facility();
  v_rfq public.rxrfqs%rowtype;
  v_item_ids jsonb;
  v_bad text;
begin
  if v_facility is null then
    raise exception 'Only a facility''s ERP connector can do this.';
  end if;
  select * into v_rfq from public.rxrfqs where id = p_rfq_id for update;
  if v_rfq.id is null or v_rfq.facility_id <> v_facility or v_rfq.deleted_at is not null then
    raise exception 'That isn''t one of your facility''s RxRFQs.';
  end if;
  if v_rfq.is_removed then
    raise exception 'This RxRFQ was removed by RxPharmily''s admins.';
  end if;
  if v_rfq.status <> 'published' or v_rfq.submission_deadline <= now() then
    raise exception 'Lines can only be added to an open RxRFQ.';
  end if;
  if exists (select 1 from public.rxrfq_responses where rxrfq_id = p_rfq_id and submitted_at is not null
               and not coalesce(is_removed, false)) then
    raise exception 'A facility has already responded; send the new lines as a new RFQ.';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0
     or jsonb_array_length(p_items) > 200 then
    raise exception 'Send 1 to 200 lines as a list.';
  end if;
  select e->>'product_id' into v_bad
    from jsonb_array_elements(p_items) e
   where not exists (select 1 from public.products p where p.id::text = e->>'product_id' and p.deleted_at is null)
      or coalesce((e->>'quantity')::numeric, 0) <= 0
   limit 1;
  if found then
    raise exception 'Line % needs a product in the catalogue and a quantity above 0.', coalesce(v_bad, '?');
  end if;

  select coalesce(jsonb_agg(gen_random_uuid() order by n), '[]'::jsonb) into v_item_ids
    from jsonb_array_elements(p_items) with ordinality t(e, n);
  insert into public.rxrfq_items (id, rxrfq_id, product_id, quantity, uom, allow_alternatives, comment)
  select (v_item_ids->>(n - 1)::int)::uuid, p_rfq_id, p.id, (e->>'quantity')::numeric,
         coalesce(nullif(trim(e->>'uom'), ''), nullif(p.default_unit, ''), 'Unit'),
         coalesce((e->>'allow_alternatives')::boolean, false),
         nullif(trim(e->>'comment'), '')
    from jsonb_array_elements(p_items) with ordinality t(e, n)
    join public.products p on p.id::text = e->>'product_id';

  update public.rxrfqs r
     set product_count = (select count(*) from public.rxrfq_items i where i.rxrfq_id = r.id),
         categories = (select coalesce(array_agg(distinct c), '{}') from (
             select unnest(r.categories) c
             union select p.category from public.rxrfq_items i join public.products p on p.id = i.product_id
              where i.rxrfq_id = r.id and exists (select 1 from public.rxrfq_categories rc where rc.name = p.category)) x)
   where r.id = p_rfq_id;
  return jsonb_build_object('id', p_rfq_id, 'item_ids', v_item_ids);
end;
$$;
revoke all on function public.erp_add_rfq_items(uuid, jsonb) from public, anon;
grant execute on function public.erp_add_rfq_items(uuid, jsonb) to authenticated;
