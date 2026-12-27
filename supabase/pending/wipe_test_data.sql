-- ============================================================================
-- WIPES THE LIVE DATABASE before you share the app. There is no undo.
--
-- Stays:  the accounts in "keep", the medicines, the lists to choose from, the RxHelp
--         answers, the roles and what they may do, and the app settings.
-- Goes:   everything else. All other accounts, all facilities and organizations, and every
--         request, quote, donation, job, ad, post, chat, notification and payment.
--
-- 1. Make a backup:   supabase db dump --linked --data-only -f C:\backup\before-wipe.sql
-- 2. Put your email in "keep" below. At least one has to be a superadmin.
-- 3. Run it in the SQL editor on supabase.com as it is. It changes nothing: it stops with
--    a list of what would go and what would stay.
-- 4. Is the list right? Change "is_rehearsal" to false and run it again.
-- 5. Under Storage, choose "Empty bucket" for each bucket. SQL can't remove files.
--
-- It is not a migration on purpose, so "supabase db push" never runs it.
-- ============================================================================
do $$
declare
  is_rehearsal boolean := true;
  keep text[] := array['you@example.com'];

  stays text[] := array[
    'profiles', 'products', 'app_settings', 'faq_items', 'permissions', 'roles', 'role_permissions', 'role_features',
    'currencies', 'facility_types', 'incoterms', 'insurance_providers', 'job_categories', 'medication_categories',
    'regions', 'rxrfq_categories', 'units_of_measurement'
  ];
  keep_ids uuid[];
  missing text;
  one record;
  gone bigint;
  report text := '';
  accounts bigint;
begin
  select array_agg(id) into keep_ids from auth.users where lower(email) = any (select lower(btrim(k)) from unnest(keep) k);
  select string_agg(k, ', ') into missing from unnest(keep) k
    where not exists (select 1 from auth.users where lower(email) = lower(btrim(k)));
  if missing is not null then
    raise exception 'Nobody has this email: %. Nothing was changed.', missing;
  end if;
  if not exists (select 1 from public.profiles where id = any (keep_ids) and account_role = 'superadmin') then
    raise exception 'None of the accounts you keep is a superadmin. Nobody could run the app. Nothing was changed.';
  end if;

  -- What stays must not point at what goes. No triggers meanwhile, so nobody gets a notification.
  set local session_replication_role = replica;
  for one in
    select c.conrelid::regclass as tbl, a.attname as col, not a.attnotnull as can_be_empty,
           c.confrelid = 'public.profiles'::regclass or c.confrelid = 'auth.users'::regclass as is_person
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and t.relnamespace = 'public'::regnamespace and t.relname = any (stays) and a.attname <> 'id'
      and (c.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
        or c.confrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace and not relname = any (stays)))
  loop
    if one.can_be_empty then
      execute format(
        'update %s set %I = null where %I is not null %s', one.tbl, one.col, one.col,
        case when one.is_person then format('and not %I = any ($1)', one.col) else '' end
      ) using keep_ids;
    end if;
  end loop;
  update public.profiles set avatar_url = null, avg_rating = 0, rating_count = 0 where id = any (keep_ids);

  for one in
    select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relname = any (stays) order by relname
  loop
    execute format('delete from public.%I', one.relname);
    get diagnostics gone = row_count;
    if gone > 0 then report := report || format(E'\n  %s: %s', one.relname, gone); end if;
  end loop;

  delete from public.profiles where not id = any (keep_ids);
  set local session_replication_role = origin;
  delete from auth.users where not id = any (keep_ids);
  get diagnostics accounts = row_count;

  report := format(
    E'\nGOES\n  accounts: %s%s\nSTAYS\n  accounts: %s\n  medicines: %s\n  lists, answers, roles and settings',
    accounts, report, array_to_string(keep, ', '), (select count(*) from public.products)
  );
  if is_rehearsal then
    raise exception E'REHEARSAL. Nothing was changed.\n%', report;
  end if;
  raise notice 'Done.%', report;
end $$;

select email, account_role from public.profiles order by email;
