alter table recurring_expenses add column if not exists paused boolean not null default false;
