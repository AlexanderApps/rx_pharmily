-- ============================================================================
-- Product matching fields (ERPNext connector, step 1)
-- ============================================================================
-- What a facility's own item is matched against when the app suggests
-- which of its price lines answers an RFQ line. All optional: a product
-- with none of them still works, it just gets weaker (name-only) matches.
-- Suggestions, never ties: nothing here links a facility item to a product.
--
--   generic_name  active ingredient(s), no strength or form ("Amlodipine")
--   strength      normalised, no spaces ("10mg", "250mg/5ml", "1%")
--   dosage_form   Tablet, Capsule, Syrup, Injection, ...
--   pack_size     units per pack when the product IS a pack (28 for "x28")
--   atc_code      already exists (20260810000000)

alter table public.products add column generic_name text;
alter table public.products add column strength text;
alter table public.products add column dosage_form text;
alter table public.products add column pack_size integer check (pack_size is null or pack_size > 0);

create index products_generic_name_idx on public.products (lower(generic_name)) where deleted_at is null;
create index products_atc_code_idx on public.products (atc_code) where deleted_at is null;

-- Backfill strength and dosage form from existing names where they're
-- written in the usual way. generic_name is NOT guessed: a name like
-- "Panadol 500mg" is a brand, and a wrong generic is worse than none.
update public.products
set strength = lower(regexp_replace(
      substring(name from '(?i)(\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%)(?:\s*/\s*\d*(?:\.\d+)?\s*(?:ml|g))?)'),
      '\s+', '', 'g'))
where strength is null
  and name ~* '\d+(\.\d+)?\s*(mg|mcg|µg|g|ml|iu|%)';

update public.products
set dosage_form = case
    when name ~* '\m(tab|tabs|tablet|tablets|caplet|caplets)\M' then 'Tablet'
    when name ~* '\m(cap|caps|capsule|capsules)\M' then 'Capsule'
    when name ~* '\m(syr|syrup|suspension|susp|elixir)\M' then 'Syrup'
    when name ~* '\m(inj|injection|vial|ampoule|amp)\M' then 'Injection'
    when name ~* '\m(cream|crm)\M' then 'Cream'
    when name ~* '\m(ointment|oint)\M' then 'Ointment'
    when name ~* '\m(drop|drops)\M' then 'Drops'
    when name ~* '\m(inhaler|puff)\M' then 'Inhaler'
    when name ~* '\m(supp|suppository|suppositories)\M' then 'Suppository'
  end
where dosage_form is null;
