import type { QualityNoteRecord } from '../Types/qualityNote'

export type NoteRecordSkip = 'model' | 'station' | 'severity' | 'status'

export type NoteRecordFilters = {
  query: string
  dateFrom: string
  dateTo: string
  models: string[]
  stations: string[]
  severities: string[]
  statuses: string[]
}

export type NoteRecordOption = {
  value: string
  label: string
  count: number
}

function dayOf(iso: string) {
  return iso.slice(0, 10)
}

function matchesText(row: QualityNoteRecord, query: string) {
  const term = query.trim().toLowerCase()
  if (!term) return true
  return [row.description, row.vins.join(' '), row.category, row.modelNames.join(' ')].join(' ').toLowerCase().includes(term)
}

function matchesDate(row: QualityNoteRecord, filters: NoteRecordFilters) {
  const day = dayOf(row.notedAt)
  if (filters.dateFrom && day < filters.dateFrom) return false
  if (filters.dateTo && day > filters.dateTo) return false
  return true
}

function passes(row: QualityNoteRecord, filters: NoteRecordFilters, skip: NoteRecordSkip | null) {
  if (!matchesText(row, filters.query) || !matchesDate(row, filters)) return false
  if (skip !== 'model' && filters.models.length > 0 && !row.modelNames.some(name => filters.models.includes(name))) return false
  if (skip !== 'station' && filters.stations.length > 0 && (row.stationCode == null || !filters.stations.includes(row.stationCode))) return false
  if (skip !== 'severity' && filters.severities.length > 0 && !filters.severities.includes(row.severity)) return false
  if (skip !== 'status' && filters.statuses.length > 0 && !filters.statuses.includes(row.status)) return false
  return true
}

export function filterQualityNotes(items: QualityNoteRecord[], filters: NoteRecordFilters) {
  return items.filter(row => passes(row, filters, null))
}

function counted(
  values: { value: string; label: string }[],
  items: QualityNoteRecord[],
  filters: NoteRecordFilters,
  skip: NoteRecordSkip,
  has: (row: QualityNoteRecord, value: string) => boolean
): NoteRecordOption[] {
  return values
    .map(option => ({
      ...option,
      count: items.filter(row => passes(row, filters, skip) && has(row, option.value)).length
    }))
    .filter(option => option.count > 0)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'))
}

export function qualityNoteFilterOptions(
  items: QualityNoteRecord[],
  filters: NoteRecordFilters,
  labels: { severity: (value: string) => string; status: (value: string) => string }
) {
  const models = [...new Set(items.flatMap(row => row.modelNames))].map(name => ({ value: name, label: name }))
  const stations = [...new Map(items.filter(row => row.stationCode).map(row => [row.stationCode as string, row.stationName || row.stationCode || ''])).entries()].map(
    ([value, label]) => ({ value, label })
  )
  return {
    models: counted(models, items, filters, 'model', (row, value) => row.modelNames.includes(value)),
    stations: counted(stations, items, filters, 'station', (row, value) => row.stationCode === value),
    severities: counted(
      (['recurring', 'critical'] as const).map(value => ({ value, label: labels.severity(value) })),
      items,
      filters,
      'severity',
      (row, value) => row.severity === value
    ),
    statuses: counted(
      (['open', 'under_study', 'closed'] as const).map(value => ({ value, label: labels.status(value) })),
      items,
      filters,
      'status',
      (row, value) => row.status === value
    )
  }
}
