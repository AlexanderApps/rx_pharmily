-- Not applied yet. Safe with the current app and the ERPNext connector.
--
-- Two things the apps never do, but the database allows to anyone who talks to it directly:
--   1. A supplier can send or change a quote after the deadline, or after the award.
--   2. The facility that asked can change a supplier's prices and terms. The policy that
--      lets it award covers the whole row.
--
-- After this:
--   - A quote, its items and its costs can only be added or changed while the request is
--     open: published, before the deadline, not removed. The rows of a quote get five
--     minutes more, because they are saved right after the quote itself.
--   - Whoever asked can only change a quote's status, and a supplier can't set the outcome.
--   - A quote can't be moved to another request or another supplier.
-- Admins and the server itself are not limited. No existing row is changed.
--
-- To undo:
--   drop trigger guard_quotes on public.rxrfq_responses;
--   drop trigger guard_quotes on public.rxrfq_response_items;
--   drop trigger guard_quotes on public.rxrfq_additional_costs;
--   drop function public.guard_quotes();

create or replace function public.guard_quotes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quote public.rxrfq_responses%rowtype;
  v_request public.rxrfqs%rowtype;
  v_grace interval := '0';
begin
  if auth.uid() is null or public.is_admin() then
    return coalesce(new, old);
  end if;

  if tg_table_name = 'rxrfq_responses' then
    v_quote := coalesce(new, old);
  else
    select * into v_quote from public.rxrfq_responses
     where id = (to_jsonb(coalesce(new, old)) ->> 'response_id')::uuid;
    v_grace := '5 minutes';
  end if;
  select * into v_request from public.rxrfqs where id = v_quote.rxrfq_id;

  if tg_table_name = 'rxrfq_responses' and tg_op = 'UPDATE' then
    if new.rxrfq_id <> old.rxrfq_id or new.vendor_facility_id <> old.vendor_facility_id then
      raise exception 'A quote can''t be moved to another request or supplier.';
    end if;

    if public.is_facility_member(v_request.facility_id) then
      -- Whoever asked: the outcome and nothing else.
      if to_jsonb(new) - 'status' = to_jsonb(old) - 'status' then
        return new;
      end if;
      if not public.is_facility_member(old.vendor_facility_id) then
        raise exception 'Only the supplier can change a quote.';
      end if;
    elsif new.status <> old.status and new.status in ('accepted', 'rejected') then
      raise exception 'Only the facility that asked can decide on a quote.';
    end if;
  end if;

  if v_request.id is null
     or v_request.status <> 'published'
     or v_request.submission_deadline <= now() - v_grace
     or v_request.is_removed
     or v_request.deleted_at is not null then
    raise exception 'This request is closed for quotes.';
  end if;
  return coalesce(new, old);
end;
$$;

-- Only the triggers run it.
revoke all on function public.guard_quotes() from public, anon, authenticated;

drop trigger if exists guard_quotes on public.rxrfq_responses;
create trigger guard_quotes
  before insert or update on public.rxrfq_responses
  for each row execute function public.guard_quotes();

drop trigger if exists guard_quotes on public.rxrfq_response_items;
create trigger guard_quotes
  before insert or update or delete on public.rxrfq_response_items
  for each row execute function public.guard_quotes();

drop trigger if exists guard_quotes on public.rxrfq_additional_costs;
create trigger guard_quotes
  before insert or update or delete on public.rxrfq_additional_costs
  for each row execute function public.guard_quotes();
