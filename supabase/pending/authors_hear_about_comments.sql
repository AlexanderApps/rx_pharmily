-- Not applied yet. Adds only; the current app shows this kind of notification with a plain
-- bell and opens the post.
--
-- Tells whoever wrote a post that someone commented on it. The alert function has to know the
-- "comments" table too, so deploy it as well:
--   npx supabase functions deploy notify-dispatch --no-verify-jwt
-- Either can go first. Nothing is sent until both are there.

alter type notification_category add value if not exists 'posts_new_comment';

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

  drop trigger if exists notify_dispatch_comments on public.comments;
  execute format(
    'create trigger notify_dispatch_comments after insert on public.comments for each row execute function supabase_functions.http_request(%L, %L, %L, %L, %L)',
    function_url,
    'POST',
    json_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret)::text,
    '{}',
    '5000'
  );
end $$;
