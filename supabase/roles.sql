-- LOCAL ONLY. "supabase start" and "supabase db reset" run this before the migrations.
-- "supabase db push" leaves it out, so none of it reaches the live database.

-- New tables no longer open themselves to the app. The live database is from before that,
-- and the migrations count on it.
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;

-- Where the database sends notifications. The secrets are the made-up ones in functions/.env.example.
create schema if not exists private;
create table if not exists private.app_config (key text primary key, value text not null);
alter schema private owner to postgres;
alter table private.app_config owner to postgres;
insert into private.app_config (key, value) values
  ('notify_function_url', 'http://host.docker.internal:54321/functions/v1/notify-dispatch'),
  ('notify_webhook_secret', 'local-notify-secret'),
  ('send_push_function_url', 'http://host.docker.internal:54321/functions/v1/send-push'),
  ('send_push_webhook_secret', 'local-push-secret')
on conflict (key) do nothing;
