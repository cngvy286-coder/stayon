-- =============================================================================
-- Task 7.1 (revised): two-step verification by EMAIL CODE instead of an
-- authenticator app.
--
-- Replaces 20261129090000_require_mfa_when_enrolled.sql (TOTP). That migration
-- is already applied, so it is undone here rather than edited.
--
-- How it works:
-- - profiles.email_2fa_enabled: the user turned two-step verification on.
-- - Signing in with a password gives a JWT whose `amr` claim is "password".
--   Entering the code emailed by Supabase (verifyOtp, type "email") gives a new
--   session whose `amr` is "otp".
-- - For users who turned it on, RLS only lets sessions that went through the
--   email (any method other than "password") read or change data. A stolen
--   password alone therefore gives no data, even through the API.
-- - Users can't change the flag directly (no column grant); set_email_2fa()
--   does it, and only from a session that just went through the email.
-- The new policies are RESTRICTIVE (AND-ed with the existing "own rows only"
-- policies), so they only ever narrow access.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Undo the authenticator-app (TOTP) version.
-- -----------------------------------------------------------------------------
drop policy "Two-step verification required when enabled" on public.profiles;
drop policy "Two-step verification required when enabled" on public.events;
drop policy "Two-step verification required when enabled" on public.tasks;
drop policy "Two-step verification required when enabled" on public.block_rules;
drop function public.mfa_requirement_met();

-- -----------------------------------------------------------------------------
-- 2. The flag. Readable by the user (select is granted on the whole table);
--    not updatable directly: the existing column grant only covers
--    display_name, avatar_url and timezone.
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column email_2fa_enabled boolean not null default false;

comment on column public.profiles.email_2fa_enabled is
  'Two-step verification: sign-in also needs a code sent to the email. Change it with set_email_2fa().';

-- -----------------------------------------------------------------------------
-- 3. Helpers. SECURITY DEFINER so they work even when RLS hides the profile
--    row from a password-only session; each only looks at the caller's own row.
-- -----------------------------------------------------------------------------

-- The current session went through the user's email (code, magic link or
-- reset link), i.e. its amr claim has a method other than "password".
create function public.session_used_email()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) as entry
    where coalesce(entry ->> 'method', entry #>> '{}') <> 'password'
  );
$$;

-- The caller turned two-step verification on.
create function public.email_2fa_required()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.email_2fa_enabled from public.profiles as p where p.id = (select auth.uid())),
    false
  );
$$;

-- RLS check: two-step verification is off, or this session went through the email.
create function public.two_step_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.email_2fa_required() or public.session_used_email();
$$;

-- Turn two-step verification on or off. Only from a session that just
-- entered an emailed code, so the user can receive the codes (no lock-out)
-- and someone at an unlocked computer can't turn it off.
create function public.set_email_2fa(enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not public.session_used_email() then
    raise exception 'Enter the code sent to your email first' using errcode = '42501';
  end if;

  update public.profiles
  set email_2fa_enabled = enabled
  where id = (select auth.uid());
end;
$$;

comment on function public.set_email_2fa(boolean) is
  'Turns email two-step verification on/off for the caller; requires a session that used an emailed code.';

revoke all on function public.session_used_email() from public, anon;
revoke all on function public.email_2fa_required() from public, anon;
revoke all on function public.two_step_satisfied() from public, anon;
revoke all on function public.set_email_2fa(boolean) from public, anon;
grant execute on function public.session_used_email() to authenticated;
grant execute on function public.email_2fa_required() to authenticated;
grant execute on function public.two_step_satisfied() to authenticated;
grant execute on function public.set_email_2fa(boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Restrictive policies on every table with user data.
-- -----------------------------------------------------------------------------
create policy "Email two-step verification required when enabled"
  on public.profiles as restrictive for all
  to authenticated
  using ((select public.two_step_satisfied()))
  with check ((select public.two_step_satisfied()));

create policy "Email two-step verification required when enabled"
  on public.events as restrictive for all
  to authenticated
  using ((select public.two_step_satisfied()))
  with check ((select public.two_step_satisfied()));

create policy "Email two-step verification required when enabled"
  on public.tasks as restrictive for all
  to authenticated
  using ((select public.two_step_satisfied()))
  with check ((select public.two_step_satisfied()));

create policy "Email two-step verification required when enabled"
  on public.block_rules as restrictive for all
  to authenticated
  using ((select public.two_step_satisfied()))
  with check ((select public.two_step_satisfied()));
