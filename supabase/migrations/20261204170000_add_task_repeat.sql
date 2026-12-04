-- =============================================================================
-- Task 10.2: repeating tasks.
-- A task with "repeat" set creates its next occurrence when it is marked done:
-- same title, note, priority, reminder, repeat and checklist steps (unticked),
-- with the next deadline at the same local time (profiles.timezone) that is
-- still in the future. All occurrences share series_id, and a series never has
-- more than one open occurrence, so ticking done → undone → done can't duplicate.
-- =============================================================================

alter table public.tasks
  -- daily | weekdays (Mon–Fri) | weekly | monthly; null = one-off.
  add column repeat    text check (repeat in ('daily', 'weekdays', 'weekly', 'monthly')),
  -- Shared by every occurrence of a repeating task; set by the database.
  add column series_id uuid,
  add constraint tasks_repeat_needs_due_at check (repeat is null or due_at is not null);

comment on column public.tasks.repeat is
  'How the task repeats once done: daily, weekdays, weekly, monthly; null = one-off.';
comment on column public.tasks.series_id is
  'Id shared by all occurrences of a repeating task (the first occurrence''s id).';

-- "Is there already an open occurrence of this series?"
create index tasks_series_id_idx on public.tasks (series_id) where series_id is not null;

-- -----------------------------------------------------------------------------
-- A task that starts repeating gets its own id as series id.
-- -----------------------------------------------------------------------------
create function public.set_task_series_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.repeat is not null and new.series_id is null then
    new.series_id := new.id;
  end if;
  return new;
end;
$$;

create trigger tasks_set_series_id
  before insert or update of repeat on public.tasks
  for each row execute function public.set_task_series_id();

-- -----------------------------------------------------------------------------
-- Next deadline after "after": same local wall-clock time in time_zone.
-- Monthly keeps the original day of month where it exists (31/01 → 28/02 → 31/03).
-- -----------------------------------------------------------------------------
create function public.next_task_due(
  due timestamptz,
  repeat text,
  time_zone text,
  after timestamptz
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  base timestamp := due at time zone time_zone;
  local timestamp := base;
  n integer := 0;
begin
  loop
    n := n + 1;
    if repeat = 'daily' then
      local := base + make_interval(days => n);
    elsif repeat = 'weekly' then
      local := base + make_interval(days => 7 * n);
    elsif repeat = 'monthly' then
      local := base + make_interval(months => n);
    elsif repeat = 'weekdays' then
      local := local + interval '1 day';
      while extract(isodow from local) > 5 loop
        local := local + interval '1 day';
      end loop;
    else
      return null;
    end if;

    exit when (local at time zone time_zone) > after;
    -- Safety net for very old deadlines (≈ 27 years of daily steps).
    if n >= 10000 then
      return null;
    end if;
  end loop;

  return local at time zone time_zone;
end;
$$;

-- -----------------------------------------------------------------------------
-- When a repeating task becomes done, add its next occurrence (unless one is
-- already open). Runs as the table owner so it can fill series_id and copy the
-- steps, but only ever writes rows for the same user as the finished task.
-- -----------------------------------------------------------------------------
create function public.create_next_task_occurrence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  time_zone text;
  next_due timestamptz;
  next_id uuid;
begin
  if exists (
    select 1 from public.tasks
    where series_id = new.series_id and id <> new.id and status <> 'done'
  ) then
    return null;
  end if;

  select p.timezone into time_zone from public.profiles p where p.id = new.user_id;
  next_due := public.next_task_due(
    new.due_at, new.repeat, coalesce(time_zone, 'Asia/Ho_Chi_Minh'), now()
  );
  if next_due is null then
    return null;
  end if;

  insert into public.tasks
    (user_id, title, note, due_at, priority, remind_before_minutes, repeat, series_id)
  values
    (new.user_id, new.title, new.note, next_due, new.priority, new.remind_before_minutes,
     new.repeat, new.series_id)
  returning id into next_id;

  insert into public.task_steps (task_id, user_id, title)
  select next_id, new.user_id, s.title
  from public.task_steps s
  where s.task_id = new.id
  order by s.position;

  return null;
end;
$$;

-- Only the trigger calls these; nobody needs them through the API.
revoke execute on function public.create_next_task_occurrence() from public, anon, authenticated;
revoke execute on function public.next_task_due(timestamptz, text, text, timestamptz)
  from public, anon, authenticated;

create trigger tasks_create_next_occurrence
  after update of status on public.tasks
  for each row
  when (new.status = 'done' and old.status is distinct from 'done' and new.repeat is not null)
  execute function public.create_next_task_occurrence();

-- Column privileges (Task 3.1): users choose "repeat"; series_id stays database-only.
grant insert (repeat), update (repeat) on public.tasks to authenticated;
