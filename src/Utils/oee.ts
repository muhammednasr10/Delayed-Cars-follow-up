import type { PlanDayType } from '../Types/productionPlanWorkDayDaily'
import { isElapsedWorkingDay, isWorkDateFinished } from './productionPlanWorkDayDaily'

export type OeeDayInput = {
  workDate: string
  dayType: PlanDayType
  plannedHours: number
  actualHours: number
  workDespiteVacation: boolean
  stopMinutes: number
  exitProductivity: number
  repairProductivity: number
}

export type OeeFactors = {
  availability: number | null
  performance: number | null
  quality: number | null
  oee: number | null
  plannedHours: number
  stopHours: number
  operatingHours: number
  exit: number
  repair: number
  good: number
}

function ratio(part: number, whole: number): number | null {
  if (whole <= 0) return null
  return part / whole
}

/** ساعات التشغيل ÷ ساعات الخطة. التوقف يتنقص من الخطة. */
export function oeeAvailability(plannedHours: number, stopMinutes: number): {
  availability: number | null
  stopHours: number
  operatingHours: number
} {
  const stopHours = Math.max(0, stopMinutes) / 60
  const operatingHours = Math.max(0, plannedHours - stopHours)
  return { availability: ratio(operatingHours, plannedHours), stopHours, operatingHours }
}

/** خروج التجميع ÷ (ساعات التشغيل × معدل الخط). */
export function oeePerformance(exit: number, operatingHours: number, lineJph: number): number | null {
  return ratio(exit, operatingHours * lineJph)
}

/** الخروج بعد خصم تسليم الريبير، مقسوم على الخروج. */
export function oeeQuality(exit: number, repair: number): { quality: number | null; good: number; repair: number } {
  const repairCount = Math.max(0, repair)
  const produced = Math.max(0, exit)
  const good = Math.max(0, produced - Math.min(repairCount, produced))
  return { quality: ratio(good, produced), good, repair: repairCount }
}

export function combineOee(availability: number | null, performance: number | null, quality: number | null): number | null {
  if (availability == null || performance == null || quality == null) return null
  return availability * performance * quality
}

export function oeeFromTotals(
  plannedHours: number,
  stopMinutes: number,
  exit: number,
  repair: number,
  lineJph: number
): OeeFactors {
  const time = oeeAvailability(plannedHours, stopMinutes)
  const speed = oeePerformance(exit, time.operatingHours, lineJph)
  const cars = oeeQuality(exit, repair)
  return {
    availability: time.availability,
    performance: speed,
    quality: cars.quality,
    oee: combineOee(time.availability, speed, cars.quality),
    plannedHours,
    stopHours: time.stopHours,
    operatingHours: time.operatingHours,
    exit,
    repair: cars.repair,
    good: cars.good
  }
}

export function oeeForWorkDay(row: OeeDayInput, lineJph: number): OeeFactors {
  const plannedHours = row.plannedHours > 0 ? row.plannedHours : row.actualHours
  return oeeFromTotals(plannedHours, row.stopMinutes, row.exitProductivity, row.repairProductivity, lineJph)
}

export function isWorkedOeeDay(row: OeeDayInput, today: string): boolean {
  return isWorkDateFinished(row.workDate, today) && isElapsedWorkingDay(row)
}

export function oeeWorkedDays<T extends OeeDayInput>(
  rows: T[],
  lineJph: number,
  today: string
): { row: T; factors: OeeFactors }[] {
  return rows.filter(row => isWorkedOeeDay(row, today)).map(row => ({ row, factors: oeeForWorkDay(row, lineJph) }))
}

export function summarizeOee(days: OeeFactors[], lineJph: number): OeeFactors {
  const plannedHours = days.reduce((sum, day) => sum + day.plannedHours, 0)
  const stopMinutes = days.reduce((sum, day) => sum + day.stopHours * 60, 0)
  const exit = days.reduce((sum, day) => sum + day.exit, 0)
  const repair = days.reduce((sum, day) => sum + day.repair, 0)
  return oeeFromTotals(plannedHours, stopMinutes, exit, repair, lineJph)
}

export function formatOeePercent(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${Math.round(value * 1000) / 10}%`
}
