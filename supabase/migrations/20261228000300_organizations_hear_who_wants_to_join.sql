-- ============================================================================
-- Whoever runs an organization hears about someone who asks to join it, and
-- that person hears the answer. For facilities this has been there all along.
-- ============================================================================
-- The alert function has to know the table too:
--   npx supabase functions deploy notify-dispatch --no-verify-jwt
-- Either can go first. Nothing is sent until both are there.

-- The same call as for the other tables (20260905000001_fix_notify_dispatch_webhooks.sql).
do $$
declare
  function_url text;
  webhook_secret text;
begin
  select value into function_url from private.app_config where key = 'notify_function_url';
  select value into webhook_secret from private.app_config where key = 'notify_webhook_secret';
  if function_url is null or webhook_secret is null then
    raise exception 'private.app_config is missing notify_function_url or notify_webhook_secret';
  end if;

  drop trigger if exists notify_dispatch_organization_membership_requests on public.organization_membership_requests;
  execute format(
    'create trigger notify_dispatch_organization_membership_requests after insert or update on public.organization_membership_requests for each row execute function supabase_functions.http_request(%L, %L, %L, %L, %L)',
    function_url,
    'POST',
    json_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret)::text,
    '{}',
    '5000'
  );
end $$;
