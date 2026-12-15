import type { MissingPartDetail } from '../Types/missingPart'
import type { VehicleModel } from '../Types/settings'
import type { ExcelCellMerge, ExcelSheet } from './tableExport'
import { buildFamilyVehicleCounts, localDayKey, shortageDurationDays } from './missingPartPageUtils'
import { formatVehicleColorLabel } from './vehicleColorLabel'

export type CausingSummaryLine = {
  vehicleId: string
  modelName: string
  department: string
}

export type CausingDepartmentTotal = {
  department: string
  vehicles: number
  lines: number
}

export type CausingModelTotal = {
  model: string
  department: string
  vehicles: number
  lines: number
}

type Bucket = { vehicles: Set<string>; lines: number }

function bump(bucket: Bucket, vehicleId: string) {
  bucket.vehicles.add(vehicleId)
  bucket.lines += 1
}

export function summarizeCausingDepartments(lines: CausingSummaryLine[]): {
  byDepartment: CausingDepartmentTotal[]
  byModel: CausingModelTotal[]
} {
  const byDepartment = new Map<string, Bucket>()
  const byModel = new Map<string, Bucket & { model: string; department: string }>()

  for (const line of lines) {
    const department = line.department.trim() || '—'
    const model = line.modelName.trim() || '—'
    const deptBucket = byDepartment.get(department) ?? { vehicles: new Set<string>(), lines: 0 }
    bump(deptBucket, line.vehicleId)
    byDepartment.set(department, deptBucket)

    const modelKey = `${model}\u0000${department}`
    const modelBucket = byModel.get(modelKey) ?? { vehicles: new Set<string>(), lines: 0, model, department }
    bump(modelBucket, line.vehicleId)
    byModel.set(modelKey, modelBucket)
  }

  const byCount = (a: { vehicles: number; lines: number }, b: { vehicles: number; lines: number }, labelA: string, labelB: string) =>
    b.vehicles - a.vehicles || b.lines - a.lines || labelA.localeCompare(labelB, 'ar')

  return {
    byDepartment: [...byDepartment.entries()]
      .map(([department, bucket]) => ({ department, vehicles: bucket.vehicles.size, lines: bucket.lines }))
      .sort((a, b) => byCount(a, b, a.department, b.department)),
    byModel: [...byModel.values()]
      .map(bucket => ({
        model: bucket.model,
        department: bucket.department,
        vehicles: bucket.vehicles.size,
        lines: bucket.lines
      }))
      .sort((a, b) => byCount(a, b, `${a.model}${a.department}`, `${b.model}${b.department}`))
  }
}

/** DD/MM/YYYY to match the reference daily shortage workbook. */
export function formatDailyReportDate(dayKey: string): string {
  const [year, month, day] = dayKey.split('-').map(Number)
  if (!year || !month || !day) return dayKey
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`
}

export type DailyReportFamilySummaryLabels = {
  completedTitle: string
  newTitle: string
  currentTitle: string
  total: string
}

export type DailyReportDetailLabels = {
  vin: string
  model: string
  color: string
  reason: string
  causingDepartment: string
  reasonClass: string
  delayDays: string
  expectedEnd: string
  daysUntilArchive: string
}

/** Inclusive calendar days from the shortage day through asOfDay. Same day = 1. Future start = 0. */
export function delayDaysAsOf(createdAt: string, asOfDayKey: string): number | null {
  const from = localDayKey(createdAt)
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(asOfDayKey)) return null
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = asOfDayKey.split('-').map(Number)
  if (!fy || !fm || !fd || !ty || !tm || !td) return null
  const start = Date.UTC(fy, fm - 1, fd)
  const end = Date.UTC(ty, tm - 1, td)
  if (end < start) return 0
  return Math.floor((end - start) / 86_400_000) + 1
}

function daysUntilArchiveByVehicle(items: MissingPartDetail[]): Map<string, number | null> {
  const byVehicle = new Map<string, MissingPartDetail[]>()
  for (const item of items) {
    const list = byVehicle.get(item.vehicleId) ?? []
    list.push(item)
    byVehicle.set(item.vehicleId, list)
  }
  const days = new Map<string, number | null>()
  for (const [vehicleId, lines] of byVehicle) {
    days.set(vehicleId, shortageDurationDays(lines))
  }
  return days
}

export type DailyReportSheetNames = {
  summary: string
  new: string
  completed: string
  current: string
}

/** One summary block: title row + family header + counts (Total first). */
export function buildFamilyCountSummaryBlock(
  items: MissingPartDetail[],
  models: VehicleModel[],
  dayKey: string,
  title: string,
  totalLabel: string
): Array<Array<string | number>> {
  const { total, byFamily } = buildFamilyVehicleCounts(items, models)
  const families = byFamily.map(row => row.familyName)
  const counts = byFamily.map(row => row.count)
  return [
    [formatDailyReportDate(dayKey), title],
    [totalLabel, ...families],
    [total, ...counts]
  ]
}

function detailBaseRow(
  item: MissingPartDetail,
  reasonLabel: (code: string) => string,
  departmentLabel: (code: string) => string
): Array<string | number> {
  return [
    item.vin,
    item.modelName || '—',
    formatVehicleColorLabel(item.colorName, item.colorCode) || '—',
    item.partDescription.trim() || '—',
    departmentLabel(item.department),
    reasonLabel(item.reason)
  ]
}

export function buildDailyDetailSheetRows(
  items: MissingPartDetail[],
  labels: DailyReportDetailLabels,
  reasonLabel: (code: string) => string,
  departmentLabel: (code: string) => string,
  extra: 'none' | 'current' | 'completed' = 'none',
  asOfDayKey = ''
): Array<Array<string | number>> {
  const sorted = [...items].sort(
    (a, b) =>
      a.vin.localeCompare(b.vin, undefined, { numeric: true }) ||
      a.modelName.localeCompare(b.modelName, 'ar') ||
      a.partDescription.localeCompare(b.partDescription, 'ar')
  )
  const header = [
    labels.vin,
    labels.model,
    labels.color,
    labels.reason,
    labels.causingDepartment,
    labels.reasonClass
  ]
  if (extra === 'current') header.push(labels.delayDays, labels.expectedEnd)
  if (extra === 'completed') header.push(labels.daysUntilArchive)

  const archiveDays = extra === 'completed' ? daysUntilArchiveByVehicle(sorted) : null

  return [
    header,
    ...sorted.map(item => {
      const row = detailBaseRow(item, reasonLabel, departmentLabel)
      if (extra === 'current') {
        row.push(delayDaysAsOf(item.createdAt, asOfDayKey) ?? '', '')
      }
      if (extra === 'completed') {
        row.push(archiveDays?.get(item.vehicleId) ?? '')
      }
      return row
    })
  ]
}

/** دمج خلايا نفس الشاسيه، والأعمدة المطابقة فقط. الأعمدة المختلفة تفضل صفوفًا منفصلة. */
export function sameChassisMerges(rows: Array<Array<string | number>>): ExcelCellMerge[] {
  const merges: ExcelCellMerge[] = []
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
  let start = 1
  while (start < rows.length) {
    const vin = String(rows[start]?.[0] ?? '').trim()
    let end = start
    if (vin) {
      while (end + 1 < rows.length && String(rows[end + 1]?.[0] ?? '').trim() === vin) end += 1
    }
    if (end > start) {
      for (let col = 0; col < width; col += 1) {
        const first = rows[start]?.[col] ?? ''
        let same = true
        for (let row = start + 1; row <= end; row += 1) {
          if ((rows[row]?.[col] ?? '') !== first) {
            same = false
            break
          }
        }
        if (same) merges.push({ r1: start, c1: col, r2: end, c2: col })
      }
    }
    start = end + 1
  }
  return merges
}

function detailSheet(rows: Array<Array<string | number>>): Pick<ExcelSheet, 'rows' | 'merges'> {
  const merges = sameChassisMerges(rows)
  return merges.length > 0 ? { rows, merges } : { rows }
}

export function buildDailyShortageExcelSheets(input: {
  dayKey: string
  models: VehicleModel[]
  newItems: MissingPartDetail[]
  completedItems: MissingPartDetail[]
  currentItems: MissingPartDetail[]
  sheetNames: DailyReportSheetNames
  summaryLabels: DailyReportFamilySummaryLabels
  detailLabels: DailyReportDetailLabels
  reasonLabel: (code: string) => string
  departmentLabel: (code: string) => string
}): ExcelSheet[] {
  const completedBlock = buildFamilyCountSummaryBlock(
    input.completedItems,
    input.models,
    input.dayKey,
    input.summaryLabels.completedTitle,
    input.summaryLabels.total
  )
  const newBlock = buildFamilyCountSummaryBlock(
    input.newItems,
    input.models,
    input.dayKey,
    input.summaryLabels.newTitle,
    input.summaryLabels.total
  )
  const currentBlock = buildFamilyCountSummaryBlock(
    input.currentItems,
    input.models,
    input.dayKey,
    input.summaryLabels.currentTitle,
    input.summaryLabels.total
  )

  const summaryRows: Array<Array<string | number>> = [
    ...completedBlock,
    [],
    [],
    ...newBlock,
    [],
    [],
    ...currentBlock
  ]

  // Title + column header for each of the three summary tables.
  const summaryHeaderRows = [0, 1, 5, 6, 10, 11]

  return [
    {
      name: input.sheetNames.summary,
      rows: summaryRows,
      headerRows: summaryHeaderRows
    },
    {
      name: input.sheetNames.new,
      ...detailSheet(
        buildDailyDetailSheetRows(input.newItems, input.detailLabels, input.reasonLabel, input.departmentLabel)
      )
    },
    {
      name: input.sheetNames.completed,
      ...detailSheet(
        buildDailyDetailSheetRows(
          input.completedItems,
          input.detailLabels,
          input.reasonLabel,
          input.departmentLabel,
          'completed'
        )
      )
    },
    {
      name: input.sheetNames.current,
      ...detailSheet(
        buildDailyDetailSheetRows(
          input.currentItems,
          input.detailLabels,
          input.reasonLabel,
          input.departmentLabel,
          'current',
          input.dayKey
        )
      )
    }
  ]
}
