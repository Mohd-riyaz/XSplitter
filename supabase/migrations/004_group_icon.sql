-- Per-group icon (trip / household / project / event / other) shown in lists
alter table groups add column if not exists icon text not null default 'other';
