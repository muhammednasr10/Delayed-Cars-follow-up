-- Manual display order for the roles table.

alter table public.system_roles
  add column if not exists sort_order integer not null default 0;

create or replace function public.set_system_roles_order(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i int;
begin
  if not public.can_manage_role_permissions() then
    raise exception 'FORBIDDEN';
  end if;

  for i in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    update public.system_roles
    set sort_order = i
    where id = p_ids[i];
  end loop;
end;
$$;

grant execute on function public.set_system_roles_order(uuid[]) to authenticated;

notify pgrst, 'reload schema';
