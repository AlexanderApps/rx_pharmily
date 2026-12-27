-- Not applied yet. Adds only; safe with the current app.
--
-- The current app tries to do the first two of these itself after each message, but the
-- database refuses without an error: nobody may change a conversation, and people may only
-- change their own row in it. So the list never came in the right order, and nobody ever saw
-- that they had new messages.
--
--   1. A new message moves its conversation to the top.
--   2. It counts as new for the others, and brings the conversation back for someone who had
--      deleted it from their list.
--   3. Messages arrive in open apps at once, by the rules on who may read them.
--   4. Nobody can add themselves, or anyone else, to a conversation that isn't theirs. Until
--      now anyone who knew its id could, and then read it.

create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set last_message_at = greatest(last_message_at, new.created_at)
  where id = new.conversation_id;

  update public.conversation_participants
  set unread_count = unread_count + 1, deleted_at = null
  where conversation_id = new.conversation_id and user_id <> new.sender_id;

  -- Whoever writes has seen what is there. A member of a facility has no row until now.
  insert into public.conversation_participants (conversation_id, user_id, unread_count, last_read_at)
  values (new.conversation_id, new.sender_id, 0, new.created_at)
  on conflict (conversation_id, user_id)
  do update set unread_count = 0, last_read_at = excluded.last_read_at, deleted_at = null;

  return new;
end;
$$;

create trigger new_message_moves_conversation
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- What was sent before.
update public.conversations c
set last_message_at = m.last_at
from (select conversation_id, max(created_at) as last_at from public.messages group by conversation_id) m
where m.conversation_id = c.id and c.last_message_at < m.last_at;

create policy "people only join conversations that are theirs"
  on public.conversation_participants as restrictive for insert
  to authenticated
  with check (user_id = auth.uid() and public.can_access_conversation(conversation_id));

-- People may change their own messages, to delete them. Not to move them somewhere else.
create policy "messages stay in conversations that are theirs"
  on public.messages as restrictive for update
  to authenticated
  using (true)
  with check (public.can_access_conversation(conversation_id));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
