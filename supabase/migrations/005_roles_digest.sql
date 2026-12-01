-- 005: per-group roles + digest preference
alter table members add column if not exists role text not null default 'member'
  check (role in ('owner', 'admin', 'member'));
alter table profiles add column if not exists digest_enabled boolean not null default true;
