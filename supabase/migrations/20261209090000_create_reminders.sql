-- =============================================================================
-- Task 16.1: reminders — the user's own reminders, not tied to an event or a task
-- ("Uống nước lúc 15:00 hằng ngày"). Shown on the Nhắc nhở page, in the open tab
-- (Task 4.2) and as push notifications (Task 4.3), like event / task reminders.
--
-- remind_at is the first time it fires (UTC). A repeating reminder fires again at
-- the same LOCAL time (the user's profile timezone) on the days its repeat allows.
-- =============================================================================

create table public.reminders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 100),
  note       text check (char_length(note) <= 1000),
  remind_at  timestamptz not null,
  -- null = once; daily; weekdays = Monday to Friday; weekly = same weekday as remind_at.
  repeat     text check (repeat in ('daily', 'weekdays', 'weekly')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.reminders is
  'User-made reminders (once / daily / weekdays / weekly), Task 16.1.';
comment on column public.reminders.remind_at is
  'First time the reminder fires; repeats keep the same local time of day.';

-- "My reminders" and the every-minute push job (by user, by time).
create index reminders_user_id_remind_at_idx on public.reminders (user_id, remind_at);

-- -----------------------------------------------------------------------------
-- Row Level Security: own rows only.
-- -----------------------------------------------------------------------------
alter table public.reminders enable row level security;

create policy "Users can view their own reminders"
  on public.reminders for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own reminders"
  on public.reminders for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own reminders"
  on public.reminders for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own reminders"
  on public.reminders for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Column privileges: users only write the reminder fields; ids and times are defaulted.
revoke all on public.reminders from anon, authenticated;
grant select, delete on public.reminders to authenticated;
grant insert (title, note, remind_at, repeat) on public.reminders to authenticated;
grant update (title, note, remind_at, repeat) on public.reminders to authenticated;

-- Reuse the updated_at trigger function from the profiles migration.
create trigger reminders_set_updated_at
  before update on public.reminders
  for each row execute function public.set_updated_at();
