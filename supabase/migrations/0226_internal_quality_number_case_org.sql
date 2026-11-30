-- ترقيم تلقائي للمشاكل + حالة المشكلة (فردية/متكررة/سيفتى) + ربط الورشة بوحدة تنظيمية

create sequence if not exists public.internal_quality_issue_number_seq;

alter table public.internal_quality_issues
  add column if not exists issue_number integer,
  add column if not exists problem_case text,
  add column if not exists reporting_org_unit_id uuid references public.factory_org_units (id) on delete set null;

comment on column public.internal_quality_issues.issue_number is
  'رقم تسلسلي تلقائي لكل مشكلة جودة داخلية.';
comment on column public.internal_quality_issues.problem_case is
  'حالة المشكلة: individual / recurring / safety.';
comment on column public.internal_quality_issues.reporting_org_unit_id is
  'الورشة اللي بلغت من هيكل الإدارات.';

-- ترقيم المشاكل الموجودة حسب تاريخ الإنشاء
with ordered as (
  select id, row_number() over (order by created_at asc, id asc) as n
  from public.internal_quality_issues
  where issue_number is null
)
update public.internal_quality_issues i
set issue_number = o.n
from ordered o
where i.id = o.id;

do $$
declare
  v_max int;
begin
  select coalesce(max(issue_number), 0) into v_max from public.internal_quality_issues;
  if v_max <= 0 then
    perform setval('public.internal_quality_issue_number_seq', 1, false);
  else
    perform setval('public.internal_quality_issue_number_seq', v_max, true);
  end if;
end $$;

alter table public.internal_quality_issues
  alter column issue_number set default nextval('public.internal_quality_issue_number_seq');

update public.internal_quality_issues
set problem_case = 'individual'
where problem_case is null or trim(problem_case) = '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'internal_quality_issues_issue_number_key'
  ) then
    alter table public.internal_quality_issues
      add constraint internal_quality_issues_issue_number_key unique (issue_number);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'internal_quality_issues_problem_case_check'
  ) then
    alter table public.internal_quality_issues
      add constraint internal_quality_issues_problem_case_check
      check (problem_case is null or problem_case in ('individual', 'recurring', 'safety'));
  end if;
end $$;

alter table public.internal_quality_issues
  alter column problem_case set default 'individual';

create index if not exists idx_internal_quality_issues_org_unit
  on public.internal_quality_issues (reporting_org_unit_id);

create index if not exists idx_internal_quality_issues_case
  on public.internal_quality_issues (problem_case);
