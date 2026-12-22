-- The site's permission to post on X. At most one row.
create table x_connection (
  id boolean primary key default true check (id),
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create trigger x_connection_updated_at
  before update on x_connection
  for each row execute function update_updated_at();

alter table x_connection enable row level security;
revoke all on x_connection from anon;
grant select, insert, update, delete on x_connection to authenticated;

create policy "Authors manage the X connection" on x_connection for all to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));
