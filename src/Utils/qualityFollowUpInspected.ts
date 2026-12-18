export type ExitProductivityQty = {
  modelId: string
  workDate: string
  quantity: number
}

export type InspectedModel = {
  id: string
  name: string
  parentId: string | null
}

const ALL_LABELS = new Set(['all', 'كل', 'كل الموديلات', 'all models', '*'])

const SHEET_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const MONTHS: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12'
}

export function parseFollowUpDate(value: string): string | null {
  const trimmed = value.trim()
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const named = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/)
  if (!named) return null
  const month = MONTHS[named[2].slice(0, 3).toLowerCase()]
  if (!month) return null
  return `${named[3]}-${month}-${named[1].padStart(2, '0')}`
}

function normalizeLabel(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function isoDayNumber(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1) / 86_400_000
}

function isoFromDayNumber(day: number): string {
  const date = new Date(day * 86_400_000)
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dayOfMonth = String(date.getUTCDate()).padStart(2, '0')
  return `${date.getUTCFullYear()}-${month}-${dayOfMonth}`
}

export function formatFollowUpDateTime(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return formatFollowUpDay(trimmed)
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return trimmed
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${formatFollowUpDay(iso)} ${hours}:${minutes}`
}

export function formatFollowUpDay(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return iso
  return `${match[3]} ${SHEET_MONTHS[Number(match[2]) - 1]} ${match[1]}`
}

export function inspectedModelIds(label: string, models: InspectedModel[]): Set<string> | 'all' {
  const parts = label
    .split(/[,،]/)
    .map(part => normalizeLabel(part))
    .filter(Boolean)
  if (parts.length === 0 || parts.some(part => ALL_LABELS.has(part))) return 'all'
  const ids = new Set<string>()
  for (const key of parts) {
    for (const model of models) {
      if (normalizeLabel(model.name) === key) ids.add(model.id)
    }
  }
  for (const model of models) {
    if (model.parentId && ids.has(model.parentId)) ids.add(model.id)
  }
  return ids
}

/** سيارات خروج التجميع من بداية الإجراء حتى الإغلاق أو اليوم، حسب الموديل. */
export function countAssemblyExitInspected(
  row: { model: string; actionStart: string; actualClosure: string },
  days: ExitProductivityQty[],
  models: InspectedModel[],
  today: string
): number | null {
  const start = parseFollowUpDate(row.actionStart)
  if (!start) return null
  const closed = parseFollowUpDate(row.actualClosure)
  const end = closed && closed < today ? closed : today
  if (end < start) return 0
  const allowed = inspectedModelIds(row.model, models)
  if (allowed !== 'all' && allowed.size === 0) return 0
  return days.reduce((sum, day) => {
    if (day.workDate < start || day.workDate > end) return sum
    if (allowed !== 'all' && !allowed.has(day.modelId)) return sum
    return sum + Math.max(0, day.quantity)
  }, 0)
}

/** تاريخ وصول المفحوص للمستهدف، أو التاريخ المتوقع لو لسه موصلش. */
export function inspectedTargetClosure(
  row: { model: string; actionStart: string; actualClosure: string },
  days: ExitProductivityQty[],
  models: InspectedModel[],
  target: number,
  today: string
): { date: string; projected: boolean } | null {
  if (!Number.isFinite(target) || target <= 0) return null
  const start = parseFollowUpDate(row.actionStart)
  if (!start) return null
  const closed = parseFollowUpDate(row.actualClosure)
  const end = closed && closed < today ? closed : today
  if (end < start) return null
  const allowed = inspectedModelIds(row.model, models)
  if (allowed !== 'all' && allowed.size === 0) return null

  const byDate = new Map<string, number>()
  for (const day of days) {
    if (day.workDate < start || day.workDate > end) continue
    if (allowed !== 'all' && !allowed.has(day.modelId)) continue
    byDate.set(day.workDate, (byDate.get(day.workDate) ?? 0) + Math.max(0, day.quantity))
  }

  let inspected = 0
  for (const date of [...byDate.keys()].sort()) {
    inspected += byDate.get(date) ?? 0
    if (inspected >= target) return { date, projected: false }
  }
  if (closed && closed < today) return null
  const elapsed = isoDayNumber(end) - isoDayNumber(start) + 1
  if (elapsed <= 0 || inspected <= 0) return null
  const extra = Math.ceil((target - inspected) / (inspected / elapsed))
  if (!Number.isFinite(extra) || extra <= 0) return { date: end, projected: false }
  return { date: isoFromDayNumber(isoDayNumber(end) + extra), projected: true }
}
