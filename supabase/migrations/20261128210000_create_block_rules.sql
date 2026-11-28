-- =============================================================================
-- Task 5.1: block_rules table (focus mode: block a website at chosen times)
-- Example: block facebook.com (and its subdomains) Mon–Fri 08:00–11:30.
-- Times are wall-clock times in the user's timezone (profiles.timezone).
-- end_time < start_time means the window crosses midnight (e.g. 22:00 → 01:00).
-- Read by the web app (Task 5.2) and the Chrome extension (Task 5.3), both
-- with the user's own session, so RLS applies everywhere.
-- =============================================================================

create table public.block_rules (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Normalised hostname: lowercase, no scheme, no "www.", no path. Subdomains are blocked too.
  domain       text not null,
  -- ISO weekdays: 1 = Monday ... 7 = Sunday.
  days_of_week smallint[] not null,
  start_time   time not null,
  end_time     time not null,
  enabled      boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint block_rules_domain_format check (
    char_length(domain) <= 253
    and domain ~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$'
    and domain !~ '^www\.'
  ),
  constraint block_rules_days_valid check (
    cardinality(days_of_week) between 1 and 7
    and days_of_week <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
  ),
  constraint block_rules_window_not_empty check (start_time <> end_time),
  -- No two identical rules for the same user. The app stores days_of_week sorted and
  -- de-duplicated, so the same set of weekdays always compares equal.
  constraint block_rules_unique_rule unique (user_id, domain, days_of_week, start_time, end_time)
);

comment on table public.block_rules is
  'Focus-mode rules: block a domain (and subdomains) on chosen weekdays and times.';
comment on column public.block_rules.end_time is
  'Wall-clock time in the user''s timezone; earlier than start_time means the window crosses midnight.';

-- "My enabled rules" (web app list and the extension sync).
create index block_rules_user_id_enabled_idx on public.block_rules (user_id, enabled);

-- -----------------------------------------------------------------------------
-- Row Level Security: each user can only see and change their own rules.
-- -----------------------------------------------------------------------------
alter table public.block_rules enable row level security;

create policy "Users can view their own block rules"
  on public.block_rules for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own block rules"
  on public.block_rules for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own block rules"
  on public.block_rules for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own block rules"
  on public.block_rules for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Table privileges (defence in depth on top of RLS), same pattern as events/tasks:
-- anonymous visitors get nothing; signed-in users write only the editable columns.
-- -----------------------------------------------------------------------------
revoke all on public.block_rules from anon, authenticated;
grant select, delete on public.block_rules to authenticated;
grant insert (domain, days_of_week, start_time, end_time, enabled)
  on public.block_rules to authenticated;
grant update (domain, days_of_week, start_time, end_time, enabled)
  on public.block_rules to authenticated;

-- Reuse the updated_at trigger function from the profiles migration.
create trigger block_rules_set_updated_at
  before update on public.block_rules
  for each row execute function public.set_updated_at();
