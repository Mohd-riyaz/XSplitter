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
