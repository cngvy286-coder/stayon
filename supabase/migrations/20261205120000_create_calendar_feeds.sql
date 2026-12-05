-- =============================================================================
-- Task 12.2: calendar_feeds — a secret link per user that calendar apps (Google
-- Calendar "From URL", iPhone subscribed calendars, Outlook) fetch to keep the
-- STAYON timetable up to date.
--
-- Only the SHA-256 hash of the link's token is stored; the token itself is shown
-- to the user once. Calendar apps are not signed in, so they read through
-- calendar_feed(token): a SECURITY DEFINER function that returns the calendar of
-- the one user whose token matches, and nothing else. No service_role key needed.
-- =============================================================================

create table public.calendar_feeds (
  -- One link per user; making a new link replaces the hash.
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Lower-case hex SHA-256 of the token (64 characters).
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

comment on table public.calendar_feeds is
  'Secret calendar subscription link per user (only the SHA-256 hash of its token is stored).';

-- Keep created_at = the moment the current link was made, also when it is replaced.
create function public.calendar_feeds_touch_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  return new;
end;
$$;

create trigger calendar_feeds_touch_created_at
  before update of token_hash on public.calendar_feeds
  for each row execute function public.calendar_feeds_touch_created_at();

revoke execute on function public.calendar_feeds_touch_created_at() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security: own row only.
-- -----------------------------------------------------------------------------
alter table public.calendar_feeds enable row level security;

create policy "Users can view their own calendar feed"
  on public.calendar_feeds for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own calendar feed"
  on public.calendar_feeds for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can replace their own calendar feed"
  on public.calendar_feeds for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can turn off their own calendar feed"
  on public.calendar_feeds for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Column privileges: users write the hash but never read it back (only whether a link
-- exists and when it was made). The upsert needs SELECT on user_id for ON CONFLICT.
revoke all on public.calendar_feeds from anon, authenticated;
grant select (user_id, created_at) on public.calendar_feeds to authenticated;
grant insert (token_hash) on public.calendar_feeds to authenticated;
grant update (token_hash) on public.calendar_feeds to authenticated;
grant delete on public.calendar_feeds to authenticated;

-- -----------------------------------------------------------------------------
-- calendar_feed(token): the calendar of the link's owner, for the .ics feed route.
-- Same content as the .ics download (Task 12.1): one-off events from 30 days ago,
-- weekly series not finished before today (user's time zone), open tasks with a
-- deadline. Unknown or malformed token -> null.
-- -----------------------------------------------------------------------------
create function public.calendar_feed(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  zone text;
begin
  -- Tokens are 32 random bytes in base64url (43 characters); reject anything else early.
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;

  select f.user_id into owner_id
    from public.calendar_feeds f
    where f.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if owner_id is null then
    return null;
  end if;

  select p.timezone into zone from public.profiles p where p.id = owner_id;
  if zone is null or not exists (select 1 from pg_catalog.pg_timezone_names t where t.name = zone) then
    zone := 'Asia/Ho_Chi_Minh';
  end if;

  return jsonb_build_object(
    'time_zone', zone,
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', e.id,
          'title', e.title,
          'note', e.note,
          'start_at', e.start_at,
          'end_at', e.end_at,
          'color', e.color,
          'repeat_days', e.repeat_days,
          'repeat_until', e.repeat_until,
          'remind_before_minutes', e.remind_before_minutes
        ) order by e.start_at)
      from public.events e
      where e.user_id = owner_id
        and (
          (e.repeat_days is null and e.end_at >= now() - interval '30 days')
          or (
            e.repeat_days is not null
            and (e.repeat_until is null or e.repeat_until >= (now() at time zone zone)::date)
          )
        )
    ), '[]'::jsonb),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', t.id,
          'title', t.title,
          'note', t.note,
          'due_at', t.due_at,
          'remind_before_minutes', t.remind_before_minutes
        ) order by t.due_at)
      from public.tasks t
      where t.user_id = owner_id
        and t.status <> 'done'
        and t.due_at is not null
    ), '[]'::jsonb)
  );
end;
$$;

comment on function public.calendar_feed(text) is
  'Calendar (events + open task deadlines) of the user whose calendar_feeds token matches; null otherwise.';

revoke execute on function public.calendar_feed(text) from public;
grant execute on function public.calendar_feed(text) to anon, authenticated;
