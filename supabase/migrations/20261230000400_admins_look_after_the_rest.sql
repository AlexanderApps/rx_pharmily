-- ============================================================================
-- What admins look after: medicines, accounts, rights, posts and listings
-- ============================================================================
-- As with the decisions before, each of these is saved as a whole or not at
-- all, is written down, and tells the person. Nothing changes for the current
-- app, which keeps its own steps.

-- ----------------------------------------------------------------------------
-- Suggestions for the formulary
-- ----------------------------------------------------------------------------
-- One step instead of "approve" and then "merge". notify-dispatch tells the
-- person who suggested it.
create or replace function public.decide_suggestion(
  p_request_id uuid,
  p_is_approved boolean,
  p_medicine jsonb default null,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  asked public.formulary_requests;
  why text := nullif(btrim(p_reason), '');
  medicine_name text := nullif(btrim(p_medicine ->> 'name'), '');
  medicine_id uuid;
begin
  perform public.require_admin();
  select * into asked from public.formulary_requests where id = p_request_id for update;
  if not found then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if asked.status not in ('pending', 'approved') then
    raise exception 'This was decided already.' using errcode = 'P0001';
  end if;

  if not p_is_approved then
    if why is null then
      raise exception 'Say why it isn''t added.' using errcode = 'P0001';
    end if;
    update public.formulary_requests
    set status = 'rejected', review_comment = why, reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_request_id;
    return null;
  end if;

  if medicine_name is null then
    raise exception 'A medicine needs a name.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.products where deleted_at is null and lower(btrim(name)) = lower(medicine_name)) then
    raise exception 'A medicine with this name is in the formulary already.' using errcode = 'P0001';
  end if;
  insert into public.products (
    name, generic_name, strength, dosage_form, category, default_unit, pack_size, atc_code,
    created_by, source_formulary_request_id
  )
  values (
    medicine_name,
    nullif(btrim(p_medicine ->> 'generic_name'), ''),
    nullif(btrim(p_medicine ->> 'strength'), ''),
    nullif(btrim(p_medicine ->> 'dosage_form'), ''),
    nullif(btrim(p_medicine ->> 'category'), ''),
    nullif(btrim(p_medicine ->> 'default_unit'), ''),
    (p_medicine ->> 'pack_size')::int,
    nullif(btrim(p_medicine ->> 'atc_code'), ''),
    auth.uid(), p_request_id
  )
  returning id into medicine_id;
  update public.formulary_requests
  set status = 'merged', review_comment = why,
      reviewed_by = auth.uid(), reviewed_at = now(),
      merged_by = auth.uid(), merged_at = now(),
      resulting_product_id = medicine_id
  where id = p_request_id;
  return medicine_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- The same medicine twice
-- ----------------------------------------------------------------------------
create or replace function public.medicine_uses(p_ids uuid[])
returns table(id uuid, uses bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select one.id,
         (select count(*) from public.rxrfq_items i where i.product_id = one.id)
       + (select count(*) from public.rxrfq_response_items i where i.product_id = one.id)
  from unnest(p_ids) as one(id);
end;
$$;

-- What used the others uses the one that stays. The others are taken out, and
-- not deleted.
create or replace function public.merge_medicines(p_keep uuid, p_drop uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  dropped uuid[];
begin
  perform public.require_admin();
  if not exists (select 1 from public.products where id = p_keep and deleted_at is null) then
    raise exception 'The one that stays is not here any more.' using errcode = 'P0001';
  end if;
  select array_agg(p.id) into dropped
  from (select id from public.products where id = any (p_drop) and id <> p_keep and deleted_at is null for update) p;
  if dropped is null then
    raise exception 'The other one is not here any more.' using errcode = 'P0001';
  end if;

  update public.rxrfq_items set product_id = p_keep where product_id = any (dropped);
  update public.rxrfq_response_items set product_id = p_keep where product_id = any (dropped);
  update public.formulary_requests set resulting_product_id = p_keep where resulting_product_id = any (dropped);

  -- What a facility chose before for its quotes, added up.
  insert into public.facility_quote_choices (facility_id, product_id, item_key, times_chosen, last_chosen_at)
  select facility_id, p_keep, item_key, sum(times_chosen), max(last_chosen_at)
  from public.facility_quote_choices
  where product_id = any (dropped)
  group by facility_id, item_key
  on conflict (facility_id, product_id, item_key) do update
  set times_chosen = facility_quote_choices.times_chosen + excluded.times_chosen,
      last_chosen_at = greatest(facility_quote_choices.last_chosen_at, excluded.last_chosen_at);
  delete from public.facility_quote_choices where product_id = any (dropped);

  update public.products set deleted_at = now(), deleted_by = auth.uid() where id = any (dropped);
end;
$$;

-- ----------------------------------------------------------------------------
-- ERP connections, with when the last prices came in
-- ----------------------------------------------------------------------------
create or replace function public.erp_connections()
returns table(facility_id uuid, facility_name text, email text, linked_at timestamptz, last_prices_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select f.id, f.name, p.email, fm.joined_at,
         (select max(t.synced_at) from public.price_templates t where t.facility_id = f.id and t.source = 'erpnext')
  from public.facilities f
  join public.facility_memberships fm on fm.facility_id = f.id
  join public.profiles p on p.id = fm.user_id and p.is_connector
  where f.deleted_at is null
  order by f.name;
end;
$$;

-- ----------------------------------------------------------------------------
-- Restricting an account
-- ----------------------------------------------------------------------------
create or replace function public.restrict_account(
  p_type text,
  p_id uuid,
  p_action text,
  p_reason text default null,
  p_days int default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  why text := nullif(btrim(p_reason), '');
  until timestamptz;
  was_banned boolean;
  was_suspended boolean;
  verified public.kyc_status;
  runs_app boolean := false;
  owner_id uuid;
  place_name text;
  noted public.moderation_action_type;
begin
  perform public.require_admin();
  if p_action not in ('suspend', 'ban', 'lift', 'unverify') then
    raise exception 'Unknown action: %', p_action;
  end if;
  if p_action <> 'lift' and why is null then
    raise exception 'Say why.' using errcode = 'P0001';
  end if;
  if p_action = 'suspend' and (p_days is null or p_days < 1 or p_days > 365) then
    raise exception 'Choose between 1 and 365 days.' using errcode = 'P0001';
  end if;

  if p_type = 'user' then
    select is_banned, is_suspended, kyc_status, account_role <> 'user'
      into was_banned, was_suspended, verified, runs_app
      from public.profiles where id = p_id and deleted_at is null for update;
  elsif p_type = 'facility' then
    select is_banned, is_suspended, kyc_status, admin_user_id, name
      into was_banned, was_suspended, verified, owner_id, place_name
      from public.facilities where id = p_id and deleted_at is null for update;
  elsif p_type = 'organization' then
    select is_banned, is_suspended, kyc_status, admin_user_id, name
      into was_banned, was_suspended, verified, owner_id, place_name
      from public.organizations where id = p_id and deleted_at is null for update;
  else
    raise exception 'Unknown kind: %', p_type;
  end if;
  if was_banned is null then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if p_type = 'user' and p_id = auth.uid() then
    raise exception 'This is your own account.' using errcode = 'P0001';
  end if;
  if runs_app and not public.is_superadmin() then
    raise exception 'Only a superadmin can restrict an admin.' using errcode = 'P0001';
  end if;
  if (p_action = 'lift' and not was_banned and not was_suspended)
     or (p_action = 'unverify' and verified <> 'verified')
     or (p_action = 'ban' and was_banned) then
    raise exception 'This was done already.' using errcode = 'P0001';
  end if;

  if p_action = 'unverify' then
    noted := 'verification_revoked';
    -- notify-dispatch tells the person. The rights that came with it go too.
    if p_type = 'user' then
      update public.profiles
      set kyc_status = 'rejected', kyc_reviewed_at = now(), kyc_reviewed_by = auth.uid(), kyc_rejection_reason = why,
          roles = array_remove(array_remove(roles, 'pharmacist'), 'pss')
      where id = p_id;
    elsif p_type = 'facility' then
      update public.facilities
      set kyc_status = 'rejected', kyc_reviewed_at = now(), kyc_reviewed_by = auth.uid(), kyc_rejection_reason = why
      where id = p_id;
    else
      update public.organizations
      set kyc_status = 'rejected', kyc_reviewed_at = now(), kyc_reviewed_by = auth.uid(), kyc_rejection_reason = why
      where id = p_id;
    end if;
  else
    until := case when p_action = 'suspend' then now() + make_interval(days => p_days) end;
    noted := case p_action
      when 'suspend' then 'suspended'
      when 'ban' then 'banned'
      else case when was_banned then 'unbanned' else 'unsuspended' end
    end;
    execute format(
      'update public.%I set is_banned = $1, is_suspended = $2, suspended_until = $3, moderation_reason = $4 where id = $5',
      case p_type when 'user' then 'profiles' when 'facility' then 'facilities' else 'organizations' end
    ) using p_action = 'ban', p_action = 'suspend', until, case when p_action <> 'lift' then why end, p_id;
  end if;

  insert into public.account_moderation_actions (entity_type, entity_id, action_type, reason, expires_at, performed_by)
  values (p_type::public.profile_update_entity_type, p_id, noted, why, until, auth.uid());

  -- A person reads it when they open the app. Whoever runs a facility can still use it.
  if p_type <> 'user' then
    perform public.tell_person(
      owner_id,
      case when p_type = 'facility' then 'facility_creation_decision' else 'organization_creation_decision' end::public.notification_category,
      place_name || case p_action
        when 'suspend' then ' is suspended'
        when 'ban' then ' is banned'
        when 'unverify' then ' is no longer verified'
        else ' can be used again'
      end,
      case p_action
        when 'suspend' then 'Until ' || to_char(until at time zone 'Africa/Accra', 'FMDD Mon YYYY') || '. ' || why
        when 'lift' then 'An admin lifted the restriction.'
        else why
      end,
      case p_type when 'facility' then '/profile/facility-profile' else '/profile/organization-profile' end,
      jsonb_build_object('id', p_id)
    );
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- What someone may do
-- ----------------------------------------------------------------------------
-- p_changes: {"ads.create": false, "jobs.post": null}. Null means as the role.
create or replace function public.save_person_rights(
  p_user_id uuid,
  p_roles text[],
  p_account_role text,
  p_changes jsonb default '{}',
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  now_runs public.account_role;
begin
  perform public.require_admin();
  select account_role into now_runs from public.profiles where id = p_user_id and deleted_at is null for update;
  if now_runs is null then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if (now_runs <> 'user' or p_account_role <> now_runs::text) and not public.is_superadmin() then
    raise exception 'Only a superadmin can change what an admin may do.' using errcode = 'P0001';
  end if;

  -- The rights that come with being an admin follow from account_role, in a trigger.
  update public.profiles
  set roles = array['public'] || array(
        select key from public.roles
        where key = any (p_roles) and key not in ('public', 'admin', 'superadmin')
        order by key
      ),
      account_role = p_account_role::public.account_role
  where id = p_user_id;

  delete from public.user_permission_overrides
  where user_id = p_user_id
    and permission_key in (select key from jsonb_each(p_changes) where value = 'null'::jsonb);
  insert into public.user_permission_overrides (user_id, permission_key, granted, reason, created_by)
  select p_user_id, key, value::boolean, nullif(btrim(p_reason), ''), auth.uid()
  from jsonb_each(p_changes)
  where value <> 'null'::jsonb
  on conflict (user_id, permission_key) do update
  set granted = excluded.granted, reason = excluded.reason, created_by = excluded.created_by, created_at = now();
end;
$$;

-- ----------------------------------------------------------------------------
-- Posts and listings
-- ----------------------------------------------------------------------------
alter type public.content_moderation_type add value if not exists 'post';
alter type public.content_moderation_type add value if not exists 'comment';
alter table public.content_moderation_actions drop constraint if exists content_moderation_actions_action_type_check;
alter table public.content_moderation_actions add constraint content_moderation_actions_action_type_check
  check (action_type in ('removed', 'restored', 'hidden'));

-- 'hide' is for posts and comments, while an admin looks into it.
create or replace function public.moderate_content(p_type text, p_id uuid, p_action text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  why text := nullif(btrim(p_reason), '');
  person_id uuid;
  words text;
  removed_by_id uuid;
  is_gone boolean;
  is_away boolean;
  post_id uuid;
begin
  perform public.require_admin();
  if p_action not in ('hide', 'remove', 'show') or (p_action = 'hide' and p_type not in ('post', 'comment')) then
    raise exception 'Unknown action: %', p_action;
  end if;
  if p_action = 'remove' and why is null then
    raise exception 'Say why. They read it.' using errcode = 'P0001';
  end if;

  if p_type = 'post' then
    select p.author_id, coalesce(nullif(btrim(p.text), ''), 'Your post'), p.deleted_by, p.deleted_at is not null, p.status = 'suspended', p.id
      into person_id, words, removed_by_id, is_gone, is_away, post_id
      from public.posts p where p.id = p_id for update;
  elsif p_type = 'comment' then
    select c.author_id, c.text, c.deleted_by, c.deleted_at is not null, c.status = 'suspended', c.post_id
      into person_id, words, removed_by_id, is_gone, is_away, post_id
      from public.comments c where c.id = p_id for update;
  elsif p_type = 'rxrfq' then
    select created_by, code, null::uuid, is_removed, false into person_id, words, removed_by_id, is_gone, is_away
      from public.rxrfqs where id = p_id and deleted_at is null for update;
  elsif p_type = 'mediscope_request' then
    select created_by, code, null::uuid, is_removed, false into person_id, words, removed_by_id, is_gone, is_away
      from public.mediscope_requests where id = p_id and deleted_at is null for update;
  elsif p_type = 'donation' then
    select created_by, code, null::uuid, is_removed, false into person_id, words, removed_by_id, is_gone, is_away
      from public.donations where id = p_id and deleted_at is null for update;
  elsif p_type = 'job' then
    select posted_by, title, null::uuid, is_removed, false into person_id, words, removed_by_id, is_gone, is_away
      from public.jobs where id = p_id and deleted_at is null for update;
  else
    raise exception 'Unknown kind: %', p_type;
  end if;

  if person_id is null or (is_gone and removed_by_id = person_id) then
    raise exception 'This is not here any more.' using errcode = 'P0001';
  end if;
  if (p_action = 'remove' and is_gone) or (p_action = 'hide' and (is_gone or is_away))
     or (p_action = 'show' and not is_gone and not is_away) then
    raise exception 'This was done already.' using errcode = 'P0001';
  end if;

  if p_type in ('post', 'comment') then
    execute format(
      'update public.%I set status = $1::public.%I, deleted_at = $2, deleted_by = $3 where id = $4',
      p_type || 's', p_type || '_status'
    ) using
      case when p_action = 'hide' then 'suspended' when p_action = 'show' then 'active' when is_away then 'suspended' else 'active' end,
      case when p_action = 'remove' then now() end,
      case when p_action = 'remove' then auth.uid() end,
      p_id;
  else
    execute format(
      'update public.%I set is_removed = $1, removed_reason = $2, removed_by = $3, removed_at = $4 where id = $5',
      case p_type when 'rxrfq' then 'rxrfqs' when 'mediscope_request' then 'mediscope_requests' when 'donation' then 'donations' else 'jobs' end
    ) using
      p_action = 'remove',
      case when p_action = 'remove' then why end,
      case when p_action = 'remove' then auth.uid() end,
      case when p_action = 'remove' then now() end,
      p_id;
  end if;

  insert into public.content_moderation_actions (content_type, content_id, action_type, reason, actor_id)
  values (
    p_type::public.content_moderation_type, p_id,
    case p_action when 'hide' then 'hidden' when 'remove' then 'removed' else 'restored' end,
    why, auth.uid()
  );

  -- Hiding is only for while an admin looks into it, so nobody hears about that.
  if p_action = 'remove' or (p_action = 'show' and is_gone) then
    perform public.tell_person(
      person_id,
      case p_type
        when 'rxrfq' then 'rxrfq_award_decision'
        when 'mediscope_request' then 'mediscope_response_received'
        when 'donation' then 'donation_claim_decision'
        when 'job' then 'jobs_application_status'
        else 'posts_new_comment'
      end::public.notification_category,
      case p_type
        when 'post' then 'Your post' when 'comment' then 'Your comment' when 'rxrfq' then 'Your RxRFQ'
        when 'mediscope_request' then 'Your MediScope search' when 'donation' then 'Your donation' else 'Your job'
      end || case when p_action = 'remove' then ' was removed' else ' is shown again' end,
      '"' || left(words, 80) || case when length(words) > 80 then '…' else '' end || '"'
        || case when p_action = 'remove' then ': ' || why else '' end,
      case p_type
        when 'rxrfq' then '/rfqs/rxrfq-details-screen' when 'mediscope_request' then '/mediscope/mediscope-details'
        when 'donation' then '/donations/donation-details' when 'job' then '/jobs/job-details'
        else '/posts/post-details'
      end,
      jsonb_build_object('id', case when p_type in ('post', 'comment') then post_id else p_id end)
    );
  end if;
end;
$$;

-- What an admin took down stays down. The rules let people change their own
-- post or listing, and that included the mark that it was taken down.
create or replace function public.protect_taken_down()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  was jsonb := to_jsonb(old);
  becomes jsonb := to_jsonb(new);
  field text;
begin
  -- Server functions run as their owner, and may.
  if current_user not in ('authenticated', 'anon') or public.is_admin() then
    return new;
  end if;
  foreach field in array tg_argv loop
    if (was -> field) is distinct from (becomes -> field) then
      raise exception 'Only an admin can change this.' using errcode = '42501';
    end if;
  end loop;
  if was ->> 'deleted_at' is not null and becomes ->> 'deleted_at' is null
     and was ->> 'deleted_by' is distinct from auth.uid()::text then
    raise exception 'Only an admin can bring this back.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_taken_down() from public, anon, authenticated;

drop trigger if exists protect_taken_down on public.posts;
create trigger protect_taken_down before update on public.posts
  for each row execute function public.protect_taken_down('status');

do $$
declare
  one text;
begin
  foreach one in array array[
    'rxrfqs', 'mediscope_requests', 'donations', 'jobs',
    'rxrfq_responses', 'mediscope_responses', 'donation_responses', 'job_applications'
  ] loop
    execute format('drop trigger if exists protect_taken_down on public.%I', one);
    execute format(
      'create trigger protect_taken_down before update on public.%I for each row '
      'execute function public.protect_taken_down(''is_removed'', ''removed_reason'', ''removed_by'', ''removed_at'')', one
    );
  end loop;
end $$;

-- Until now only the app left removed listings out. The people who posted them
-- still see them, with the reason.
drop policy if exists "removed ones are for whoever posted them" on public.rxrfqs;
create policy "removed ones are for whoever posted them" on public.rxrfqs as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever posted them" on public.mediscope_requests;
create policy "removed ones are for whoever posted them" on public.mediscope_requests as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever posted them" on public.donations;
create policy "removed ones are for whoever posted them" on public.donations as restrictive for select to authenticated
  using (not is_removed or created_by = auth.uid() or public.is_facility_member(facility_id) or public.is_admin());
drop policy if exists "removed ones are for whoever posted them" on public.jobs;
create policy "removed ones are for whoever posted them" on public.jobs as restrictive for select to authenticated
  using (not is_removed or posted_by = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- Lists to choose from: how many use each one
-- ----------------------------------------------------------------------------
create or replace function public.list_uses(p_list text)
returns table(name text, uses bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select used.name, count(*)
  from (
    select default_unit as name from public.products where p_list = 'units_of_measurement' and deleted_at is null
    union all select category from public.products where p_list = 'medication_categories' and deleted_at is null
    union all select region from public.facilities where p_list = 'regions' and deleted_at is null
    union all select unnest(type) from public.facilities where p_list = 'facility_types' and deleted_at is null
    union all select unnest(insurance_accepted) from public.facilities where p_list = 'insurance_providers' and deleted_at is null
    union all select unnest(categories) from public.rxrfqs where p_list = 'rxrfq_categories' and deleted_at is null
    union all select unnest(categories) from public.jobs where p_list = 'job_categories' and deleted_at is null
    union all select currency from public.rxrfqs where p_list = 'currencies' and deleted_at is null
    union all select incoterms from public.rxrfqs where p_list = 'incoterms' and deleted_at is null
  ) used
  where used.name is not null
  group by used.name;
end;
$$;

revoke execute on function public.decide_suggestion(uuid, boolean, jsonb, text) from public, anon;
grant execute on function public.decide_suggestion(uuid, boolean, jsonb, text) to authenticated;
revoke execute on function public.medicine_uses(uuid[]) from public, anon;
grant execute on function public.medicine_uses(uuid[]) to authenticated;
revoke execute on function public.merge_medicines(uuid, uuid[]) from public, anon;
grant execute on function public.merge_medicines(uuid, uuid[]) to authenticated;
revoke execute on function public.erp_connections() from public, anon;
grant execute on function public.erp_connections() to authenticated;
revoke execute on function public.restrict_account(text, uuid, text, text, int) from public, anon;
grant execute on function public.restrict_account(text, uuid, text, text, int) to authenticated;
revoke execute on function public.save_person_rights(uuid, text[], text, jsonb, text) from public, anon;
grant execute on function public.save_person_rights(uuid, text[], text, jsonb, text) to authenticated;
revoke execute on function public.moderate_content(text, uuid, text, text) from public, anon;
grant execute on function public.moderate_content(text, uuid, text, text) to authenticated;
revoke execute on function public.list_uses(text) from public, anon;
grant execute on function public.list_uses(text) to authenticated;
