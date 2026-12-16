-- Owner alerts for quality follow-up, plus a photo bucket for defect pictures.

alter table public.app_notifications
  drop constraint if exists app_notifications_event_type_check;

alter table public.app_notifications
  add constraint app_notifications_event_type_check
  check (event_type in (
    'shortage_added',
    'shortage_edited',
    'shortage_archived',
    'shortage_deleted',
    'transfer_requested',
    'mission_assigned',
    'mission_delegated',
    'plan_added',
    'plan_edited',
    'plan_deleted',
    'order_added',
    'order_edited',
    'order_deleted',
    'entry_added',
    'entry_edited',
    'entry_deleted',
    'exit_added',
    'exit_edited',
    'exit_deleted',
    'stop_added',
    'stop_edited',
    'stop_deleted',
    'scratch_added',
    'scratch_edited',
    'scratch_deleted',
    'quality_follow_up_rejected',
    'quality_follow_up_late'
  ));

create or replace function public.notification_is_targeted(p_event_type text)
returns boolean
language sql
immutable
as $$
  select p_event_type in (
    'mission_assigned',
    'mission_delegated',
    'quality_follow_up_rejected',
    'quality_follow_up_late'
  );
$$;

drop policy if exists app_notifications_read on public.app_notifications;
create policy app_notifications_read on public.app_notifications
  for select to authenticated
  using (
    not public.notification_is_targeted(event_type)
    or exists (
      select 1
      from public.app_notification_targets t
      where t.notification_id = app_notifications.id
        and t.employee_id = auth_employee_id()
    )
  );

create or replace function public.list_app_notifications(p_limit int default 40)
returns table (
  id uuid,
  event_type text,
  vehicle_id uuid,
  vin text,
  model_name text,
  actor_id uuid,
  actor_name text,
  payload jsonb,
  created_at timestamptz,
  read_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    n.id,
    n.event_type,
    n.vehicle_id,
    n.vin,
    n.model_name,
    n.actor_id,
    p.full_name,
    n.payload,
    n.created_at,
    r.read_at
  from public.app_notifications n
  left join public.profiles p on p.id = n.actor_id
  left join public.app_notification_reads r
    on r.notification_id = n.id and r.user_id = auth.uid()
  where auth.uid() is not null
    and n.created_at > now() - interval '14 days'
    and n.actor_id is distinct from auth.uid()
    and (
      not public.notification_is_targeted(n.event_type)
      or exists (
        select 1
        from public.app_notification_targets t
        where t.notification_id = n.id
          and t.employee_id = auth_employee_id()
      )
    )
  order by n.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 80);
$$;

create or replace function public.mark_app_notifications_read(p_ids uuid[] default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  insert into public.app_notification_reads (notification_id, user_id)
  select n.id, auth.uid()
  from public.app_notifications n
  where n.created_at > now() - interval '14 days'
    and n.actor_id is distinct from auth.uid()
    and (p_ids is null or n.id = any (p_ids))
    and (
      not public.notification_is_targeted(n.event_type)
      or exists (
        select 1
        from public.app_notification_targets t
        where t.notification_id = n.id
          and t.employee_id = auth_employee_id()
      )
    )
  on conflict (notification_id, user_id) do nothing;
end;
$$;

create or replace function public.push_notification_recipients(p_notification_id uuid)
returns table (user_id uuid, unread_count int)
language sql
stable
security definer
set search_path = public
as $$
  with note as (
    select id, event_type, actor_id
    from public.app_notifications
    where id = p_notification_id
  ),
  audience as (
    select distinct p.id as user_id, p.employee_id
    from public.profiles p
    join note n on true
    where p.id is distinct from n.actor_id
      and exists (
        select 1 from public.push_subscriptions s where s.user_id = p.id
      )
      and (
        not public.notification_is_targeted(n.event_type)
        or exists (
          select 1
          from public.app_notification_targets t
          where t.notification_id = n.id
            and t.employee_id = p.employee_id
        )
      )
  )
  select
    a.user_id,
    (
      select count(*)::int
      from public.app_notifications n
      where n.created_at > now() - interval '14 days'
        and n.actor_id is distinct from a.user_id
        and not exists (
          select 1
          from public.app_notification_reads r
          where r.notification_id = n.id
            and r.user_id = a.user_id
        )
        and (
          not public.notification_is_targeted(n.event_type)
          or exists (
            select 1
            from public.app_notification_targets t
            where t.notification_id = n.id
              and t.employee_id = a.employee_id
          )
        )
    ) as unread_count
  from audience a;
$$;

create or replace function public.notify_quality_follow_up_owner(
  p_employee_id uuid,
  p_event_type text,
  p_case_id text,
  p_title text,
  p_model text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nid uuid;
  v_actor uuid;
begin
  if auth.uid() is null or p_employee_id is null then
    return;
  end if;
  if p_event_type not in ('quality_follow_up_rejected', 'quality_follow_up_late') then
    return;
  end if;
  if nullif(trim(coalesce(p_case_id, '')), '') is null then
    return;
  end if;

  if exists (
    select 1
    from public.app_notifications n
    join public.app_notification_targets t on t.notification_id = n.id
    where n.event_type = p_event_type
      and t.employee_id = p_employee_id
      and n.payload->>'case_id' = trim(p_case_id)
      and n.created_at > now() - interval '7 days'
  ) then
    return;
  end if;

  v_actor := auth.uid();

  insert into public.app_notifications (event_type, model_name, actor_id, payload)
  values (
    p_event_type,
    nullif(trim(coalesce(p_model, '')), ''),
    v_actor,
    jsonb_build_object(
      'case_id', trim(p_case_id),
      'title', nullif(trim(coalesce(p_title, '')), '')
    )
  )
  returning id into v_nid;

  insert into public.app_notification_targets (notification_id, employee_id)
  values (v_nid, p_employee_id)
  on conflict do nothing;
end;
$$;

revoke all on function public.notify_quality_follow_up_owner(uuid, text, text, text, text) from public;
grant execute on function public.notify_quality_follow_up_owner(uuid, text, text, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'quality-follow-up',
  'quality-follow-up',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists quality_follow_up_images_select on storage.objects;
create policy quality_follow_up_images_select on storage.objects
  for select to public
  using (bucket_id = 'quality-follow-up');

drop policy if exists quality_follow_up_images_write on storage.objects;
create policy quality_follow_up_images_write on storage.objects
  for all to authenticated
  using (bucket_id = 'quality-follow-up')
  with check (bucket_id = 'quality-follow-up');

notify pgrst, 'reload schema';
