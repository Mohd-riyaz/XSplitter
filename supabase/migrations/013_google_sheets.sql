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
