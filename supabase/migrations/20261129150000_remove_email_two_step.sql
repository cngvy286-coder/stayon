-- =============================================================================
-- Task 7.1 cancelled (29/11/2026): remove two-step verification from the database.
--
-- 20261129090000_require_mfa_when_enrolled.sql (authenticator app) and
-- 20261129120000_email_two_step.sql (email code) were applied while trying the
-- feature. The owner decided to keep password sign-in only, so this migration
-- removes what 20261129120000 added (20261129090000 was already undone by it).
-- The database ends up as before Task 7.1.
--
-- Safe: nobody turned the feature on (email_2fa_enabled is false for everyone),
-- so no access changes. The remaining "own rows only" RLS policies are untouched.
-- =============================================================================

drop policy "Email two-step verification required when enabled" on public.profiles;
drop policy "Email two-step verification required when enabled" on public.events;
drop policy "Email two-step verification required when enabled" on public.tasks;
drop policy "Email two-step verification required when enabled" on public.block_rules;

drop function public.set_email_2fa(boolean);
drop function public.two_step_satisfied();
drop function public.email_2fa_required();
drop function public.session_used_email();

alter table public.profiles drop column email_2fa_enabled;
