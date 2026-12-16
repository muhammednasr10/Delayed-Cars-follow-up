-- Shared quality follow-up cases so every browser sees the same list.

create table if not exists public.quality_follow_up_cases (
  case_id text primary key,
  row_data jsonb not null,
  study jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.quality_follow_up_cases is
  'Quality sheet follow-up problems (متابعة الشيت), including the 8D study.';

drop trigger if exists trg_quality_follow_up_cases_updated_at on public.quality_follow_up_cases;
create trigger trg_quality_follow_up_cases_updated_at
  before update on public.quality_follow_up_cases
  for each row execute function set_updated_at();

grant select, insert, update, delete on public.quality_follow_up_cases to authenticated;
grant all on public.quality_follow_up_cases to service_role;

alter table public.quality_follow_up_cases enable row level security;

drop policy if exists quality_follow_up_cases_select on public.quality_follow_up_cases;
create policy quality_follow_up_cases_select
  on public.quality_follow_up_cases for select to authenticated
  using (true);

drop policy if exists quality_follow_up_cases_write on public.quality_follow_up_cases;
create policy quality_follow_up_cases_write
  on public.quality_follow_up_cases for all to authenticated
  using (true)
  with check (true);

notify pgrst, 'reload schema';
