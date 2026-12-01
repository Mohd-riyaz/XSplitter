-- XSplitter migration 002 — settlements, recurring expenses, activity,
-- group archive/budgets, share-based splits. Safe to re-run (if not exists).

-- Groups: archive flag + per-category budgets (jsonb: { "Food": 5000 })
alter table public.groups add column if not exists archived boolean not null default false;
alter table public.groups add column if not exists budgets jsonb not null default '{}'::jsonb;

-- Expenses: share-based splitting + recurring dedupe key
alter table public.expenses add column if not exists split_shares jsonb;
alter table public.expenses add column if not exists recurring_key text;
alter table public.expenses drop constraint if exists expenses_split_method_check;
alter table public.expenses add constraint expenses_split_method_check
  check (split_method in ('equal', 'custom', 'shares'));
create unique index if not exists expenses_recurring_key_unique
  on public.expenses (recurring_key) where recurring_key is not null;

-- Settlements (recorded payments between members) --------------------------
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

-- Recurring expense templates ----------------------------------------------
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

-- Per-group activity feed ----------------------------------------------------
create table if not exists public.activity (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  actor      text not null default '',
  action     text not null,
  details    text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists activity_group_idx on public.activity (group_id, created_at desc);

-- RLS + grants for the new tables (same permissive API-key model as v1) ------
alter table public.settlements         enable row level security;
alter table public.recurring_expenses  enable row level security;
alter table public.activity            enable row level security;

grant all on public.settlements        to anon, authenticated, service_role;
grant all on public.recurring_expenses to anon, authenticated, service_role;
grant all on public.activity           to anon, authenticated, service_role;

create policy "api full access on settlements"        on public.settlements        for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on recurring_expenses" on public.recurring_expenses for all to anon, authenticated, service_role using (true) with check (true);
create policy "api full access on activity"           on public.activity           for all to anon, authenticated, service_role using (true) with check (true);
