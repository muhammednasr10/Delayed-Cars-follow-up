export type AppPeriodMode = 'month' | 'range'

export type AppPeriod = {
  mode: AppPeriodMode
  year: number
  month: number
  /** Inclusive YYYY-MM-DD. The whole month when mode is month. */
  from: string
  to: string
}

const STORAGE_KEY = 'app_period_v1'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function currentYm(now = new Date()): { year: number; month: number } {
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function monthBounds(year: number, month: number): { from: string; to: string } {
  const last = new Date(year, month, 0).getDate()
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` }
}

export function shiftYm(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month - 1 + delta, 1)
  return { year: date.getFullYear(), month: date.getMonth() + 1 }
}

export function periodFromMonth(year: number, month: number): AppPeriod {
  const bounds = monthBounds(year, month)
  return { mode: 'month', year, month, ...bounds }
}

export function periodFromRange(from: string, to: string): AppPeriod | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null
  const start = from <= to ? from : to
  const end = from <= to ? to : from
  const [year, month] = start.split('-').map(Number)
  if (!year || !month || month < 1 || month > 12) return null
  return { mode: 'range', year, month, from: start, to: end }
}

export function dateInPeriod(day: string, period: Pick<AppPeriod, 'from' | 'to'>): boolean {
  return day >= period.from && day <= period.to
}

export function localDayKeyFromIso(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Months touched by the period, earliest first. Capped so a bad range cannot fan out. */
export function monthsInPeriod(period: AppPeriod): { year: number; month: number }[] {
  if (period.mode === 'month') return [{ year: period.year, month: period.month }]
  const end = period.to.slice(0, 7)
  const months: { year: number; month: number }[] = []
  let year = period.year
  let month = period.month
  while (months.length < 24) {
    months.push({ year, month })
    const key = `${year}-${pad(month)}`
    if (key >= end) break
    const next = shiftYm(year, month, 1)
    year = next.year
    month = next.month
  }
  return months
}

export function formatPeriodDay(day: string): string {
  const [year, month, date] = day.split('-')
  if (!year || !month || !date) return day
  return `${date}/${month}/${year}`
}

export function loadStoredPeriod(): AppPeriod {
  const now = periodFromMonth(currentYm().year, currentYm().month)
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return now
    const parsed = JSON.parse(raw) as Partial<AppPeriod>
    if (parsed.mode === 'range' && parsed.from && parsed.to) {
      return periodFromRange(parsed.from, parsed.to) ?? now
    }
    if (parsed.year && parsed.month) return periodFromMonth(parsed.year, parsed.month)
  } catch {
    return now
  }
  return now
}

export function savePeriod(period: AppPeriod): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(period))
  } catch {
    // Private mode can reject storage; the in-memory period still drives the session.
  }
}
