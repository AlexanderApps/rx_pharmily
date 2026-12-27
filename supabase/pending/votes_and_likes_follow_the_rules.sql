-- Not applied yet. Adds only; safe with the current app, which never offers a vote on a
-- closed poll, and doesn't show Community to people without these permissions.
--
-- Reading, posting and commenting are already refused by the database
-- (20261225000200 and 20261225000700). Likes and votes were left out: they are written by
-- database functions, which policies don't hold back. So
--   * a poll that had closed still took votes, and
--   * someone without "posts.react" could like and vote by asking the database directly.
--
-- A trigger sees every row on its way in, whichever way it came.

create or replace function public.check_community_reaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_closes_at timestamptz;
begin
  -- Rows that go because their post or person goes, and work by the server itself.
  if pg_trigger_depth() > 1 or auth.uid() is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if not public.user_has_permission(auth.uid(), 'posts.react') then
    raise exception 'You may not react to posts' using errcode = '42501';
  end if;

  if tg_table_name = 'poll_votes' then
    select closes_at into v_closes_at
    from public.polls
    where id = case when tg_op = 'DELETE' then old.poll_id else new.poll_id end;
    if v_closes_at <= now() then
      raise exception 'This poll is closed' using errcode = '42501';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger check_poll_vote
  before insert or update or delete on public.poll_votes
  for each row execute function public.check_community_reaction();

create trigger check_post_like
  before insert on public.post_likes
  for each row execute function public.check_community_reaction();
