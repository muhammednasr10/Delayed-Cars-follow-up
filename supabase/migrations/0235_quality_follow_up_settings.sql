-- Shared follow-up settings: inspection target, rejected limit, and defect types.

create table if not exists public.quality_follow_up_settings (
  id int primary key default 1 check (id = 1),
  target_qty int,
  rejected_limit int,
  rejected_scope text not null default 'total' check (rejected_scope in ('total', 'station')),
  defect_types jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.quality_follow_up_settings is
  'One shared row for quality follow-up target, rejected limit, and defect types.';

drop trigger if exists trg_quality_follow_up_settings_updated_at on public.quality_follow_up_settings;
create trigger trg_quality_follow_up_settings_updated_at
  before update on public.quality_follow_up_settings
  for each row execute function set_updated_at();

grant select, insert, update, delete on public.quality_follow_up_settings to authenticated;
grant all on public.quality_follow_up_settings to service_role;

alter table public.quality_follow_up_settings enable row level security;

drop policy if exists quality_follow_up_settings_select on public.quality_follow_up_settings;
create policy quality_follow_up_settings_select
  on public.quality_follow_up_settings for select to authenticated
  using (true);

drop policy if exists quality_follow_up_settings_write on public.quality_follow_up_settings;
create policy quality_follow_up_settings_write
  on public.quality_follow_up_settings for all to authenticated
  using (true)
  with check (true);

notify pgrst, 'reload schema';
