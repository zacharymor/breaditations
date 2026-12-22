-- Approved posts wait here and go out one at a time.
-- pg_cron checks every 5 minutes and calls the site when a post is due.
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table quote_drafts drop constraint quote_drafts_status_check;
alter table quote_drafts add constraint quote_drafts_status_check
  check (status in ('draft', 'queued', 'posting', 'posted', 'discarded'));
alter table quote_drafts add column queued_at timestamptz;
create index quote_drafts_queue_idx on quote_drafts (queued_at) where status = 'queued';

-- Queue settings. Always exactly one row.
create table post_queue (
  id boolean primary key default true check (id),
  interval_minutes integer not null default 240 check (interval_minutes between 30 and 10080),
  paused boolean not null default false,
  pause_reason text,
  last_attempt_at timestamptz
);
insert into post_queue default values;

alter table post_queue enable row level security;
revoke all on post_queue from anon, authenticated;
grant select, update on post_queue to authenticated;
create policy "Authors read the queue settings" on post_queue for select to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())));
create policy "Authors change the queue settings" on post_queue for update to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));

-- The timer has no signed-in user, so it proves itself with this random token.
-- It is made here and stays in the vault; nobody needs to copy it anywhere.
select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'post_queue_token');

create schema if not exists private;
revoke all on schema private from public;

create function private.check_queue_token(token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if token is null or not exists (
    select 1 from vault.decrypted_secrets
    where name = 'post_queue_token' and decrypted_secret = token
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- The minute of slack keeps a post from slipping to the next check.
create function private.queue_is_due(q public.post_queue) returns boolean
language sql stable set search_path = '' as $$
  select not q.paused and (q.last_attempt_at is null
    or q.last_attempt_at + make_interval(mins => q.interval_minutes) <= now() + interval '1 minute')
$$;

-- Takes the next post if one is due. The row lock means two calls can't both get one.
create function public.post_queue_claim(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q public.post_queue;
  result jsonb;
begin
  perform private.check_queue_token(token);
  select * into q from public.post_queue for update;
  if not private.queue_is_due(q) then return null; end if;
  update public.quote_drafts set status = 'posting'
    where id = (select id from public.quote_drafts where status = 'queued'
                order by queued_at, id limit 1 for update)
      and status = 'queued'
    returning jsonb_build_object('id', id, 'text', text) into result;
  if result is not null then
    update public.post_queue set last_attempt_at = now() where id;
  end if;
  return result;
end $$;

-- posted: done. rejected: back to the front, queue paused.
-- unknown: stays "posting" for the author to confirm, queue paused.
create function public.post_queue_finish(
  token text, draft_id uuid, result text, post_id text default null, reason text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_queue_token(token);
  if result = 'posted' then
    update public.quote_drafts set status = 'posted', x_post_id = post_id, posted_at = now()
      where id = draft_id and status = 'posting';
    return;
  end if;
  if result = 'rejected' then
    update public.quote_drafts set status = 'queued' where id = draft_id and status = 'posting';
  end if;
  update public.post_queue set paused = true, pause_reason = reason,
    last_attempt_at = case when result = 'rejected' then null else last_attempt_at end
    where id;
end $$;

create function public.post_queue_load_x(token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_queue_token(token);
  return (select jsonb_build_object('access_token', access_token,
    'refresh_token', refresh_token, 'expires_at', expires_at) from public.x_connection);
end $$;

create function public.post_queue_save_x(token text, access text, refresh text, expires timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_queue_token(token);
  update public.x_connection
    set access_token = access, refresh_token = refresh, expires_at = expires where id;
end $$;

create function private.post_queue_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.post_queue q where private.queue_is_due(q))
    and exists (select 1 from public.quote_drafts where status = 'queued') then
    perform net.http_post(
      url := 'https://breaditations.com/api/post-queue',
      headers := jsonb_build_object('content-type', 'application/json', 'x-queue-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'post_queue_token')),
      timeout_milliseconds := 45000);
  end if;
end $$;

revoke all on all functions in schema private from public;
revoke all on function public.post_queue_claim, public.post_queue_finish,
  public.post_queue_load_x, public.post_queue_save_x from public, authenticated;
grant execute on function public.post_queue_claim, public.post_queue_finish,
  public.post_queue_load_x, public.post_queue_save_x to anon;

select cron.schedule('post-queue', '*/5 * * * *', 'select private.post_queue_tick()');
