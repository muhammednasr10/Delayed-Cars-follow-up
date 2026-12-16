-- Permissions for a system role inside one factory administration.
-- An engineer in one administration can differ from the same role in another.
-- If a role+administration has no rows yet, get_current_user_permissions keeps the role defaults.

create table if not exists public.role_administration_permissions (
  role_id uuid not null references public.system_roles (id) on delete cascade,
  administration_id uuid not null references public.factory_org_units (id) on delete cascade,
  permission_id uuid not null references public.system_permissions (id) on delete cascade,
  allowed boolean not null default false,
  primary key (role_id, administration_id, permission_id)
);

create index if not exists idx_role_admin_perms_lookup
  on public.role_administration_permissions (role_id, administration_id);

comment on table public.role_administration_permissions is
  'Permission matrix for one system role inside one administration.';

grant select, insert, update, delete on public.role_administration_permissions to authenticated;
grant all on public.role_administration_permissions to service_role;

alter table public.role_administration_permissions enable row level security;

drop policy if exists role_administration_permissions_read on public.role_administration_permissions;
create policy role_administration_permissions_read
  on public.role_administration_permissions
  for select to authenticated
  using (true);

drop policy if exists role_administration_permissions_write on public.role_administration_permissions;
create policy role_administration_permissions_write
  on public.role_administration_permissions
  for all to authenticated
  using (public.can_manage_role_permissions())
  with check (public.can_manage_role_permissions());

create or replace function public.set_role_administration_permission(
  p_role_id uuid,
  p_administration_id uuid,
  p_permission_id uuid,
  p_allowed boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_role_permissions() then
    raise exception 'FORBIDDEN';
  end if;

  if not exists (
    select 1
    from public.factory_org_units
    where id = p_administration_id
      and unit_kind = 'administration'
  ) then
    raise exception 'NOT_ADMINISTRATION';
  end if;

  -- First edit for this pair copies the role defaults, then applies the change.
  if not exists (
    select 1
    from public.role_administration_permissions
    where role_id = p_role_id
      and administration_id = p_administration_id
  ) then
    insert into public.role_administration_permissions (role_id, administration_id, permission_id, allowed)
    select p_role_id, p_administration_id, rp.permission_id, rp.allowed
    from public.role_permissions rp
    where rp.role_id = p_role_id
    on conflict (role_id, administration_id, permission_id) do nothing;
  end if;

  insert into public.role_administration_permissions (role_id, administration_id, permission_id, allowed)
  values (p_role_id, p_administration_id, p_permission_id, p_allowed)
  on conflict (role_id, administration_id, permission_id)
  do update set allowed = excluded.allowed;
end;
$$;

grant execute on function public.set_role_administration_permission(uuid, uuid, uuid, boolean) to authenticated;

create or replace function public.get_current_user_permissions()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with recursive me as (
    select
      p.id,
      p.system_role_id,
      coalesce(sr.role_code = 'super_admin', false) as is_super,
      e.factory_org_unit_id as start_unit
    from public.profiles p
    left join public.system_roles sr on sr.id = p.system_role_id
    left join public.employees e on e.id = p.employee_id
    where p.id = auth.uid()
  ),
  chain as (
    select u.id, u.parent_id, u.unit_kind, 0 as depth
    from public.factory_org_units u
    join me on u.id = me.start_unit
    union all
    select parent.id, parent.parent_id, parent.unit_kind, chain.depth + 1
    from public.factory_org_units parent
    join chain on parent.id = chain.parent_id
    where chain.depth < 12
      and chain.unit_kind <> 'administration'
  ),
  admin as (
    select chain.id
    from chain
    where chain.unit_kind = 'administration'
    order by chain.depth
    limit 1
  ),
  scope_on as (
    select exists (
      select 1
      from public.role_administration_permissions rap
      where rap.role_id = (select system_role_id from me)
        and rap.administration_id = (select id from admin)
    ) as yes
  )
  select coalesce(
    case
      when exists (select 1 from me where is_super) then (
        select jsonb_object_agg(sp.module_key || '.' || sp.permission_key, true)
        from public.system_permissions sp
        where sp.is_active
      )
      else (
        select jsonb_object_agg(
          sp.module_key || '.' || sp.permission_key,
          coalesce(
            uo.allowed,
            case when (select yes from scope_on) then rap.allowed else rp.allowed end,
            false
          )
        )
        from public.system_permissions sp
        left join public.role_permissions rp
          on rp.permission_id = sp.id
         and rp.role_id = (select system_role_id from me)
        left join public.role_administration_permissions rap
          on rap.permission_id = sp.id
         and rap.role_id = (select system_role_id from me)
         and rap.administration_id = (select id from admin)
        left join public.user_permission_overrides uo
          on uo.permission_id = sp.id
         and uo.user_id = (select id from me)
        where sp.is_active
      )
    end,
    '{}'::jsonb
  );
$$;

notify pgrst, 'reload schema';
