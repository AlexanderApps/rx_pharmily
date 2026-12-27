-- Not applied yet. Adds only; safe with the current app, which always sends new ads as
-- 'pending' with a 'pending' payment.
--
-- Closes three ways around paying for an ad:
--   * "users create ads" checks who posts, not the status, so an ad could be sent
--     straight in as 'approved'.
--   * "users create their own payments" has the same gap: a payment could be sent in as 'paid'.
--   * 20260901000001_ad_moderation_and_reports.sql replaced the policy that refused to
--     approve an unpaid ad with one that doesn't look at the payment.
--
-- Restrictive policies are checked on top of the ones that are there.

create or replace function public.is_own_payment(p_payment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.payments where id = p_payment_id and initiated_by = auth.uid()
  );
$$;

create policy "new ads wait for payment and review"
  on public.ads as restrictive for insert
  to authenticated
  with check (
    status = 'pending'
    and starts_at is null
    and expires_at is null
    and reviewed_by is null
    and public.is_own_payment(payment_id)
  );

create policy "new payments are not paid yet"
  on public.payments as restrictive for insert
  to authenticated
  with check (
    status = 'pending'
    and amount_paid is null
    and paid_at is null
    and reviewed_by is null
  );

create policy "only paid ads go live"
  on public.ads as restrictive for update
  to authenticated
  using (true)
  with check (status <> 'approved' or public.ad_payment_is_paid(payment_id));
