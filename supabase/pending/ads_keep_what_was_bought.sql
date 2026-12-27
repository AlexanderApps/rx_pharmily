-- Not applied yet. Adds only; safe with the current app. Goes with
-- ads_wait_for_payment_and_review.sql, in either order.
--
-- An advertiser may correct an ad that waits or was rejected. The policy for that lets them
-- change every column, so also the plan and the payment: 90 days for the price of 7, or one
-- payment for two ads.

-- One payment is for one ad.
create unique index if not exists ads_one_payment_each on public.ads (payment_id);

-- Correcting an ad changes what it says, not what was bought.
create or replace function public.keep_ad_purchase()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() and (
    new.advertiser_id, new.payment_id, new.plan_id, new.plan_name, new.plan_duration_days, new.plan_price, new.plan_currency
  ) is distinct from (
    old.advertiser_id, old.payment_id, old.plan_id, old.plan_name, old.plan_duration_days, old.plan_price, old.plan_currency
  ) then
    raise exception 'The plan and payment of an ad can''t be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger keep_ad_purchase
  before update on public.ads
  for each row execute function public.keep_ad_purchase();
