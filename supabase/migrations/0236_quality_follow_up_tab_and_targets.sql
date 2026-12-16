-- Follow-up tab permission, inherited from the quality notes page.
-- Per-model inspection targets on the shared settings row.

insert into public.system_permissions (module_key, permission_key, permission_name_ar, permission_name_en)
values
  ('pages', 'quality_notes__followUp', 'الجودة — متابعة الشيت', 'Quality — sheet follow-up')
on conflict (module_key, permission_key) do nothing;

insert into public.role_permissions (role_id, permission_id, allowed)
select rp.role_id, child.id, bool_or(rp.allowed)
from public.system_permissions parent
join public.system_permissions child
  on child.module_key = 'pages'
 and child.permission_key = 'quality_notes__followUp'
join public.role_permissions rp on rp.permission_id = parent.id
where parent.module_key = 'pages'
  and parent.permission_key = 'quality_notes'
group by rp.role_id, child.id
on conflict (role_id, permission_id) do update set allowed = excluded.allowed;

alter table public.quality_follow_up_settings
  add column if not exists model_targets jsonb not null default '{}'::jsonb;

comment on column public.quality_follow_up_settings.model_targets is
  'Inspection target per vehicle model name. Empty means the shared target_qty.';

notify pgrst, 'reload schema';
