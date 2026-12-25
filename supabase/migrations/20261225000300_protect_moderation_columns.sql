-- ============================================================================
-- Only admins can change moderation status, ratings and phone approval
-- ============================================================================
-- People may update their own profile, and owners their own facility or
-- organization. That is a whole-row permission, so a direct API call could
-- also lift your own ban or suspension, set your own rating, or mark your
-- phone approved/verified.
--
-- This only stops direct edits by signed-in people. It is deliberately NOT
-- security definer: current_user is then 'authenticated' for a direct edit,
-- but the owner inside trusted functions (handle_rating_change,
-- clear_expired_suspensions) and 'service_role' for edge functions
-- (phone-verification), and those must keep working.
--
-- Changing your phone number still works: this trigger sorts before
-- trg_clear_phone_verification, which then clears the approval itself.

create or replace function public.protect_moderation_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_admin() then
    return new;
  end if;

  if (new.is_banned, new.is_suspended, new.suspended_until, new.moderation_reason)
     is distinct from
     (old.is_banned, old.is_suspended, old.suspended_until, old.moderation_reason) then
    raise exception 'Only an admin can change a ban or suspension.';
  end if;

  if (new.avg_rating, new.rating_count) is distinct from (old.avg_rating, old.rating_count) then
    raise exception 'Ratings are calculated and can''t be edited.';
  end if;

  if (new.phone_admin_approved, new.phone_verified_at)
     is distinct from
     (old.phone_admin_approved, old.phone_verified_at) then
    raise exception 'Only an admin can approve a phone number.';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profiles_moderation on public.profiles;
create trigger protect_profiles_moderation
  before update on public.profiles
  for each row execute function public.protect_moderation_columns();

drop trigger if exists protect_facilities_moderation on public.facilities;
create trigger protect_facilities_moderation
  before update on public.facilities
  for each row execute function public.protect_moderation_columns();

drop trigger if exists protect_organizations_moderation on public.organizations;
create trigger protect_organizations_moderation
  before update on public.organizations
  for each row execute function public.protect_moderation_columns();
