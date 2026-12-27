-- Not applied yet. This one REMOVES something: the older of two versions of the function that
-- starts a chat. Nothing uses it on purpose.
--
-- 20260953000000_organization_group_chat.sql meant to replace start_conversation, but it added
-- a parameter, and to the database that makes another function beside the first. The current app
-- names only the parameters both of them have, so the database can't tell which one is meant
-- and refuses ("Could not choose the best candidate function"). Starting a new chat with a
-- person or a facility then fails. Existing chats are not affected.
--
-- With one version left, the same calls work again. The new app names every parameter, so it
-- works either way.

drop function if exists public.start_conversation(
  uuid, uuid, chat_linked_entity_type, uuid, text, text, text, text
);
