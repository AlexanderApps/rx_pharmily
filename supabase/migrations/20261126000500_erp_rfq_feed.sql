-- ============================================================================
-- RFQ feed for a facility's ERP (ERPNext connector, step 6)
-- ============================================================================
-- What the connector reads to copy an RxRFQ into ERPNext as a draft
-- Quotation, or an awarded response as a draft Sales Order. Read-only, and
-- only what the connector's facility can already see in the app; products
-- come with their matching fields so ERPNext can suggest its own items.

create or replace function public.erp_my_facility()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select fm.facility_id
    from public.facility_memberships fm
   where fm.user_id = auth.uid() and public.is_connector()
   limit 1;
$$;

create or replace function public.erp_rfq_json(p_rfq_id uuid)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'id', r.id,
    'code', r.code,
    'description', r.description,
    'currency', r.currency,
    'submission_deadline', r.submission_deadline,
    'delivery_date', r.delivery_date,
    'status', r.status,
    'requester', jsonb_build_object('facility_id', f.id, 'name', f.name, 'email', f.email, 'phone', f.phone,
                                    'address', f.address, 'region', f.region),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'quantity', i.quantity, 'uom', i.uom,
        'allow_alternatives', i.allow_alternatives, 'comment', i.comment,
        'product', jsonb_build_object('id', p.id, 'name', p.name, 'generic_name', p.generic_name,
                                      'strength', p.strength, 'dosage_form', p.dosage_form,
                                      'atc_code', p.atc_code, 'pack_size', p.pack_size))
        order by p.name)
        from public.rxrfq_items i join public.products p on p.id = i.product_id
       where i.rxrfq_id = r.id), '[]'::jsonb))
    from public.rxrfqs r join public.facilities f on f.id = r.facility_id
   where r.id = p_rfq_id;
$$;

revoke all on function public.erp_rfq_json(uuid) from public, anon, authenticated;

-- Open RFQs this facility may quote (published, before the deadline, not
-- its own, not removed): what the app's own RFQ list shows it.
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
    select jsonb_agg(public.erp_rfq_json(r.id) order by r.submission_deadline)
      from public.rxrfqs r
     where r.status = 'published'
       and r.submission_deadline > now()
       and r.facility_id <> v_facility
       and r.deleted_at is null and not r.is_banned and not r.is_removed
       and public.can_view_rxrfq(r.id)), '[]'::jsonb);
end;
$$;

-- Awards won by this facility: the RFQ, plus the response that was accepted
-- (what was offered, at what rate, as which of its own items).
create or replace function public.erp_awarded_quotes()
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
    select jsonb_agg(
      public.erp_rfq_json(r.id) || jsonb_build_object(
        'award_date', r.award_date,
        'response', jsonb_build_object(
          'id', s.id, 'currency', s.currency, 'payment_terms', s.payment_terms,
          'estimated_delivery_date', s.estimated_delivery_date,
          'items', coalesce((
            select jsonb_agg(jsonb_build_object(
              'rfq_item_id', ri.rfq_item_id, 'quantity', ri.quantity, 'rate', ri.rate,
              'facility_item_code', ri.facility_item_code, 'facility_item_name', ri.facility_item_name,
              'units_per_pack', ri.units_per_pack, 'offered_alternative', ri.offered_alternative,
              'alternative_product_details', ri.alternative_product_details))
              from public.rxrfq_response_items ri where ri.response_id = s.id), '[]'::jsonb)))
      order by r.award_date desc)
      from public.rxrfqs r
      join public.rxrfq_responses s on s.id = r.awarded_vendor_id
     where r.status = 'awarded'
       and s.vendor_facility_id = v_facility
       and r.award_date > now() - interval '180 days'
       and r.deleted_at is null), '[]'::jsonb);
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['erp_my_facility()', 'erp_open_rfqs()', 'erp_awarded_quotes()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
