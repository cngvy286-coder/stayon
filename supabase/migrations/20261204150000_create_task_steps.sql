-- =============================================================================
-- Task 10.1: task_steps — the checklist inside a task ("Việc con").
-- Each task can have up to 20 small steps that the user ticks one by one.
-- The database numbers the steps (position) in the order they are added and
-- refuses a 21st step, so the app only sends the task and the step's text.
-- =============================================================================

create table public.task_steps (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 200),
  done       boolean not null default false,
  -- 1, 2, 3… within the task, set by the trigger below.
  position   smallint not null,
  created_at timestamptz not null default now(),
  unique (task_id, position)
);

comment on table public.task_steps is
  'Checklist steps of a task (max 20 per task), in the order they were added.';

-- The unique (task_id, position) index also serves "the steps of these tasks, in order".

-- -----------------------------------------------------------------------------
-- Numbering + the 20-step limit.
-- -----------------------------------------------------------------------------
create function public.task_steps_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  step_count integer;
  last_position integer;
begin
  select count(*), coalesce(max(position), 0)
    into step_count, last_position
    from public.task_steps
    where task_id = new.task_id;

  if step_count >= 20 then
    raise exception 'task_steps_limit: a task can have at most 20 steps'
      using errcode = 'check_violation';
  end if;

  new.position := last_position + 1;
  return new;
end;
$$;

create trigger task_steps_before_insert
  before insert on public.task_steps
  for each row execute function public.task_steps_before_insert();

-- -----------------------------------------------------------------------------
-- Row Level Security: own steps only, and only on the user's own tasks.
-- -----------------------------------------------------------------------------
alter table public.task_steps enable row level security;

create policy "Users can view their own task steps"
  on public.task_steps for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add steps to their own tasks"
  on public.task_steps for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.tasks
      where tasks.id = task_id and tasks.user_id = (select auth.uid())
    )
  );

create policy "Users can tick their own task steps"
  on public.task_steps for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own task steps"
  on public.task_steps for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Column privileges: users choose the task and the text when adding, and can only
-- change "done" afterwards. Everything else comes from defaults and the trigger.
revoke all on public.task_steps from anon, authenticated;
grant select, delete on public.task_steps to authenticated;
grant insert (task_id, title) on public.task_steps to authenticated;
grant update (done) on public.task_steps to authenticated;
