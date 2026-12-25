-- ============================================================================
-- ERPNext follows the "show email / phone" switches
-- ============================================================================
-- The connector's feeds sent every requesting or answering facility's email
-- and phone, whatever it chose to show. They now send them only when:
--   * the facility switched them on; or
--   * there is a deal: the RxRFQ was awarded to the reading facility, or the
--     MediScope answer is the one that was chosen.
-- Otherwise the field is empty, which the connector already handles.
-- The three functions below are unchanged apart from those fields.

-- The caller's facility was awarded this RxRFQ.
create or replace function public.erp_won_rfq(p_rfq_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.rxrfqs r
    join public.rxrfq_responses s on s.id = r.awarded_vendor_id
    where r.id = p_rfq_id
      and r.status = 'awarded'
      and s.vendor_facility_id = public.erp_my_facility()
  );
$$;
revoke all on function public.erp_won_rfq(uuid) from public, anon;
grant execute on function public.erp_won_rfq(uuid) to authenticated;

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
    'requester', jsonb_build_object('facility_id', f.id, 'name', f.name, 
                                    'email', case when f.public_show_email or public.erp_won_rfq(r.id) then f.email end,
                                    'phone', case when f.public_show_phone or public.erp_won_rfq(r.id) then f.phone end,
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
        'requester', jsonb_build_object('facility_id', f.id, 'name', f.name, 
                                        'phone', case when f.public_show_phone then f.phone end,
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
              'facility', jsonb_build_object('id', f.id, 'name', f.name, 
                                             'phone', case when f.public_show_phone or (r.status = 'fulfilled' and r.fulfilled_response_id = x.id)
                                                           then f.phone end,
                                             'address', f.address, 'region', f.region))
              order by x.created_at)
            from public.mediscope_responses x join public.facilities f on f.id = x.vendor_facility_id
           where x.request_id = r.id and not x.is_removed), '[]'::jsonb)))
      from public.mediscope_requests r
     where r.id = any(p_ids) and r.facility_id = v_facility), '[]'::jsonb);
end;
$$;
