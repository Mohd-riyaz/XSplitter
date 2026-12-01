-- XSplitter v2 schema for Supabase (PostgreSQL)
-- Run in the Supabase SQL editor or via `supabase db push`.

create extension if not exists "pgcrypto";

-- Groups -------------------------------------------------------------------
create table if not exists public.groups (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  description   text not null default '',
  base_currency text not null default 'USD',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Members ------------------------------------------------------------------
create table if not exists public.members (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references public.groups (id) on delete cascade,
  name               text not null,
  email              text not null,
  preferred_currency text not null default 'USD',
  created_at         timestamptz not null default now()
);

create unique index if not exists members_group_email_unique
  on public.members (group_id, lower(email));
create index if not exists members_group_id_idx on public.members (group_id);

-- Expenses -----------------------------------------------------------------
create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  description  text not null,
  amount       numeric not null check (amount >= 0),
  currency     text not null,
  paid_by      uuid references public.members (id) on delete set null,
  category     text not null default 'Other',
  split_method text not null default 'equal' check (split_method in ('equal', 'custom')),
  custom_split jsonb,
  participants jsonb not null default '[]'::jsonb,
  date         timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index if not exists expenses_group_id_idx on public.expenses (group_id);
create index if not exists expenses_date_idx on public.expenses (group_id, date desc);

-- Audit logs ---------------------------------------------------------------
create table if not exists public.logs (
  id        uuid primary key default gen_random_uuid(),
  action    text not null,
  type      text not null default 'group',
  details   text not null default '',
  user_id   text,
  status    text not null default 'success',
  metadata  jsonb,
  timestamp timestamptz not null default now()
);

create index if not exists logs_timestamp_idx on public.logs (timestamp desc);

-- Keep groups.updated_at fresh --------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists groups_touch_updated_at on public.groups;
create trigger groups_touch_updated_at
  before update on public.groups
  for each row execute function public.touch_updated_at();

-- Row Level Security --------------------------------------------------------
-- XSplitter is link-shared (no per-user auth): the server talks to Supabase
-- with a project API key, so the tables are readable/writable by the API roles.
-- Prefer the secret (sb_secret_...) service-role key in production, which
-- bypasses RLS entirely; the publishable key maps to `anon`.
alter table public.groups   enable row level security;
alter table public.members  enable row level security;
alter table public.expenses enable row level security;
alter table public.logs     enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

create policy "api full access on groups"   on public.groups   for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on members"  on public.members  for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on expenses" on public.expenses for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on logs"     on public.logs     for all to anon, authenticated, service_role using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Migration 002: settlements, recurring expenses, activity, archive/budgets
-- (kept inline so fresh installs get the full schema; see migrations/002)
-- ---------------------------------------------------------------------------
alter table public.groups add column if not exists archived boolean not null default false;
alter table public.groups add column if not exists budgets jsonb not null default '{}'::jsonb;

alter table public.expenses add column if not exists split_shares jsonb;
alter table public.expenses add column if not exists recurring_key text;
alter table public.expenses drop constraint if exists expenses_split_method_check;
alter table public.expenses add constraint expenses_split_method_check
  check (split_method in ('equal', 'custom', 'shares'));
create unique index if not exists expenses_recurring_key_unique
  on public.expenses (recurring_key) where recurring_key is not null;

create table if not exists public.settlements (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  from_member uuid not null references public.members (id) on delete cascade,
  to_member   uuid not null references public.members (id) on delete cascade,
  amount      numeric not null check (amount > 0),
  currency    text not null,
  note        text not null default '',
  created_at  timestamptz not null default now()
);
create index if not exists settlements_group_idx on public.settlements (group_id, created_at desc);

create table if not exists public.recurring_expenses (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  description  text not null,
  amount       numeric not null check (amount >= 0),
  currency     text not null,
  paid_by      uuid references public.members (id) on delete set null,
  category     text not null default 'Other',
  participants jsonb not null default '[]'::jsonb,
  split_method text not null default 'equal' check (split_method in ('equal', 'custom', 'shares')),
  custom_split jsonb,
  split_shares jsonb,
  frequency    text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  next_due     timestamptz not null,
  created_at   timestamptz not null default now()
);
create index if not exists recurring_group_idx on public.recurring_expenses (group_id);

create table if not exists public.activity (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  actor      text not null default '',
  action     text not null,
  details    text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists activity_group_idx on public.activity (group_id, created_at desc);

alter table public.settlements         enable row level security;
alter table public.recurring_expenses  enable row level security;
alter table public.activity            enable row level security;

grant all on public.settlements        to anon, authenticated, service_role;
grant all on public.recurring_expenses to anon, authenticated, service_role;
grant all on public.activity           to anon, authenticated, service_role;

create policy "api full access on settlements"        on public.settlements         for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on recurring_expenses" on public.recurring_expenses  for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on activity"           on public.activity            for all to anon, authenticated, service_role using (true) with check (true);
-- XSplitter v2 — auth, ownership, notifications, fx rates, split options
create extension if not exists "pgcrypto";

-- Profiles (1:1 with auth.users) -------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  is_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

-- Groups: ownership + claim token ------------------------------------------
alter table public.groups add column if not exists owner_id uuid references auth.users (id) on delete set null;
alter table public.groups add column if not exists claim_token text not null default gen_random_uuid()::text;
create unique index if not exists groups_claim_token_unique on public.groups (claim_token);

-- Members: link a group persona to a real account ---------------------------
alter table public.members add column if not exists claimed_by uuid references auth.users (id) on delete set null;

-- Expenses: payer may be excluded from their own share ----------------------
alter table public.expenses add column if not exists exclude_payer boolean not null default false;

-- In-app notifications -------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  group_id   uuid references public.groups (id) on delete cascade,
  actor      text not null default '',
  action     text not null,
  details    text not null default '',
  link       text not null default '',
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, read, created_at desc);

-- Server-side FX rate cache --------------------------------------------------
create table if not exists public.fx_rates (
  base       text primary key,
  rates      jsonb not null,
  updated_at timestamptz not null default now()
);

-- RLS + grants (same permissive API-key model; the app layer enforces
-- ownership via owner_id / claimed_by when a real service key is used) -----
alter table public.profiles      enable row level security;
alter table public.notifications enable row level security;
alter table public.fx_rates      enable row level security;

grant all on public.profiles      to anon, authenticated, service_role;
grant all on public.notifications to anon, authenticated, service_role;
grant all on public.fx_rates      to anon, authenticated, service_role;

create policy "api full access on profiles"      on public.profiles      for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on notifications" on public.notifications for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on fx_rates"      on public.fx_rates      for all to anon, authenticated, service_role using (true) with check (true);

-- 004: per-group icon
alter table groups add column if not exists icon text not null default 'other';

-- 005: per-group roles + email digest preference
alter table members add column if not exists role text not null default 'member'
  check (role in ('owner', 'admin', 'member'));
alter table profiles add column if not exists digest_enabled boolean not null default true;

-- 006: receipts, soft-delete, payment handles, share links, push, comments, webhooks
alter table expenses add column if not exists receipt_url text;
alter table expenses add column if not exists deleted_at timestamptz;
alter table members add column if not exists payment_handle text;
alter table groups add column if not exists share_token text unique;
alter table groups add column if not exists share_expires_at timestamptz;
alter table profiles add column if not exists webhook_url text;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists public.expense_comments (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  author text not null,
  text text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
alter table public.expense_comments enable row level security;
grant all on public.push_subscriptions to anon, authenticated, service_role;
grant all on public.expense_comments to anon, authenticated, service_role;
create policy "push anon all" on public.push_subscriptions for all to anon, authenticated, service_role using (true) with check (true);
create policy "comments anon all" on public.expense_comments for all to anon, authenticated, service_role using (true) with check (true);

insert into storage.buckets (id, name, public) values ('receipts', 'receipts', true) on conflict (id) do nothing;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
grant all on storage.buckets to anon, authenticated, service_role;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'receipts anon access') then
    create policy "receipts anon access" on storage.objects for all
      to anon, authenticated, service_role
      using (bucket_id = 'receipts') with check (bucket_id = 'receipts');
  end if;
end $$;

-- 007: pause toggle for recurring expenses
alter table recurring_expenses add column if not exists paused boolean not null default false;
-- 008: multi-payer expenses, fx rate snapshot on expenses, money requests
alter table public.expenses add column if not exists payers jsonb;
alter table public.expenses add column if not exists fx_rate numeric;

create table if not exists public.money_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  from_member uuid not null references public.members(id) on delete cascade,
  to_member uuid not null references public.members(id) on delete cascade,
  amount numeric not null check (amount > 0),
  currency text not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'paid')),
  settlement_id uuid references public.settlements(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists money_requests_group_idx on public.money_requests (group_id, status);

alter table public.money_requests enable row level security;
grant all on public.money_requests to anon, authenticated, service_role;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'money_requests' and policyname = 'money_requests anon all') then
    create policy "money_requests anon all" on public.money_requests for all
      to anon, authenticated, service_role using (true) with check (true);
  end if;
end $$;
-- 009: savings pots + group inbound email addresses
alter table public.groups add column if not exists inbound_email text unique;

create table if not exists public.pots (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  target_amount numeric not null check (target_amount > 0),
  currency text not null,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.pot_contributions (
  id uuid primary key default gen_random_uuid(),
  pot_id uuid not null references public.pots(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount numeric not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists pots_group_idx on public.pots (group_id);
create index if not exists pot_contributions_pot_idx on public.pot_contributions (pot_id);

alter table public.pots enable row level security;
alter table public.pot_contributions enable row level security;
grant all on public.pots to anon, authenticated, service_role;
grant all on public.pot_contributions to anon, authenticated, service_role;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'pots' and policyname = 'pots anon all') then
    create policy "pots anon all" on public.pots for all to anon, authenticated, service_role using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'pot_contributions' and policyname = 'pot contributions anon all') then
    create policy "pot contributions anon all" on public.pot_contributions for all to anon, authenticated, service_role using (true) with check (true);
  end if;
end $$;
-- 010: itemized splits, expense approval flow, per-group notification mutes
alter table public.expenses add column if not exists items jsonb;
alter table public.expenses add column if not exists status text not null default 'approved'
  check (status in ('pending', 'approved'));
alter table public.groups add column if not exists require_approval boolean not null default false;

create table if not exists public.group_notification_mutes (
  user_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, group_id)
);

alter table public.group_notification_mutes enable row level security;
grant all on public.group_notification_mutes to anon, authenticated, service_role;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'group_notification_mutes' and policyname = 'group mutes anon all') then
    create policy "group mutes anon all" on public.group_notification_mutes for all
      to anon, authenticated, service_role using (true) with check (true);
  end if;
end $$;

-- 011: allow itemized splits
alter table public.expenses drop constraint if exists expenses_split_method_check;
alter table public.expenses add constraint expenses_split_method_check
  check (split_method in ('equal', 'custom', 'shares', 'items'));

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

-- 013: Google Sheets sync per group (OAuth tokens stored server-side)
create table if not exists public.google_sheet_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  group_id uuid not null references public.groups(id) on delete cascade,
  spreadsheet_id text not null,
  sheet_name text not null default 'Expenses',
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  last_sync_status text,
  created_at timestamptz not null default now(),
  unique (group_id)
);
