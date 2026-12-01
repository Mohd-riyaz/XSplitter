-- 012: tags, pinned expenses, polls, share-link analytics, abuse reports, group cover
alter table public.expenses add column if not exists tags text[] not null default '{}';
alter table public.expenses add column if not exists pinned boolean not null default false;
alter table public.groups add column if not exists cover_url text;

create table if not exists public.share_views (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  share_token text not null,
  viewed_at timestamptz not null default now(),
  user_agent text
);
create index if not exists share_views_group_idx on public.share_views (group_id, viewed_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  share_token text,
  group_id uuid references public.groups(id) on delete set null,
  reason text not null,
  details text,
  reporter_email text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);

create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  question text not null,
  options text[] not null,
  created_by text,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  member_id text not null,
  option_index int not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, member_id)
);
