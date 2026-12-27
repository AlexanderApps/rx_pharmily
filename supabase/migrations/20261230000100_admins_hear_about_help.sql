-- ============================================================================
-- Admins hear about a new question for a pharmacist, a request for advice and a
-- report. Until now nobody was told, so one could wait unseen.
-- ============================================================================
-- Adds only. The previous app shows these too, with a plain bell.
-- The alert function has to know the tables as well:
--   npx supabase functions deploy notify-dispatch --no-verify-jwt
-- Either can go first. Nothing is sent until both are there.

alter type public.notification_category add value if not exists 'help_new_entry';

-- The same call as for the other tables (20260905000001_fix_notify_dispatch_webhooks.sql).
do $$
declare
  function_url text;
  webhook_secret text;
  asked_in text;
begin
  select value into function_url from private.app_config where key = 'notify_function_url';
  select value into webhook_secret from private.app_config where key = 'notify_webhook_secret';
  if function_url is null or webhook_secret is null then
    raise exception 'private.app_config is missing notify_function_url or notify_webhook_secret';
  end if;

  foreach asked_in in array array['pharmacist_questions', 'consult_requests', 'report_tickets'] loop
    execute format('drop trigger if exists %I on public.%I', 'notify_dispatch_' || asked_in, asked_in);
    execute format(
      'create trigger %I after insert on public.%I for each row execute function supabase_functions.http_request(%L, %L, %L, %L, %L)',
      'notify_dispatch_' || asked_in,
      asked_in,
      function_url,
      'POST',
      json_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret)::text,
      '{}',
      '5000'
    );
  end loop;
end $$;
