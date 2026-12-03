-- =============================================================================
-- Task 4.3: Web Push — reminders even when STAYON is closed.
--
-- push_subscriptions: one row per device (browser / iPhone home-screen app) on which
--   the user turned on push in Cài đặt. Written by the user's own session.
-- push_deliveries: which reminder was already pushed, so each one is sent only once.
--   Only the server (secret key, bypasses RLS) reads and writes it.
-- Cron: every minute Supabase calls POST /api/push/send on Vercel, which sends the
--   reminders that are due. The URL and the shared secret come from Supabase Vault
--   (entered by hand, see docs/push.md), so no secret is stored in this repo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Devices
-- -----------------------------------------------------------------------------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Push service URL of this device. Unguessable: knowing it proves you hold the device.
  endpoint   text not null unique,
  -- Keys the browser gave us to encrypt messages for it (base64url).
  p256dh     text not null,
  auth       text not null,
  -- Shown to the user later if needed ("Chrome trên Windows"); informational only.
  user_agent text,
  created_at timestamptz not null default now(),

  constraint push_subscriptions_endpoint_https check (
    endpoint ~ '^https://' and char_length(endpoint) <= 2048
  ),
  constraint push_subscriptions_keys_length check (
    char_length(p256dh) between 1 and 200 and char_length(auth) between 1 and 100
  ),
  constraint push_subscriptions_user_agent_length check (char_length(user_agent) <= 500)
);

comment on table public.push_subscriptions is
  'Devices on which a user turned on push reminders (Web Push subscriptions).';

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can view their own push devices"
  on public.push_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can remove their own push devices"
  on public.push_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- No insert/update policy: devices are saved only through save_push_subscription().
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- Save this device for the signed-in user. If the same browser was saved before
-- (by this user or by another account that used it earlier), it moves to the
-- current user: the device should only get the reminders of whoever turned push on last.
create function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update
    set user_id    = excluded.user_id,
        p256dh     = excluded.p256dh,
        auth       = excluded.auth,
        user_agent = excluded.user_agent,
        created_at = now();
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text, text)
  from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text)
  to authenticated;

-- -----------------------------------------------------------------------------
-- Sent reminders (server only)
-- -----------------------------------------------------------------------------
create table public.push_deliveries (
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- Same id as the in-tab reminder (Task 4.2): "event:<id>:<fire time>" / "task:<id>:<fire time>".
  reminder_id text not null,
  sent_at     timestamptz not null default now(),
  primary key (user_id, reminder_id)
);

comment on table public.push_deliveries is
  'Reminders already pushed (one row each), so the every-minute job never sends twice.';

create index push_deliveries_sent_at_idx on public.push_deliveries (sent_at);

-- RLS on with no policies: users can't read or write it; the server's secret key bypasses RLS.
alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Every-minute job (pg_cron + pg_net, both on the Free plan)
-- -----------------------------------------------------------------------------
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Call the Vercel route once a minute, only when the two Vault secrets exist
-- and at least one device has push on.
select cron.schedule(
  'stayon-push-send',
  '* * * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets
            where name = 'stayon_push_send_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                                     where name = 'stayon_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'stayon_push_send_url')
    and exists (select 1 from vault.decrypted_secrets where name = 'stayon_cron_secret')
    and exists (select 1 from public.push_subscriptions);
  $job$
);

-- Forget sent reminders after 2 days (they can't come back: older than the 10-minute grace).
select cron.schedule(
  'stayon-push-deliveries-cleanup',
  '17 3 * * *',
  $job$ delete from public.push_deliveries where sent_at < now() - interval '2 days'; $job$
);
