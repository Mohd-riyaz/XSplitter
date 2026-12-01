-- allow itemized splits
alter table public.expenses drop constraint if exists expenses_split_method_check;
alter table public.expenses add constraint expenses_split_method_check
  check (split_method in ('equal', 'custom', 'shares', 'items'));
