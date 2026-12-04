-- =============================================================================
-- Task 9.2: focus_sessions — one row per finished Pomodoro "Tập trung" phase.
-- Written by the focus screen (Task 5.5) when a focus phase runs out; read by the
-- Thống kê page (Task 9.1) to show focus minutes per day and week.
-- Rows are append-only: users can add and read their own, never edit or delete,
-- so the statistics stay honest. ended_at is set by the database (server time).
-- =============================================================================

create table public.focus_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The task being worked on; kept as null if the task is deleted later.
  task_id    uuid references public.tasks (id) on delete set null,
  -- Length of the focus phase, same limits as the Pomodoro settings (1–90 minutes).
  minutes    smallint not null check (minutes between 1 and 90),
  ended_at   timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on table public.focus_sessions is
  'Finished Pomodoro focus phases (minutes, task, end time) for the statistics page.';

-- "My focus minutes since ..." (Thống kê).
create index focus_sessions_user_id_ended_at_idx on public.focus_sessions (user_id, ended_at);
-- Lets "on delete set null" find a task's sessions quickly.
create index focus_sessions_task_id_idx on public.focus_sessions (task_id);

-- -----------------------------------------------------------------------------
-- Row Level Security: own rows only; a session can only point at the user's own task.
-- -----------------------------------------------------------------------------
alter table public.focus_sessions enable row level security;

create policy "Users can view their own focus sessions"
  on public.focus_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can record their own focus sessions"
  on public.focus_sessions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      task_id is null
      or exists (
        select 1 from public.tasks
        where tasks.id = task_id and tasks.user_id = (select auth.uid())
      )
    )
  );

-- No update / delete policies: recorded sessions can't be changed.
-- Column privileges: users only choose the task and the minutes; the rest is defaulted.
revoke all on public.focus_sessions from anon, authenticated;
grant select on public.focus_sessions to authenticated;
grant insert (task_id, minutes) on public.focus_sessions to authenticated;
