-- Since 30 October 2026 Supabase no longer opens new tables to the app by itself. These two
-- came after that. The row rules on them stay as they are and still decide who sees which row.
-- Runs safely more than once.
grant select on public.erp_connection_requests, public.facility_quote_choices to authenticated;
grant select, insert, update, delete on public.erp_connection_requests, public.facility_quote_choices, public.listing_alerts to service_role;
