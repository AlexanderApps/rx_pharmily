-- ============================================================================
-- Make the database enforce verification for posting, applying and commenting
-- ============================================================================
-- The app hides these from unverified accounts, but the insert policies only
-- checked "is this row yours", so anyone signed in could call the API and post
-- a job, apply, submit an ad, or post and comment in the community.

-- ----------------------------------------------------------------------
-- 1. Nobody can give themselves a role.
-- "users update own profile" lets people edit their own row, and nothing
-- protected profiles.roles, so an ordinary user could add 'pharmacist' or
-- 'admin' to it and pass every user_has_permission() check. Without this the
-- policies below would mean nothing.
--
-- Named to sort before trg_sync_account_role_into_roles, which adjusts roles
-- itself when account_role changes (already superadmin-only).
-- auth.uid() is null for the service role and the SQL editor.
-- ----------------------------------------------------------------------
create or replace function public.protect_roles_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.roles is distinct from old.roles
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only an admin can change roles.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profiles_roles on public.profiles;
create trigger protect_profiles_roles
  before update on public.profiles
  for each row execute function public.protect_roles_column();

-- ----------------------------------------------------------------------
-- 2. Verified pharmacy support staff keep applying to jobs.
-- The app never checked jobs.apply, so they can apply today without holding
-- it. An existing row (a superadmin's own choice) is left alone.
-- ----------------------------------------------------------------------
insert into public.role_permissions (role, permission_key, granted)
values ('pss', 'jobs.apply', true)
on conflict (role, permission_key) do nothing;

-- ----------------------------------------------------------------------
-- 3. Creating needs the same permission the app asks for.
-- ----------------------------------------------------------------------
drop policy if exists "users post jobs" on public.jobs;
create policy "users post jobs"
  on public.jobs for insert
  to authenticated
  with check (
    posted_by = auth.uid()
    and public.user_has_permission(auth.uid(), 'jobs.post')
  );

drop policy if exists "users apply to jobs" on public.job_applications;
create policy "users apply to jobs"
  on public.job_applications for insert
  to authenticated
  with check (
    applicant_id = auth.uid()
    and public.user_has_permission(auth.uid(), 'jobs.apply')
  );

drop policy if exists "users create ads" on public.ads;
create policy "users create ads"
  on public.ads for insert
  to authenticated
  with check (
    advertiser_id = auth.uid()
    and public.user_has_permission(auth.uid(), 'ads.create')
  );

drop policy if exists "users create own posts" on public.posts;
create policy "users create own posts"
  on public.posts for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.user_has_permission(auth.uid(), 'posts.create')
  );

drop policy if exists "users create own comments" on public.comments;
create policy "users create own comments"
  on public.comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.user_has_permission(auth.uid(), 'posts.comment')
  );
