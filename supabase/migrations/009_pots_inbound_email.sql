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
