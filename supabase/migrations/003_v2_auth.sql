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
