-- ============================================================================
-- Quote suggestions (ERPNext connector, step 5)
-- ============================================================================
-- When a facility quotes an RxRFQ, the app suggests which of its own price
-- lines answers each requested product (ranked in the app: generic name,
-- strength, form, ATC code, remembered choices). Nothing here links a
-- facility item to a product; it records what was offered, and remembers
-- choices as preferences that rank first next time.

-- What was offered on each quote line, and how its unit was converted.
alter table public.rxrfq_response_items
  add column facility_item_code text,
  add column facility_item_name text,
  add column units_per_pack numeric(12, 3) check (units_per_pack is null or units_per_pack > 0),
  add column match_confidence integer check (match_confidence between 0 and 100);

-- Remembered choices: "for this product we usually quote this item".
create table public.facility_quote_choices (
  facility_id uuid not null references public.facilities(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  item_key text not null,           -- the line's item code, or its name for uploads
  times_chosen integer not null default 1,
  last_chosen_at timestamptz not null default now(),
  primary key (facility_id, product_id, item_key)
);

alter table public.facility_quote_choices enable row level security;

create policy "facility members see their quote choices"
  on public.facility_quote_choices for select
  to authenticated
  using (public.is_facility_member(facility_id) or public.is_admin());

-- Written only through record_quote_choices.
create or replace function public.record_quote_choices(p_facility_id uuid, p_choices jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_facility_member(p_facility_id) then
    raise exception 'Not a member of this facility.';
  end if;
  insert into public.facility_quote_choices as c (facility_id, product_id, item_key)
  select p_facility_id, (e->>'product_id')::uuid, left(trim(e->>'item_key'), 300)
    from jsonb_array_elements(coalesce(p_choices, '[]'::jsonb)) e
   where nullif(trim(e->>'item_key'), '') is not null and e->>'product_id' is not null
  on conflict (facility_id, product_id, item_key) do update
    set times_chosen = c.times_chosen + 1, last_chosen_at = now();
  -- Choices not used for 6 months stop ranking first.
  delete from public.facility_quote_choices
   where facility_id = p_facility_id and last_chosen_at < now() - interval '6 months';
end;
$$;

revoke all on function public.record_quote_choices(uuid, jsonb) from public, anon;
grant execute on function public.record_quote_choices(uuid, jsonb) to authenticated;
