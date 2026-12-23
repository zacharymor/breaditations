-- Accounts on X worth following, found from /admin/follow.
create table follow_suggestions (
  x_user_id text primary key check (x_user_id ~ '^[0-9]{1,19}$'),
  topic text not null check (topic in ('philosophy', 'bread')),
  username text not null,
  name text not null,
  bio text not null default '',
  followers integer not null default 0,
  last_post_at timestamptz,
  reason text not null default '',
  -- "rejected": looked up but not a fit. Kept so it isn't paid for again.
  status text not null default 'suggested'
    check (status in ('suggested', 'followed', 'skipped', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger follow_suggestions_updated_at
  before update on follow_suggestions
  for each row execute function update_updated_at();

alter table follow_suggestions enable row level security;
revoke all on follow_suggestions from anon;
grant select, insert, update, delete on follow_suggestions to authenticated;

create policy "Authors manage follow suggestions" on follow_suggestions for all to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));
