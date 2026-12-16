import type { EntryProductivityDay } from '../Types/entryProductivity'
import type { QualityNoteRecord } from '../Types/qualityNote'
import type { Station } from '../Types/settings'
import { fishboneCauseSummary, parseQualityNoteFishbone } from './qualityNoteFishbone'
import {
  followUpColumnStatus,
  followUpRowKey,
  studyDraftFor,
  type FollowUpActionRecord
} from './qualityFollowUpActions'
import {
  countAssemblyExitInspected,
  formatFollowUpDay,
  inspectedTargetClosure,
  parseFollowUpDate,
  type InspectedModel
} from './qualityFollowUpInspected'
import {
  followUpRejectedMeasure,
  parseReportStationRejects,
  reportRejectsPayload,
  type FollowUpRejectedScope,
  type QualityFollowUpRow
} from './qualityFollowUpSheet'
import { normalizeStationType } from './stationDisplay'
import { formatStationReferenceCode } from './stationHierarchy'

export type FollowUpStatKey = 'open' | 'rejected' | 'study' | 'closed'
export type FollowUpOptionSkip = 'model' | 'status' | 'class' | 'station'

export type FollowUpListFilters = {
  query: string
  stat: FollowUpStatKey | null
  models: string[]
  statuses: string[]
  classes: string[]
  stations: string[]
}

export type FollowUpViewContext = {
  actions: Record<string, FollowUpActionRecord>
  exitDays: EntryProductivityDay[]
  exitReady: boolean
  models: InspectedModel[]
  pageTarget: number | null
  modelTargets: Record<string, number>
  rejectedLimit: number | null
  rejectedScope: FollowUpRejectedScope
  today: string
}

export type FollowUpRowView = {
  status: ReturnType<typeof followUpColumnStatus>
  inspected: string
  target: number | null
  closure: { text: string; projected: boolean }
  rejectedTotal: string
  rejectedOver: boolean
  rootCause: string
  reportTitle: string
  late: boolean
  ageDays: number | null
}

export type FollowUpIndexedRow = {
  row: QualityFollowUpRow
  view: FollowUpRowView
}

export type FollowUpCountedOption = {
  value: string
  label: string
  count: number
}

function stationChoice(station: Station): string {
  const code = formatStationReferenceCode(station.station_number)
  const name = station.station_name?.trim()
  return name ? `${code} · ${name}` : code
}

function choicesFor(stations: Station[], accept: (station: Station) => boolean): string[] {
  const active = stations.filter(station => station.is_active)
  const matched = active.filter(accept)
  const source = matched.length > 0 ? matched : active
  return [...new Set(source.map(stationChoice))].sort((a, b) => a.localeCompare(b, 'en'))
}

export function followUpStationChoices(stations: Station[]) {
  return {
    inspection: choicesFor(stations, station => normalizeStationType(station.station_type) === 'quality'),
    assembly: choicesFor(stations, station => {
      const type = normalizeStationType(station.station_type)
      return type === 'main_line' || type === 'side_assembly'
    })
  }
}

function asNumber(value: string): number | null {
  const parsed = Number(value.trim())
  return Number.isFinite(parsed) ? parsed : null
}

const ALL_MODEL_LABELS = new Set(['', 'all', 'كل', 'كل الموديلات', 'all models', '*'])

export function followUpModelTarget(model: string, targets: Record<string, number>, fallback: number | null): number | null {
  const key = model.trim().toLowerCase()
  if (ALL_MODEL_LABELS.has(key)) return fallback
  for (const [name, qty] of Object.entries(targets)) {
    if (name.trim().toLowerCase() === key && qty > 0) return qty
  }
  return fallback
}

function sameFollowUpText(left: string, right: string) {
  return left.trim().toLowerCase().replace(/\s+/g, ' ') === right.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** مشكلة تانية بنفس الموديل ونوع العيب والجزء. */
export function findFollowUpRepeat(
  rows: QualityFollowUpRow[],
  draft: { caseId?: string; model: string; defectType: string; defectPart: string }
): QualityFollowUpRow | null {
  const type = draft.defectType.trim()
  const part = draft.defectPart.trim()
  if (!type || !part) return null
  const model = draft.model.trim()
  return (
    rows.find(row => {
      if (draft.caseId && row.caseId === draft.caseId) return false
      const rowModel = row.model.trim()
      const modelMatches =
        sameFollowUpText(model, rowModel) || ALL_MODEL_LABELS.has(model.toLowerCase()) || ALL_MODEL_LABELS.has(rowModel.toLowerCase())
      return modelMatches && sameFollowUpText(row.defectType || row.problem, type) && sameFollowUpText(row.defectPart ?? '', part)
    }) ?? null
  )
}

function shownRootCause(row: QualityFollowUpRow, action?: FollowUpActionRecord): string {
  if (row.rootCause.trim()) return row.rootCause
  const raw = action?.study8d?.d4RootCause?.trim() ?? ''
  if (!raw || (!raw.startsWith('{') && !raw.startsWith('['))) return raw
  return fishboneCauseSummary(parseQualityNoteFishbone(raw))
}

export function followUpRowView(row: QualityFollowUpRow, ctx: FollowUpViewContext): FollowUpRowView {
  const action = ctx.actions[followUpRowKey(row)]
  const counted = ctx.exitReady ? countAssemblyExitInspected(row, ctx.exitDays, ctx.models, ctx.today) : null
  const inspected = counted == null ? row.inspectedQty.trim() : String(counted)
  const parsedTarget = Number(row.targetQty)
  const rowTarget = Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null
  const target = followUpModelTarget(row.model, ctx.modelTargets, ctx.pageTarget ?? rowTarget)
  const found = ctx.exitReady && target != null ? inspectedTargetClosure(row, ctx.exitDays, ctx.models, target, ctx.today) : null
  const storedClosure = parseFollowUpDate(row.targetClosure)
  const closureIso = found?.date ?? (ctx.exitReady && target != null ? null : storedClosure)
  const projected = found ? found.projected : Boolean(storedClosure)
  const closure = closureIso
    ? { text: found || !row.targetClosure.trim() ? formatFollowUpDay(closureIso) : row.targetClosure.trim(), projected }
    : { text: '', projected: false }
  const rejected = followUpRejectedMeasure(row, ctx.rejectedScope)
  const status = followUpColumnStatus({
      study8d: action?.study8d,
      studyStarted: Boolean(action?.studyStarted || action?.studyStatus || action?.study8d),
      problem: row.problem,
      rootCause: row.rootCause,
      inspected: asNumber(inspected),
      target,
    rejected: rejected ?? 0,
    rejectedLimit: ctx.rejectedLimit
  })
  return {
    status,
    inspected,
    target,
    closure,
    rejectedTotal: reportRejectsPayload(parseReportStationRejects(row), row.rejectedQty).rejectedQty,
    rejectedOver: ctx.rejectedLimit != null && rejected != null && rejected >= ctx.rejectedLimit,
    rootCause: shownRootCause(row, action),
    reportTitle: parseReportStationRejects(row)
      .map(item => (item.qty ? `${item.station} (${item.qty})` : item.station))
      .join('، '),
    late: status.kind !== 'closed' && projected && closureIso != null && closureIso < ctx.today,
    ageDays: status.kind === 'closed' ? null : followUpOpenDays(row.actionStart, ctx.today)
  }
}

function followUpOpenDays(startRaw: string, today: string): number | null {
  const start = parseFollowUpDate(startRaw)
  if (!start || start > today) return null
  const [year, month, day] = start.split('-').map(Number)
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number)
  const from = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)
  const to = Date.UTC(todayYear ?? 0, (todayMonth ?? 1) - 1, todayDay ?? 1)
  return Math.max(0, Math.round((to - from) / 86_400_000))
}

export function indexFollowUpRows(rows: QualityFollowUpRow[], ctx: FollowUpViewContext): FollowUpIndexedRow[] {
  return rows.map(row => ({ row, view: followUpRowView(row, ctx) }))
}

export function followUpStats(indexed: FollowUpIndexedRow[]) {
  let open = 0
  let rejected = 0
  let study = 0
  let closed = 0
  for (const item of indexed) {
    if (item.view.status.kind === 'closed') closed += 1
    else if (item.view.status.kind === 'study') study += 1
    else open += 1
    if (item.view.rejectedOver) rejected += 1
  }
  return { open, rejected, study, closed }
}

export function followUpAsStudyNote(row: QualityFollowUpRow, action?: FollowUpActionRecord): QualityNoteRecord {
  return {
    id: followUpRowKey(row),
    vehicleModelIds: [],
    modelNames: row.model ? [row.model] : [],
    stationId: null,
    stationCode: row.stations || null,
    stationName: row.stations || null,
    workerLineStationId: null,
    workerLineCode: null,
    category: '',
    severity: 'recurring',
    repairTime: 'little',
    status: action?.studyStatus === 'closed' ? 'closed' : 'under_study',
    description: row.problem,
    studyNotes: action?.studyNotes ?? null,
    study8d: studyDraftFor(row, action),
    vins: [],
    notedAt: row.actionStart,
    createdAt: '',
    updatedAt: ''
  }
}

export { followUpFilterOptions, visibleFollowUpRows } from './qualityFollowUpFilters'
export { followUpRanks } from './qualityFollowUpRanks'
