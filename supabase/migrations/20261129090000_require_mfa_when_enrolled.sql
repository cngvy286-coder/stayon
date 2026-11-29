-- =============================================================================
-- Task 7.1: two-step verification (TOTP) is enforced in the database too.
--
-- A user who has turned on two-step verification (a verified factor in
-- auth.mfa_factors) can only read or change their data with a session that
-- also passed the 6-digit code (JWT claim aal = 'aal2'). Users without it are
-- unaffected. A stolen password alone therefore gives no data through the API,
-- even if someone skips the web app.
--
-- The new policies are RESTRICTIVE: they are combined with AND on top of the
-- existing "own rows only" policies, so they only ever narrow access.
-- =============================================================================

-- True when the current session is allowed to use the data:
-- either the user has no verified factor, or the session reached aal2.
-- SECURITY DEFINER so it can read auth.mfa_factors; it only looks at the caller's own factors.
create function public.mfa_requirement_met()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    or not exists (
      select 1
      from auth.mfa_factors as factor
      where factor.user_id = (select auth.uid())
        and factor.status = 'verified'
    );
$$;

comment on function public.mfa_requirement_met() is
  'RLS helper: false when the user has two-step verification on but the session has not entered the code.';

revoke all on function public.mfa_requirement_met() from public, anon;
grant execute on function public.mfa_requirement_met() to authenticated;

-- -----------------------------------------------------------------------------
-- Restrictive policies (AND-ed with the existing ones) on every table with user data.
-- -----------------------------------------------------------------------------
create policy "Two-step verification required when enabled"
  on public.profiles as restrictive for all
  to authenticated
  using ((select public.mfa_requirement_met()))
  with check ((select public.mfa_requirement_met()));

create policy "Two-step verification required when enabled"
  on public.events as restrictive for all
  to authenticated
  using ((select public.mfa_requirement_met()))
  with check ((select public.mfa_requirement_met()));

create policy "Two-step verification required when enabled"
  on public.tasks as restrictive for all
  to authenticated
  using ((select public.mfa_requirement_met()))
  with check ((select public.mfa_requirement_met()));

create policy "Two-step verification required when enabled"
  on public.block_rules as restrictive for all
  to authenticated
  using ((select public.mfa_requirement_met()))
  with check ((select public.mfa_requirement_met()));
