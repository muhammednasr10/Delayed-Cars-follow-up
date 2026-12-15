-- Official workforce headcount per attendance department.
-- Efficiency = (present + late) / this number when it is set.

create table if not exists public.attendance_department_headcounts (
  department_key text primary key,
  headcount      int not null check (headcount >= 0),
  updated_at     timestamptz not null default now()
);

drop trigger if exists trg_attendance_department_headcounts_updated_at on public.attendance_department_headcounts;
create trigger trg_attendance_department_headcounts_updated_at
  before update on public.attendance_department_headcounts
  for each row execute function set_updated_at();

alter table public.attendance_department_headcounts enable row level security;

drop policy if exists attendance_department_headcounts_select on public.attendance_department_headcounts;
create policy attendance_department_headcounts_select on public.attendance_department_headcounts
  for select to authenticated using (true);

drop policy if exists attendance_department_headcounts_write on public.attendance_department_headcounts;
create policy attendance_department_headcounts_write on public.attendance_department_headcounts
  for all to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on public.attendance_department_headcounts to authenticated;
