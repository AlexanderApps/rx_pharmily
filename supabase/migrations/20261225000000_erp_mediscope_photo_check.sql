-- ============================================================================
-- MediScope photo from a facility's ERP: check the whole address
-- ============================================================================
-- 20261207000000_erp_mediscope_photo.sql only checked that the photo's link
-- CONTAINED this connection's upload folder, so a link to another website with
-- that path in its query string was accepted. The link must now START with
-- this project's own storage address and that folder, and be nothing more.
--
-- The project's address comes from the caller's signed token (its "iss" is
-- <project url>/auth/v1), so it is right in every environment and nothing is
-- hard-coded. The connector must therefore send the link with the same
-- project URL it signs in with.
--
-- erp_create_mediscope() is otherwise unchanged.

create or replace function public.erp_is_own_mediscope_photo(p_url text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    starts_with(p_url, base.folder)
      -- one file name directly in the folder: no sub-path, "..", query or fragment
      and substr(p_url, length(base.folder) + 1) ~ '^[^/?#\\[:space:]]+$',
    false)
  from (
    select regexp_replace(nullif(auth.jwt() ->> 'iss', ''), '/auth/v1/?$', '')
           || '/storage/v1/object/public/app-images/mediscope/' || auth.uid()::text || '/' as folder
  ) base;
$$;

revoke all on function public.erp_is_own_mediscope_photo(text) from public, anon, authenticated;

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
  v_image text := nullif(trim(p_request->>'image_url'), '');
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
  if v_image is not null and not public.erp_is_own_mediscope_photo(v_image) then
    raise exception 'The photo must be one this connection uploaded to MediScope.';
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
      is_active, visibility_scope, submission_deadline, created_by, image_url)
  values (v_id, v_code, v_facility, left(v_product, 200),
      not exists (select 1 from public.products p where lower(p.name) = lower(v_product)),
      nullif(trim(concat_ws(E'\n', nullif(trim(p_request->>'comment'), ''),
             'Sent from ERPNext' || coalesce(' by ' || nullif(trim(p_request->>'via_user'), ''), ''))), ''),
      'draft', true,
      (case when v_scope = 'Region' then 'Restricted' else 'All' end)::rxrfq_visibility_scope,
      v_deadline, auth.uid(), v_image);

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
