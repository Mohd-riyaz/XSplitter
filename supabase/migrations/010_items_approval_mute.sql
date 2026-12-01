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
