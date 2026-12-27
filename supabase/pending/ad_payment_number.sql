-- Not applied yet. Adds only; the current app doesn't read it.
--
-- Where people send the money for an ad. The number is a placeholder that nobody can pay
-- to. Put the real one in here before applying this, or change it any time after, in the
-- SQL editor:
--
--   update public.app_settings
--      set value = '{"number": "024 123 4567", "name": "Your name"}'
--    where key = 'ad_payment';

insert into public.app_settings (key, value)
values ('ad_payment', '{"number": "000 000 0000", "name": "RxPharmily"}')
on conflict (key) do nothing;
