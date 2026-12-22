-- Quote library and the bread versions made from it.
-- Only people listed in "authors" can read or change these tables.

create table quotes (
  id uuid primary key default gen_random_uuid(),
  text text not null check (length(trim(text)) > 0),
  -- Ignores case, spacing and punctuation, so the same quote isn't saved twice.
  normalized text not null unique
    generated always as (lower(regexp_replace(text, '[^a-zA-Z0-9]+', '', 'g'))) stored,
  source text,
  attribution text not null default 'unchecked'
    check (attribution in ('likely', 'doubtful', 'unchecked')),
  trending_post_id text check (trending_post_id ~ '^[0-9]{1,19}$'),
  trending_likes integer,
  last_trending_at timestamptz,
  created_at timestamptz not null default now()
);

create table quote_drafts (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references quotes (id) on delete cascade,
  text text not null,
  -- "posting": sent to X, or opened in X, and not yet confirmed.
  status text not null default 'draft'
    check (status in ('draft', 'posting', 'posted', 'discarded')),
  kind text not null default 'post' check (kind in ('post', 'reply', 'quote')),
  target_post_id text check (target_post_id ~ '^[0-9]{1,19}$'),
  x_post_id text,
  posted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index quote_drafts_quote_id_idx on quote_drafts (quote_id);

create trigger quote_drafts_updated_at
  before update on quote_drafts
  for each row execute function update_updated_at();

alter table quotes enable row level security;
alter table quote_drafts enable row level security;

revoke all on quotes, quote_drafts from anon;
grant select, insert, update, delete on quotes, quote_drafts to authenticated;

create policy "Authors manage quotes" on quotes for all to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));

create policy "Authors manage quote drafts" on quote_drafts for all to authenticated
  using (exists (select 1 from authors where user_id = (select auth.uid())))
  with check (exists (select 1 from authors where user_id = (select auth.uid())));
