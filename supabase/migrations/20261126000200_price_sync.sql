-- ============================================================================
-- Price sync from a facility's ERP (ERPNext connector, step 3)
-- ============================================================================
-- A facility's ERP pushes its selling price list as it is, keyed by its OWN
-- item codes. It lands as one price template per facility, source =
-- 'erpnext', read-only in the app (only the facility's connector writes
-- it). Lines are never linked to products: the app suggests matches when
-- quoting (step 5). Uploaded templates keep working unchanged.

alter table public.price_templates
  add column source text not null default 'upload' check (source in ('upload', 'erpnext')),
  add column synced_at timestamptz;

create unique index price_templates_one_erpnext_per_facility
  on public.price_templates (facility_id) where source = 'erpnext';

alter table public.price_template_items
  add column item_code text,          -- the facility's own code (ERP Item)
  add column generic_name text,       -- from the ERP Item, for matching
  add column atc_code text,
  add column pack_size integer check (pack_size is null or pack_size > 0),
  add column currency text,
  add column valid_from date,
  add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now();

create unique index price_template_items_code
  on public.price_template_items (price_template_id, item_code) where item_code is not null;

-- ----------------------------------------------------------------------------
-- Synced templates are read-only for people
-- ----------------------------------------------------------------------------
-- RLS lets any facility member edit any of its templates; a trigger keeps
-- an 'erpnext' template (and its lines) to the connector and platform
-- admins, so the app never drifts from the ERP.
create or replace function public.protect_synced_price_templates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template_id uuid;
  v_source text;
begin
  if public.is_connector() or public.is_admin() then
    return coalesce(new, old);
  end if;

  if tg_table_name = 'price_templates' then
    v_source := case when tg_op = 'INSERT' then new.source else old.source end;
    if tg_op = 'UPDATE' and new.source is distinct from old.source then
      raise exception 'A price template''s source can''t be changed.';
    end if;
  else
    v_template_id := case when tg_op = 'DELETE' then old.price_template_id else new.price_template_id end;
    select source into v_source from public.price_templates where id = v_template_id;
  end if;

  if v_source = 'erpnext' then
    raise exception 'This price list is synced from the facility''s ERP. Change prices there.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger protect_synced_price_templates
  before insert or update or delete on public.price_templates
  for each row execute function public.protect_synced_price_templates();

create trigger protect_synced_price_template_items
  before insert or update or delete on public.price_template_items
  for each row execute function public.protect_synced_price_templates();

-- ----------------------------------------------------------------------------
-- sync_price_lines: the one call the ERP makes
-- ----------------------------------------------------------------------------
-- p_lines: [{ "item_code", "item_name", "rate", "unit", "pack_size",
--             "currency", "valid_from", "generic_name", "atc_code",
--             "active" (default true) }, ...]   at most 1000 per call
-- p_full:  true on the nightly reconcile: lines NOT in this batch are
--          switched off (never deleted, so past quotes keep their record).
--          Send the full list in one or more calls with p_full = false,
--          then a final call with p_full = true and p_all_codes listing
--          every code still on sale.
-- Idempotent: sending the same batch twice changes nothing.
create or replace function public.sync_price_lines(
  p_facility_id uuid,
  p_lines jsonb,
  p_full boolean default false,
  p_all_codes text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template_id uuid;
  v_line jsonb;
  v_code text;
  v_upserted integer := 0;
  v_skipped integer := 0;
  v_deactivated integer := 0;
begin
  if not (public.is_connector() and public.is_facility_member(p_facility_id)) then
    raise exception 'Only this facility''s ERP connector can sync its prices.';
  end if;
  if jsonb_typeof(coalesce(p_lines, '[]'::jsonb)) <> 'array' then
    raise exception 'p_lines must be a JSON array.';
  end if;
  if jsonb_array_length(coalesce(p_lines, '[]'::jsonb)) > 1000 then
    raise exception 'At most 1000 lines per call.';
  end if;

  insert into public.price_templates (facility_id, title, file_name, source, synced_at)
  values (p_facility_id, 'Synced from ERPNext', 'erpnext', 'erpnext', now())
  on conflict (facility_id) where source = 'erpnext' do update set synced_at = now()
  returning id into v_template_id;

  for v_line in select * from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) loop
    v_code := nullif(trim(v_line->>'item_code'), '');
    if v_code is null or (v_line->>'rate') is null or (v_line->>'rate')::numeric < 0 then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    insert into public.price_template_items as t (
      price_template_id, item_code, product, rate, unit, pack_size, currency,
      valid_from, generic_name, atc_code, is_active, updated_at)
    values (
      v_template_id, v_code,
      coalesce(nullif(trim(v_line->>'item_name'), ''), v_code),
      (v_line->>'rate')::numeric,
      nullif(trim(v_line->>'unit'), ''),
      nullif(v_line->>'pack_size', '')::integer,
      nullif(trim(v_line->>'currency'), ''),
      nullif(v_line->>'valid_from', '')::date,
      nullif(trim(v_line->>'generic_name'), ''),
      nullif(upper(replace(v_line->>'atc_code', ' ', '')), ''),
      coalesce((v_line->>'active')::boolean, true),
      now())
    on conflict (price_template_id, item_code) where item_code is not null do update
      set product = excluded.product, rate = excluded.rate, unit = excluded.unit,
          pack_size = excluded.pack_size, currency = excluded.currency,
          valid_from = excluded.valid_from, generic_name = excluded.generic_name,
          atc_code = excluded.atc_code, is_active = excluded.is_active, updated_at = now()
      where (t.product, t.rate, t.unit, t.pack_size, t.currency, t.valid_from,
             t.generic_name, t.atc_code, t.is_active)
        is distinct from
            (excluded.product, excluded.rate, excluded.unit, excluded.pack_size, excluded.currency,
             excluded.valid_from, excluded.generic_name, excluded.atc_code, excluded.is_active);
    v_upserted := v_upserted + 1;
  end loop;

  if p_full then
    update public.price_template_items
       set is_active = false, updated_at = now()
     where price_template_id = v_template_id
       and is_active
       and item_code is not null
       and not (item_code = any (coalesce(p_all_codes, array(
             select trim(e->>'item_code') from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e))));
    get diagnostics v_deactivated = row_count;
  end if;

  return jsonb_build_object(
    'template_id', v_template_id,
    'received', jsonb_array_length(coalesce(p_lines, '[]'::jsonb)),
    'upserted', v_upserted,
    'skipped', v_skipped,
    'deactivated', v_deactivated);
end;
$$;

revoke all on function public.sync_price_lines(uuid, jsonb, boolean, text[]) from public, anon;
grant execute on function public.sync_price_lines(uuid, jsonb, boolean, text[]) to authenticated;

-- The connector needs its facility id after signing in.
create or replace function public.my_connector_facility()
returns table (facility_id uuid, facility_name text)
language sql
security definer
set search_path = public
stable
as $$
  select f.id, f.name
    from public.facility_memberships fm
    join public.facilities f on f.id = fm.facility_id
   where fm.user_id = auth.uid() and public.is_connector();
$$;

revoke all on function public.my_connector_facility() from public, anon;
grant execute on function public.my_connector_facility() to authenticated;
