-- الإصلاح الخارجي قسم تحت إدارة الإنتاج، وليس إدارة علوية.

do $$
declare
  v_prod_id uuid;
  v_repair_id uuid;
  v_sort int;
begin
  select id into v_prod_id
  from public.factory_org_units
  where parent_id is null
    and unit_kind = 'administration'
    and name = 'الإنتاج'
    and is_active
  limit 1;

  if v_prod_id is null then
    return;
  end if;

  select id into v_repair_id
  from public.factory_org_units
  where parent_id = v_prod_id
    and is_active
    and name in (
      'الإصلاح الخارجي',
      'الإصلاح الخارجى',
      'الاصلاح الخارجي',
      'الاصلاح الخارجى',
      'الإصلاح النهائي',
      'الإصلاح النهائى',
      'الاصلاح النهائي',
      'الاصلاح النهائى',
      'الإصلاح الداخلي',
      'الإصلاح الداخلى'
    )
  order by case name
    when 'الإصلاح الخارجي' then 1
    when 'الإصلاح الخارجى' then 2
    else 3
  end
  limit 1;

  if v_repair_id is null then
    select id into v_repair_id
    from public.factory_org_units
    where parent_id is null
      and unit_kind = 'administration'
      and is_active
      and name in (
        'الإصلاح النهائي',
        'الإصلاح النهائى',
        'الاصلاح النهائي',
        'الاصلاح النهائى',
        'الإصلاح الخارجي',
        'الإصلاح الخارجى',
        'الاصلاح الخارجي',
        'الاصلاح الخارجى',
        'الإصلاح الداخلي',
        'الإصلاح الداخلى'
      )
    limit 1;
  end if;

  if v_repair_id is null or v_repair_id = v_prod_id then
    return;
  end if;

  select coalesce(max(sort_order), 0) + 1 into v_sort
  from public.factory_org_units
  where parent_id = v_prod_id
    and id is distinct from v_repair_id;

  update public.factory_org_units
  set parent_id = v_prod_id,
      unit_kind = 'section',
      name = 'الإصلاح الخارجي',
      is_active = true,
      sort_order = v_sort
  where id = v_repair_id
    and (
      parent_id is distinct from v_prod_id
      or unit_kind is distinct from 'section'
      or name is distinct from 'الإصلاح الخارجي'
    );

  update public.factory_org_units
  set unit_kind = 'subsection'
  where parent_id = v_repair_id
    and unit_kind = 'section';
end $$;
