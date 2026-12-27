-- Not applied yet. Adds only; the current app keeps sending and showing its own photos.
--
-- Until now chat photos went into the public "app-images" storage: anyone with a photo's
-- address can open it, and anyone signed in can list them all.
--
--   1. Photos and videos sent from the new app go into a private place of their own. Only
--      people who can read the chat can open them.
--   2. Nobody can list other people's chat photos in the old place any more.
--
-- What the current app sent, and still sends, stays open to whoever has its address: the
-- current app can't show private photos. Those can be moved once everyone has the new app.
-- Until then the current app shows an empty picture for a photo sent from the new one.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 20971520, array['image/*', 'video/*'])
on conflict (id) do nothing;

-- Files are named {conversation}/{who sent it}/{file}. A policy is asked about the files of
-- every other place too, so a name of another shape has to give false and not an error.
create or replace function public.can_open_chat_file(file_bucket text, file_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if file_bucket <> 'chat-media' then
    return false;
  end if;
  return public.can_access_conversation(split_part(file_name, '/', 1)::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;

create policy "chat files opened by people in the chat"
  on storage.objects for select
  to authenticated
  using (public.can_open_chat_file(bucket_id, name));

create policy "chat files sent by people in the chat"
  on storage.objects for insert
  to authenticated
  with check (public.can_open_chat_file(bucket_id, name) and split_part(name, '/', 2) = auth.uid()::text);

create policy "chat files deleted by whoever sent them"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'chat-media' and split_part(name, '/', 2) = auth.uid()::text);

create policy "chat photos in the shared place can't be listed"
  on storage.objects as restrictive for select
  to authenticated
  using (
    bucket_id <> 'app-images'
    or split_part(name, '/', 1) <> 'chat'
    or split_part(name, '/', 2) = auth.uid()::text
    or public.is_admin()
  );
