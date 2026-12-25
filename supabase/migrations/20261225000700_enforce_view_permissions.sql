-- ============================================================================
-- Locked content can only be read with the matching permission
-- ============================================================================
-- The app shows "Verification required" for RxRFQs, donations, MediScope, jobs
-- and the community, but the database still sent all of it to any signed-in
-- account. These policies are restrictive: they only take access away, on top
-- of the existing rules (visibility scope, drafts, deleted, banned facility).
--
-- Still readable without the permission:
--   * your own items and your facility's;
--   * items you applied to, or your facility responded to (My Responses);
--   * everything, for admins and for a facility's linked ERP connector.
-- Ads stay public: the home feed shows them to everyone.
-- Item lists (rxrfq_items, donation_items) follow their parent by themselves.

-- Holds the permission and isn't banned or suspended.
create or replace function public.can_browse(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
      or (public.user_has_permission(auth.uid(), p_key) and not public.is_account_restricted())
      -- Linked by an admin, not merely is_connector: any new account can get
      -- that flag by asking for an ERP connection.
      or public.erp_my_facility() is not null;
$$;

-- Security definer, so the policies below don't loop through the response
-- tables' own policies, which read the parent again.
create or replace function public.has_responded_to(p_type text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case p_type
    when 'rxrfq' then exists (
      select 1 from public.rxrfq_responses r
      where r.rxrfq_id = p_id and public.is_facility_member(r.vendor_facility_id))
    when 'donation' then exists (
      select 1 from public.donation_responses r
      where r.donation_id = p_id and public.is_facility_member(r.responder_facility_id))
    when 'mediscope' then exists (
      select 1 from public.mediscope_responses r
      where r.request_id = p_id and public.is_facility_member(r.vendor_facility_id))
    when 'job' then exists (
      select 1 from public.job_applications a
      where a.job_id = p_id and a.applicant_id = auth.uid())
    else false
  end;
$$;

-- (select ...) makes Postgres check the permission once per query, not per row.
drop policy if exists "rxrfqs need the view permission" on public.rxrfqs;
create policy "rxrfqs need the view permission"
  on public.rxrfqs as restrictive for select
  to authenticated
  using (
    (select public.can_browse('rxrfq.view'))
    or created_by = auth.uid()
    or public.is_facility_member(facility_id)
    or public.has_responded_to('rxrfq', id)
  );

drop policy if exists "donations need the view permission" on public.donations;
create policy "donations need the view permission"
  on public.donations as restrictive for select
  to authenticated
  using (
    (select public.can_browse('donations.view'))
    or created_by = auth.uid()
    or public.is_facility_member(facility_id)
    or public.has_responded_to('donation', id)
  );

drop policy if exists "mediscope_requests need the view permission" on public.mediscope_requests;
create policy "mediscope_requests need the view permission"
  on public.mediscope_requests as restrictive for select
  to authenticated
  using (
    (select public.can_browse('mediscope.view'))
    or created_by = auth.uid()
    or public.is_facility_member(facility_id)
    or public.has_responded_to('mediscope', id)
  );

drop policy if exists "jobs need the view permission" on public.jobs;
create policy "jobs need the view permission"
  on public.jobs as restrictive for select
  to authenticated
  using (
    (select public.can_browse('jobs.view'))
    or posted_by = auth.uid()
    or public.has_responded_to('job', id)
  );

drop policy if exists "posts need the view permission" on public.posts;
create policy "posts need the view permission"
  on public.posts as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or author_id = auth.uid()
  );

drop policy if exists "comments need the view permission" on public.comments;
create policy "comments need the view permission"
  on public.comments as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or author_id = auth.uid()
  );

-- The parts of a post: with the permission, or when you can see the post itself.
drop policy if exists "post_media need the view permission" on public.post_media;
create policy "post_media need the view permission"
  on public.post_media as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "news_articles need the view permission" on public.news_articles;
create policy "news_articles need the view permission"
  on public.news_articles as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "polls need the view permission" on public.polls;
create policy "polls need the view permission"
  on public.polls as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "post_likes need the view permission" on public.post_likes;
create policy "post_likes need the view permission"
  on public.post_likes as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.posts p where p.id = post_id)
  );

drop policy if exists "poll_options need the view permission" on public.poll_options;
create policy "poll_options need the view permission"
  on public.poll_options as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.polls pl where pl.id = poll_id)
  );

drop policy if exists "poll_votes need the view permission" on public.poll_votes;
create policy "poll_votes need the view permission"
  on public.poll_votes as restrictive for select
  to authenticated
  using (
    (select public.can_browse('posts.view'))
    or exists (select 1 from public.polls pl where pl.id = poll_id)
  );
