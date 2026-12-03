-- نواقص السيارات مش مهمة لكل عربية.
-- الموظف المعيَّن في المسار الثابت يشوف الإجمالي من «مهامي».

create or replace function public.create_auto_routed_mission(
  p_event_type text,
  p_title text,
  p_description text default null,
  p_source_vehicle_id uuid default null,
  p_source_missing_part_id uuid default null,
  p_source_scratch_id uuid default null,
  p_source_damaged_part_id uuid default null,
  p_source_internal_quality_id uuid default null,
  p_source_quality_note_id uuid default null,
  p_source_vin text default null,
  p_source_model_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignee uuid;
  v_enabled boolean;
  v_mission_id uuid;
  v_creator uuid;
  v_creator_name text;
begin
  if p_event_type is null or btrim(p_title) = '' then
    return null;
  end if;

  -- كل المسارات الثابتة إجمالي في «مهامي»، مش مهمة لكل تسجيل.
  return null;

  select assignee_employee_id, enabled
  into v_assignee, v_enabled
  from public.mission_auto_routes
  where event_type = p_event_type;

  if not found or not coalesce(v_enabled, false) or v_assignee is null then
    return null;
  end if;

  if p_event_type = 'scratch' and p_source_scratch_id is not null then
    if exists (
      select 1 from public.team_missions
      where auto_route_event = 'scratch'
        and source_scratch_id = p_source_scratch_id
        and status in ('pending', 'in_progress')
    ) then
      return null;
    end if;
  elsif p_event_type = 'damaged_part' and p_source_damaged_part_id is not null then
    if exists (
      select 1 from public.team_missions
      where auto_route_event = 'damaged_part'
        and source_damaged_part_id = p_source_damaged_part_id
        and status in ('pending', 'in_progress')
    ) then
      return null;
    end if;
  elsif p_event_type = 'internal_quality' and p_source_internal_quality_id is not null then
    if exists (
      select 1 from public.team_missions
      where auto_route_event = 'internal_quality'
        and source_internal_quality_id = p_source_internal_quality_id
        and status in ('pending', 'in_progress')
    ) then
      return null;
    end if;
  elsif p_event_type = 'external_quality' and p_source_quality_note_id is not null then
    if exists (
      select 1 from public.team_missions
      where auto_route_event = 'external_quality'
        and source_quality_note_id = p_source_quality_note_id
        and status in ('pending', 'in_progress')
    ) then
      return null;
    end if;
  end if;

  v_creator := public.auth_employee_id();
  if v_creator is not null then
    select e.full_name into v_creator_name from public.employees e where e.id = v_creator;
  end if;

  insert into public.team_missions (
    title,
    description,
    assignee_id,
    status,
    priority,
    due_date,
    recurrence_type,
    notes,
    created_by_employee_id,
    created_by_name,
    source_vehicle_id,
    source_missing_part_id,
    source_scratch_id,
    source_damaged_part_id,
    source_internal_quality_id,
    source_quality_note_id,
    source_vin,
    source_model_name,
    auto_route_event
  ) values (
    btrim(p_title),
    nullif(btrim(coalesce(p_description, '')), ''),
    v_assignee,
    'pending',
    'normal',
    (current_date + 1)::date,
    'none',
    'مهمة ثابتة تلقائية',
    v_creator,
    v_creator_name,
    p_source_vehicle_id,
    p_source_missing_part_id,
    p_source_scratch_id,
    p_source_damaged_part_id,
    p_source_internal_quality_id,
    p_source_quality_note_id,
    nullif(btrim(coalesce(p_source_vin, '')), ''),
    nullif(btrim(coalesce(p_source_model_name, '')), ''),
    p_event_type
  )
  returning id into v_mission_id;

  insert into public.team_mission_assignees (mission_id, employee_id)
  values (v_mission_id, v_assignee)
  on conflict do nothing;

  begin
    perform public.notify_mission_assignees(v_mission_id, 'mission_assigned', array[v_assignee]);
  exception
    when others then
      raise warning 'notify_mission_assignees failed: %', sqlerrm;
  end;

  return v_mission_id;
exception
  when others then
    raise warning 'create_auto_routed_mission failed: %', sqlerrm;
    return null;
end;
$$;

create or replace function public.count_open_shortage_vehicles()
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select count(distinct vehicle_id)::integer
  from public.missing_parts
  where shortage_resolved_at is null
    and status not in ('closed', 'cancelled');
$$;

grant execute on function public.count_open_shortage_vehicles() to authenticated;
