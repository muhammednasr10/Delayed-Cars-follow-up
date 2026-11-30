-- أعمدة استيراد يدات العزم من شيت المعايرة:
-- سيريال، رينج، محطة، منطقة عمل، عزم، عزم آخر محاولة، فرق، نتيجة، نوع العدة، ملاحظات

alter table public.line_equipment
  add column if not exists station text,
  add column if not exists work_area text,
  add column if not exists torque_nm numeric,
  add column if not exists last_attempt_torque_nm numeric,
  add column if not exists torque_difference text,
  add column if not exists tool_variant text;

comment on column public.line_equipment.station is
  'المحطة من شيت المعايرة (مثل TRIM SUB / FINAL).';
comment on column public.line_equipment.work_area is
  'منطقة العمل من شيت الاستيراد.';
comment on column public.line_equipment.torque_nm is
  'العزم المستهدف (Set Point) بوحدة Nm.';
comment on column public.line_equipment.last_attempt_torque_nm is
  'عزم آخر محاولة معايرة بوحدة Nm.';
comment on column public.line_equipment.torque_difference is
  'الفرق بعد المعايرة (نسبة أو قيمة كما في الشيت).';
comment on column public.line_equipment.tool_variant is
  'تصنيف العدة من الشيت مثل FIXED أو Adjustable.';

create index if not exists idx_line_equipment_serial_number
  on public.line_equipment (serial_number)
  where serial_number is not null;
