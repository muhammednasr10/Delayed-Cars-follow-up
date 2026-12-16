-- Default program role for each company job title.

create table if not exists public.job_default_roles (
  job_role public.job_role primary key,
  system_role_id uuid not null references public.system_roles (id) on delete restrict,
  updated_at timestamptz not null default now()
);

comment on table public.job_default_roles is
  'Default system role suggested for each factory job title.';

drop trigger if exists trg_job_default_roles_updated_at on public.job_default_roles;
create trigger trg_job_default_roles_updated_at
  before update on public.job_default_roles
  for each row execute function set_updated_at();

grant select, insert, update, delete on public.job_default_roles to authenticated;
grant all on public.job_default_roles to service_role;

alter table public.job_default_roles enable row level security;

drop policy if exists job_default_roles_select on public.job_default_roles;
create policy job_default_roles_select
  on public.job_default_roles for select to authenticated
  using (true);

drop policy if exists job_default_roles_write on public.job_default_roles;
create policy job_default_roles_write
  on public.job_default_roles for all to authenticated
  using (true)
  with check (true);

insert into public.job_default_roles (job_role, system_role_id)
select mapped.job_role::public.job_role, roles.id
from (
  values
    ('general_manager', 'general_manager'),
    ('manager', 'production_manager'),
    ('engineer', 'engineer'),
    ('supervisor', 'supervisor'),
    ('data_entry', 'data_entry'),
    ('assistant_supervisor', 'supervisor'),
    ('leader', 'supervisor'),
    ('technician', 'technician')
) as mapped(job_role, role_code)
join public.system_roles roles on roles.role_code = mapped.role_code
on conflict (job_role) do nothing;

notify pgrst, 'reload schema';
