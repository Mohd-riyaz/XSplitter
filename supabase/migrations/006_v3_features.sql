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

-- public receipts bucket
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
