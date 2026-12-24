-- X lists that good accounts belong to. Each search asks a few of them who
-- posted this week, so the pool of people keeps renewing itself.
create table follow_lists (
  topic text not null check (topic in ('philosophy', 'bread')),
  list_id text not null check (list_id ~ '^[0-9]{1,19}$'),
  name text not null,
  members integer not null default 0,
  -- Good accounts this list has produced so far.
  found integer not null default 0,
  last_searched_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (topic, list_id)
);

alter table follow_lists enable row level security;
revoke all on follow_lists from anon;
grant select, insert, update, delete on follow_lists to authenticated;

create policy "Authors manage follow lists" on follow_lists for all to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));

-- When this account's lists were last read, so each account is used in turn.
alter table follow_suggestions add column lists_read_at timestamptz;
