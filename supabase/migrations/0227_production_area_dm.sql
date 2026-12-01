-- Allow productivity and stop records to be stored on the DM production tab.

alter table public.entry_productivity_daily
  drop constraint if exists entry_productivity_daily_area_check;
alter table public.entry_productivity_daily
  add constraint entry_productivity_daily_area_check
  check (production_area in ('body', 'paint', 'assembly', 'externalRepair', 'dm'));

alter table public.exit_productivity_daily
  drop constraint if exists exit_productivity_daily_area_check;
alter table public.exit_productivity_daily
  add constraint exit_productivity_daily_area_check
  check (production_area in ('body', 'paint', 'assembly', 'externalRepair', 'dm'));

alter table public.repair_productivity_daily
  drop constraint if exists repair_productivity_daily_area_check;
alter table public.repair_productivity_daily
  add constraint repair_productivity_daily_area_check
  check (production_area in ('body', 'paint', 'assembly', 'externalRepair', 'dm'));

alter table public.productivity_delay_reasons
  drop constraint if exists productivity_delay_reasons_area_check;
alter table public.productivity_delay_reasons
  add constraint productivity_delay_reasons_area_check
  check (production_area in ('body', 'paint', 'assembly', 'externalRepair', 'dm'));

alter table public.production_line_stops
  drop constraint if exists production_line_stops_area_check;
alter table public.production_line_stops
  add constraint production_line_stops_area_check
  check (production_area in ('body', 'paint', 'assembly', 'externalRepair', 'dm'));
