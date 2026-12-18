import { parseReportStationRejects, type QualityFollowUpRow } from './qualityFollowUpSheet'
import type {
  FollowUpCountedOption,
  FollowUpIndexedRow,
  FollowUpListFilters,
  FollowUpOptionSkip,
  FollowUpRowView,
  FollowUpStatKey
} from './qualityFollowUpView'

const PROBLEM_CLASSES = ['appearance', 'function', 'safety', 'repeat']
const STATUS_KINDS = ['new', 'study', 'closed']

function matchesQuery(row: QualityFollowUpRow, term: string) {
  if (!term) return true
  return [row.caseId, row.model, row.problem, row.defectType, row.defectDetail, row.defectPart, row.rootCause, row.reportStations, row.stations, row.assemblyStation, row.ownerName, row.vins, ...(row.vinList ?? [])]
    .join(' ')
    .toLowerCase()
    .includes(term)
}

function matchesStat(view: FollowUpRowView, stat: FollowUpStatKey | null) {
  if (!stat) return true
  if (stat === 'rejected') return view.rejectedOver
  if (stat === 'closed') return view.status.kind === 'closed'
  if (stat === 'study') return view.status.kind === 'study'
  return view.status.kind === 'new'
}

function reportStationsOf(row: QualityFollowUpRow) {
  return parseReportStationRejects(row).map(item => item.station)
}

function passes(item: FollowUpIndexedRow, filters: FollowUpListFilters, term: string, skip: FollowUpOptionSkip | null) {
  if (!matchesQuery(item.row, term) || !matchesStat(item.view, filters.stat)) return false
  if (skip !== 'model' && filters.models.length > 0 && !filters.models.includes(item.row.model.trim())) return false
  if (skip !== 'status' && filters.statuses.length > 0 && !filters.statuses.includes(item.view.status.kind)) return false
  if (skip !== 'class' && filters.classes.length > 0 && !filters.classes.includes(item.row.problemClass || '')) return false
  if (skip !== 'station' && filters.stations.length > 0 && !reportStationsOf(item.row).some(station => filters.stations.includes(station))) {
    return false
  }
  return true
}

export function visibleFollowUpRows(indexed: FollowUpIndexedRow[], filters: FollowUpListFilters): FollowUpIndexedRow[] {
  const term = filters.query.trim().toLowerCase()
  return indexed.filter(item => passes(item, filters, term, null))
}

function counted(
  values: string[],
  labelFor: (value: string) => string,
  indexed: FollowUpIndexedRow[],
  filters: FollowUpListFilters,
  skip: FollowUpOptionSkip,
  has: (item: FollowUpIndexedRow, value: string) => boolean
): FollowUpCountedOption[] {
  const term = filters.query.trim().toLowerCase()
  return values
    .map(value => ({
      value,
      label: labelFor(value),
      count: indexed.filter(item => passes(item, filters, term, skip) && has(item, value)).length
    }))
    .filter(option => option.value && option.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'))
}

export function followUpFilterOptions(
  indexed: FollowUpIndexedRow[],
  filters: FollowUpListFilters,
  labels: { status: (kind: string) => string; problemClass: (value: string) => string }
) {
  const models = [...new Set(indexed.map(item => item.row.model.trim()).filter(Boolean))]
  const stations = [...new Set(indexed.flatMap(item => reportStationsOf(item.row)).filter(Boolean))]
  return {
    models: counted(models, value => value, indexed, filters, 'model', (item, value) => item.row.model.trim() === value),
    statuses: counted(STATUS_KINDS, labels.status, indexed, filters, 'status', (item, value) => item.view.status.kind === value),
    classes: counted(PROBLEM_CLASSES, labels.problemClass, indexed, filters, 'class', (item, value) => (item.row.problemClass || '') === value),
    stations: counted(stations, value => value, indexed, filters, 'station', (item, value) => reportStationsOf(item.row).includes(value))
  }
}
