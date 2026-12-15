import type { MissingPartDetail, MissingPartFilters } from '../Types/missingPart'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import type { VehicleModel } from '../Types/settings'
import { inferParentNameFromVariant } from './vehicleModelHierarchy'
import { employeeMatchesOrgFilter } from './employeeOrgPicker'

/** Sentinel for «show rows with no value in this field». */
export const MP_FILTER_UNASSIGNED = '__unassigned__'

export function isUnassignedFilter(value: string | string[]): boolean {
  if (Array.isArray(value)) return value.includes(MP_FILTER_UNASSIGNED)
  return value === MP_FILTER_UNASSIGNED
}

function isEmptyDepartmentValue(value: string | null | undefined): boolean {
  return !value?.trim()
}

/**
 * Unique vehicles that still need a value for the field (at least one line empty).
 * Badge shows remaining work — 0 means everything is assigned.
 */
export function countVehiclesWithUnassignedField(
  items: MissingPartDetail[],
  field: (item: MissingPartDetail) => string | null | undefined
): number {
  const missing = new Set<string>()
  for (const item of items) {
    if (isEmptyDepartmentValue(field(item))) missing.add(item.vehicleId)
  }
  return missing.size
}

/** Distinct vehicles per non-empty field value. */
export function countVehiclesByField(
  items: MissingPartDetail[],
  field: (item: MissingPartDetail) => string | null | undefined
): Map<string, number> {
  const vehicles = new Map<string, Set<string>>()
  for (const item of items) {
    const key = field(item)?.trim()
    if (!key) continue
    const ids = vehicles.get(key) ?? new Set<string>()
    ids.add(item.vehicleId)
    vehicles.set(key, ids)
  }
  return new Map([...vehicles].map(([key, ids]) => [key, ids.size]))
}

function matchesReasonFilter(rowReason: string | null | undefined, filterReasons: string[]): boolean {
  if (filterReasons.length === 0) return true
  const wantsUnassigned = filterReasons.includes(MP_FILTER_UNASSIGNED)
  const codes = filterReasons.filter(code => code !== MP_FILTER_UNASSIGNED)
  const empty = isEmptyDepartmentValue(rowReason)
  if (wantsUnassigned && empty) return true
  if (codes.length === 0) return false
  if (empty) return false
  return codes.includes(rowReason!.trim())
}

export const ACTIVE_COLS = [
  'select',
  'vin',
  'model',
  'color',
  'qty',
  'reason',
  'causingDepartment',
  'reasonClass',
  'completingDepartment',
  'dateTime',
  'actions'
] as const
export const HISTORY_COLS = [
  'select',
  'vin',
  'model',
  'color',
  'qty',
  'reason',
  'causingDepartment',
  'reasonClass',
  'completingDepartment',
  'dateTime',
  'completer',
  'resolvedAt',
  'daysInShortage',
  'actions'
] as const

export const cell = 'table-cell-compact whitespace-nowrap text-center align-middle'
export const actionsCell = `${cell} sticky z-20 overflow-visible bg-slate-900/95 shadow-[inset_8px_0_12px_rgba(0,0,0,0.3)]`
export const iconSize = 'h-[18px] w-[18px]'

export function isSchemaMissing(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('schema cache') || m.includes('could not find the table') || m.includes('does not exist')
}

/** `YYYY-MM` from shortageResolvedAt (UTC calendar month). */
export function resolvedMonthKey(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) {
    const raw = iso.slice(0, 7)
    return /^\d{4}-\d{2}$/.test(raw) ? raw : null
  }
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/** Distinct archive months from items, newest first. */
export function listResolvedMonths(items: MissingPartDetail[]): string[] {
  const set = new Set<string>()
  for (const i of items) {
    const key = resolvedMonthKey(i.shortageResolvedAt)
    if (key) set.add(key)
  }
  return [...set].sort((a, b) => b.localeCompare(a))
}

export function formatResolvedMonthLabel(monthKey: string, lang: string): string {
  const [ys, ms] = monthKey.split('-')
  const y = Number(ys)
  const m = Number(ms)
  if (!y || !m || m < 1 || m > 12) return monthKey
  const date = new Date(Date.UTC(y, m - 1, 1))
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date)
}

export function localDayKey(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) {
    const raw = iso.slice(0, 10)
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null
  }
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayLocalDayKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function matchesDepartmentFilter(
  rowDept: string | null | undefined,
  filterDeptIds: string[],
  orgUnits: FactoryOrgUnit[]
): boolean {
  if (filterDeptIds.length === 0) return true
  const wantsUnassigned = filterDeptIds.includes(MP_FILTER_UNASSIGNED)
  const deptIds = filterDeptIds.filter(id => id !== MP_FILTER_UNASSIGNED)
  const empty = isEmptyDepartmentValue(rowDept)

  if (wantsUnassigned && empty) return true
  if (deptIds.length === 0) return false
  if (empty) return false

  return deptIds.some(
    d => d === rowDept || (orgUnits.length > 0 && employeeMatchesOrgFilter(rowDept, d, orgUnits))
  )
}

export function hasActiveMissingPartFilters(filters: MissingPartFilters): boolean {
  return Boolean(
    filters.search.trim() ||
      filters.modelNames.length > 0 ||
      filters.departments.length > 0 ||
      filters.completingDepartments.length > 0 ||
      (filters.reasons?.length ?? 0) > 0 ||
      filters.followUpEmployeeId ||
      filters.resolvedMonth ||
      filters.dateFrom ||
      filters.dateTo ||
      (filters.vins?.length ?? 0) > 0
  )
}

export function applyFilters(
  items: MissingPartDetail[],
  filters: MissingPartFilters,
  options?: { dateField?: 'created' | 'resolved'; orgUnits?: FactoryOrgUnit[] }
) {
  const models = new Set(filters.modelNames)
  const orgUnits = options?.orgUnits ?? []
  const month = filters.resolvedMonth
  const dateFrom = filters.dateFrom?.trim() ?? ''
  const dateTo = filters.dateTo?.trim() ?? ''
  const dateField = options?.dateField ?? 'created'
  const reasonFilters = filters.reasons ?? []
  const base = items
    .filter(i => models.size === 0 || models.has(i.modelName))
    .filter(i => matchesDepartmentFilter(i.department, filters.departments, orgUnits))
    .filter(i => matchesDepartmentFilter(i.completingDepartment, filters.completingDepartments, orgUnits))
    .filter(i => matchesReasonFilter(i.reason, reasonFilters))
    .filter(i => {
      const followUp = filters.followUpEmployeeId
      if (!followUp) return true
      if (followUp === MP_FILTER_UNASSIGNED) return (i.followUpEmployeeIds?.length ?? 0) === 0 && !i.followUpEmployeeId
      return i.followUpEmployeeIds?.includes(followUp) || i.followUpEmployeeId === followUp
    })
    .filter(i => !month || resolvedMonthKey(i.shortageResolvedAt) === month)
    .filter(i => {
      if (!dateFrom && !dateTo) return true
      const day = localDayKey(dateField === 'resolved' ? i.shortageResolvedAt : i.createdAt)
      if (!day) return false
      if (dateFrom && day < dateFrom) return false
      if (dateTo && day > dateTo) return false
      return true
    })

  const vinSet = new Set((filters.vins ?? []).map(v => v.trim().toUpperCase()).filter(Boolean))
  const scoped = vinSet.size === 0 ? base : base.filter(i => vinSet.has(i.vin.trim().toUpperCase()))

  const q = filters.search.trim().toLowerCase()
  if (!q) return scoped

  const matchingGroups = new Set<string>()
  for (const i of scoped) {
    if ([i.vin, i.partDescription, i.modelName].join(' ').toLowerCase().includes(q) && i.reportGroupId) {
      matchingGroups.add(i.reportGroupId)
    }
  }

  return scoped.filter(i => {
    if ([i.vin, i.partDescription, i.modelName].join(' ').toLowerCase().includes(q)) return true
    return Boolean(i.reportGroupId && matchingGroups.has(i.reportGroupId))
  })
}

export function isOpenShortageLine(part: Pick<MissingPartDetail, 'status' | 'shortageResolvedAt'>): boolean {
  return !part.shortageResolvedAt && part.status !== 'closed' && part.status !== 'cancelled'
}

/** Still on the current-shortages list (vehicle not archived), even if every line is closed. */
export function isUnarchivedShortageLine(part: Pick<MissingPartDetail, 'shortageResolvedAt'>): boolean {
  return !part.shortageResolvedAt
}

export function canCompleteVehicle(vehicleId: string, parts: MissingPartDetail[]): boolean {
  return parts.some(p => p.vehicleId === vehicleId && isUnarchivedShortageLine(p))
}

export function reporterNames(parts: MissingPartDetail[]): string {
  const names = [
    ...new Set(
      parts
        .map(p => p.createdByName?.trim() || p.createdByEmail?.trim())
        .filter((n): n is string => Boolean(n))
    )
  ]
  return names.length > 0 ? names.join(' · ') : '—'
}

export function completerNames(parts: MissingPartDetail[]): string {
  const names = [
    ...new Set(parts.map(p => p.shortageResolvedByName?.trim()).filter((n): n is string => Boolean(n)))
  ]
  return names.length > 0 ? names.join(' · ') : '—'
}

export function uniqueVehicleReps(parts: MissingPartDetail[]): MissingPartDetail[] {
  const seen = new Set<string>()
  const reps: MissingPartDetail[] = []
  for (const part of parts) {
    if (seen.has(part.vehicleId)) continue
    seen.add(part.vehicleId)
    reps.push(part)
  }
  return reps
}

export function uniqueIssueReps(parts: MissingPartDetail[]): MissingPartDetail[] {
  const map = new Map<string, MissingPartDetail>()
  for (const part of parts) {
    const key = shortageIssueRepKey(part)
    if (!map.has(key)) map.set(key, part)
  }
  return [...map.values()]
}

export function shortageIssueRepKey(
  part: Pick<MissingPartDetail, 'partDescription' | 'reason' | 'department'>
): string {
  return `${part.partDescription}|${part.reason}|${part.department}`
}

/** Fully installed, transferred, closed, or cancelled — keep it visible with a strikethrough. */
export function isShortageIssueDone(
  part: Pick<
    MissingPartDetail,
    'status' | 'installedQty' | 'requiredQty' | 'shortageResolvedAt' | 'transferredAt'
  >
): boolean {
  if (part.shortageResolvedAt || part.transferredAt) return true
  if (part.status === 'closed' || part.status === 'cancelled') return true
  return part.requiredQty > 0 && part.installedQty >= part.requiredQty
}

export function isUniqueIssueDone(rep: MissingPartDetail, pool: MissingPartDetail[]): boolean {
  const key = shortageIssueRepKey(rep)
  const matching = pool.filter(part => shortageIssueRepKey(part) === key)
  return matching.length > 0 && matching.every(isShortageIssueDone)
}

export function isMissingPartRowOpen(parts: MissingPartDetail[]): boolean {
  return parts.some(isOpenShortageLine)
}

export function openVehicleShortageLines(vehicleId: string, parts: MissingPartDetail[]): MissingPartDetail[] {
  return parts.filter(
    p => p.vehicleId === vehicleId && !p.shortageResolvedAt && p.status !== 'closed' && p.status !== 'cancelled'
  )
}

export function remainingInstallLineCount(parts: MissingPartDetail[]): number {
  return parts.filter(p => p.installedQty < p.requiredQty).length
}

export function isFirstVehicleRow(list: MissingPartDetail[], index: number, vehicleId: string): boolean {
  return list.findIndex(x => x.vehicleId === vehicleId) === index
}

export function earliestCreatedAt(parts: { createdAt?: string | null }[]): string {
  let min = ''
  for (const part of parts) {
    const created = part.createdAt ?? ''
    if (created && (!min || created < min)) min = created
  }
  return min
}

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fromDatetimeLocalValue(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

export function formatDateTime(iso: string, lang: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: '—', time: '—' }
  const locale = lang === 'ar' ? 'ar-EG' : 'en-GB'
  return {
    date: d.toLocaleDateString(locale),
    time: d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  }
}

/** Inclusive calendar days from first shortage to resolution (same day = 1). */
export function shortageDurationDays(parts: Pick<MissingPartDetail, 'createdAt' | 'shortageResolvedAt'>[]): number | null {
  let firstCreatedMs = Number.POSITIVE_INFINITY
  let lastResolvedMs = Number.NEGATIVE_INFINITY
  for (const part of parts) {
    const created = new Date(part.createdAt).getTime()
    if (!Number.isNaN(created) && created < firstCreatedMs) firstCreatedMs = created
    if (!part.shortageResolvedAt) continue
    const resolved = new Date(part.shortageResolvedAt).getTime()
    if (!Number.isNaN(resolved) && resolved > lastResolvedMs) lastResolvedMs = resolved
  }
  if (!Number.isFinite(firstCreatedMs) || !Number.isFinite(lastResolvedMs) || lastResolvedMs < firstCreatedMs) {
    return null
  }
  const start = new Date(firstCreatedMs)
  const end = new Date(lastResolvedMs)
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.floor((endDay - startDay) / 86_400_000) + 1
}

export type ModelVehicleCountRow = { model: string; count: number }

export type FamilyVehicleCountRow = {
  familyId: string
  familyName: string
  count: number
  variants: ModelVehicleCountRow[]
}

export function buildModelVehicleCounts(items: MissingPartDetail[]): {
  total: number
  byModel: ModelVehicleCountRow[]
} {
  const byModel = new Map<string, Set<string>>()
  for (const item of items) {
    const model = item.modelName?.trim() || '—'
    const set = byModel.get(model) ?? new Set<string>()
    set.add(item.vehicleId)
    byModel.set(model, set)
  }

  const byModelRows = [...byModel.entries()]
    .map(([model, ids]) => ({ model, count: ids.size }))
    .sort((a, b) => a.model.localeCompare(b.model, 'ar', { sensitivity: 'base' }))

  return {
    total: new Set(items.map(i => i.vehicleId)).size,
    byModel: byModelRows
  }
}

export type VariantVehicleSummary = {
  vehicleId: string
  vin: string
  modelName: string
  colorName: string | null
  colorCode: string | null
  colorHex: string | null
  parts: MissingPartDetail[]
}

export function buildVariantVehicleSummaries(items: MissingPartDetail[], variantName: string): VariantVehicleSummary[] {
  const normalized = variantName.trim().toUpperCase()
  const map = new Map<string, MissingPartDetail[]>()
  for (const item of items) {
    if (item.modelName.trim().toUpperCase() !== normalized) continue
    const list = map.get(item.vehicleId) ?? []
    list.push(item)
    map.set(item.vehicleId, list)
  }
  return [...map.entries()]
    .map(([vehicleId, parts]) => ({
      vehicleId,
      vin: parts[0].vin,
      modelName: parts[0].modelName,
      colorName: parts[0].colorName,
      colorCode: parts[0].colorCode,
      colorHex: parts[0].colorHex,
      parts
    }))
    .sort((a, b) => a.vin.localeCompare(b.vin, undefined, { numeric: true }))
}

export function buildFamilyVehicleCounts(
  items: MissingPartDetail[],
  models: VehicleModel[]
): { total: number; byFamily: FamilyVehicleCountRow[] } {
  const byName = new Map(models.map(m => [m.name.trim().toUpperCase(), m]))

  function resolve(modelName: string) {
    const name = modelName.trim() || '—'
    const model = byName.get(name.toUpperCase())
    if (model?.model_kind === 'family') {
      return { familyKey: model.id, familyName: model.name, variantName: model.name }
    }
    if (model?.parent_model_id) {
      const family = models.find(f => f.id === model.parent_model_id)
      const familyName = family?.name ?? inferParentNameFromVariant(model.name) ?? name
      return { familyKey: family?.id ?? model.parent_model_id, familyName, variantName: model.name }
    }
    const inferred = model ? inferParentNameFromVariant(model.name) : inferParentNameFromVariant(name)
    const familyName = inferred ?? name
    return { familyKey: `name:${familyName.toUpperCase()}`, familyName, variantName: name }
  }

  const families = new Map<string, { familyName: string; vehicles: Set<string>; variants: Map<string, Set<string>> }>()

  for (const item of items) {
    const { familyKey, familyName, variantName } = resolve(item.modelName)
    const bucket = families.get(familyKey) ?? { familyName, vehicles: new Set<string>(), variants: new Map() }
    bucket.vehicles.add(item.vehicleId)
    const variantSet = bucket.variants.get(variantName) ?? new Set<string>()
    variantSet.add(item.vehicleId)
    bucket.variants.set(variantName, variantSet)
    families.set(familyKey, bucket)
  }

  const byFamily = [...families.entries()]
    .map(([familyId, bucket]) => ({
      familyId,
      familyName: bucket.familyName,
      count: bucket.vehicles.size,
      variants: [...bucket.variants.entries()]
        .map(([model, ids]) => ({ model, count: ids.size }))
        .sort((a, b) => a.model.localeCompare(b.model, 'ar', { sensitivity: 'base' }))
    }))
    .sort((a, b) => a.familyName.localeCompare(b.familyName, 'ar', { sensitivity: 'base' }))

  return {
    total: new Set(items.map(i => i.vehicleId)).size,
    byFamily
  }
}

/** One header row and one count row for the shortages PDF/Excel preamble. */
export function modelCountExportSummary(
  items: MissingPartDetail[],
  models: VehicleModel[],
  totalLabel: string
): { headers: string[]; values: Array<string | number> } | null {
  const summary = buildFamilyVehicleCounts(items, models)
  if (summary.total === 0 || summary.byFamily.length === 0) return null
  return {
    headers: [totalLabel, ...summary.byFamily.map(row => row.familyName)],
    values: [summary.total, ...summary.byFamily.map(row => row.count)]
  }
}
