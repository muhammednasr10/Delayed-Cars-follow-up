import type { ProductionPlanWorkDayEdit } from '../Types/productionPlanWorkDayDaily'
import { localTodayIso } from './planningDailyTracking'
import { defaultPlannedHoursForDayType, isVacationOrFactoryHoliday, isWorkDateFinished } from './productionPlanWorkDayDaily'

/** يطبّق تعديل خلية على صف يوم العمل، ويظبط الساعات مع نوع اليوم. */
export function applyWorkDayPatch(
  row: ProductionPlanWorkDayEdit,
  patch: Partial<ProductionPlanWorkDayEdit>,
  today = localTodayIso()
): ProductionPlanWorkDayEdit {
  const updated = { ...row, ...patch }
  const finished = isWorkDateFinished(updated.workDate, today)
  if (patch.dayType && patch.plannedHours === undefined) {
    updated.plannedHours = defaultPlannedHoursForDayType(patch.dayType)
    if (isVacationOrFactoryHoliday(patch.dayType)) {
      updated.workDespiteVacation = false
      updated.actualHours = 0
    } else {
      updated.workDespiteVacation = false
      if (patch.actualHours === undefined) updated.actualHours = finished ? updated.plannedHours : 0
    }
  } else if (
    patch.plannedHours !== undefined &&
    patch.actualHours === undefined &&
    !isVacationOrFactoryHoliday(updated.dayType) &&
    (row.actualHours === 0 || row.actualHours === row.plannedHours)
  ) {
    updated.actualHours = finished ? patch.plannedHours : 0
  }
  if (patch.workDespiteVacation === false) updated.actualHours = 0
  if (!finished) updated.actualHours = 0
  return updated
}
