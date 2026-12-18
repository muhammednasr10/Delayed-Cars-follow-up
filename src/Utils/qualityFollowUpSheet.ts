import Papa from 'papaparse'
import { formatFollowUpDay } from './qualityFollowUpInspected'

export const QUALITY_FOLLOW_UP_SHEET_ID = '1YQErn0g7LOiPRHQPFqmoQVdMqsf8AhuzaRcMrfFO0s0'
export const QUALITY_FOLLOW_UP_SHEET_GID = '1089937231'
export const QUALITY_FOLLOW_UP_SHEET_URL = `https://docs.google.com/spreadsheets/d/${QUALITY_FOLLOW_UP_SHEET_ID}/edit?usp=sharing`

export type QualityFollowUpRow = {
  canNo: string
  model: string
  problem: string
  defectType: string
  defectDetail?: string
  defectPart: string
  problemClass: '' | 'appearance' | 'function' | 'safety' | 'repeat'
  rootCause: string
  reportStations: string
  reportRejects: string
  stations: string
  assemblyStation: string
  targetQty: string
  actionStart: string
  caseId: string
  targetClosure: string
  inspectedQty: string
  actionCount: string
  previousAction: string
  rejectedQty: string
  ownerId?: string
  ownerName?: string
  vins?: string
  /** Chassis boxes, including blanks, so the car count stays when a number is empty. */
  vinList?: string[]
  vehicleCount?: number
  photoUrl?: string
  actionHistory?: { round: string; date: string }[]
  lastRecurrence: string
  status: string
  actualClosure: string
  statusOverride: string
}

const HEADER_FIELDS: Record<string, keyof QualityFollowUpRow> = {
  'can no.': 'canNo',
  model: 'model',
  'problem / defect': 'problem',
  'root cause': 'rootCause',
  'inspection stations': 'stations',
  'quality inspection quantity target': 'targetQty',
  'corrective action start': 'actionStart',
  'case id': 'caseId',
  'target closure date': 'targetClosure',
  'inspected vehicles qty': 'inspectedQty',
  'action count (manual)': 'actionCount',
  'previous action date': 'previousAction',
  'rejected vehicles qty (auto)': 'rejectedQty',
  'last recurrence': 'lastRecurrence',
  'live status': 'status',
  'actual closure date': 'actualClosure',
  'status override (optional)': 'statusOverride'
}

const EMPTY_ROW: QualityFollowUpRow = {
  canNo: '',
  model: '',
  problem: '',
  defectType: '',
  defectDetail: '',
  defectPart: '',
  problemClass: '',
  rootCause: '',
  reportStations: '',
  reportRejects: '',
  stations: '',
  assemblyStation: '',
  targetQty: '',
  actionStart: '',
  caseId: '',
  targetClosure: '',
  inspectedQty: '',
  actionCount: '',
  previousAction: '',
  rejectedQty: '',
  lastRecurrence: '',
  status: '',
  actualClosure: '',
  statusOverride: ''
}

export const FOLLOW_UP_VIN_CAP = 30

export function splitFollowUpVins(value: string | undefined): string[] {
  return (value ?? '').split(/[,،]/).map(part => part.trim()).filter(Boolean)
}

export function resizeFollowUpVins(count: number, prev: string[]): string[] {
  const nextCount = Math.max(0, Math.min(FOLLOW_UP_VIN_CAP, Math.floor(count)))
  return Array.from({ length: nextCount }, (_, index) => prev[index] ?? '')
}

/** Boxes to show: saved list, or one box per chassis from older comma-separated text. */
export function followUpVinSlots(row: Pick<QualityFollowUpRow, 'vins' | 'vinList' | 'vehicleCount'>): string[] {
  if (Array.isArray(row.vinList)) return resizeFollowUpVins(row.vinList.length, row.vinList.map(item => item.trim()))
  const parsed = splitFollowUpVins(row.vins)
  const count = typeof row.vehicleCount === 'number' && Number.isFinite(row.vehicleCount) ? row.vehicleCount : parsed.length
  return resizeFollowUpVins(count, parsed)
}

export function followUpVehicleCount(row: Pick<QualityFollowUpRow, 'vins' | 'vinList' | 'vehicleCount'>): number {
  if (typeof row.vehicleCount === 'number' && Number.isFinite(row.vehicleCount) && row.vehicleCount >= 0) {
    return Math.min(FOLLOW_UP_VIN_CAP, Math.floor(row.vehicleCount))
  }
  return followUpVinSlots(row).length
}

export type ReportStationReject = { station: string; qty: string }

export function parseReportStationRejects(row: Pick<QualityFollowUpRow, 'reportRejects' | 'reportStations' | 'rejectedQty'>): ReportStationReject[] {
  const raw = row.reportRejects?.trim() ?? ''
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed.flatMap(item => {
          if (!item || typeof item !== 'object') return []
          const station = String((item as { station?: unknown }).station ?? '').trim()
          if (!station) return []
          return [{ station, qty: String((item as { qty?: unknown }).qty ?? '').trim() }]
        })
      }
    } catch {
      /* older rows keep the station list */
    }
  }
  const stations = (row.reportStations ?? '').split(/[,،]/).map(part => part.trim()).filter(Boolean)
  if (stations.length === 1 && row.rejectedQty.trim()) return [{ station: stations[0] ?? '', qty: row.rejectedQty.trim() }]
  return stations.map(station => ({ station, qty: '' }))
}

export function reportRejectsPayload(items: ReportStationReject[], legacyQty = ''): {
  reportRejects: string
  reportStations: string
  rejectedQty: string
} {
  const clean = items
    .map(item => ({ station: item.station.trim(), qty: item.qty.trim() }))
    .filter(item => item.station)
  const entered = clean.filter(item => item.qty !== '' && Number.isFinite(Number(item.qty)))
  const rejectedQty = entered.length
    ? String(entered.reduce((sum, item) => sum + Number(item.qty), 0))
    : legacyQty.trim()
  return {
    reportRejects: clean.length > 0 ? JSON.stringify(clean) : '',
    reportStations: clean.map(item => item.station).join('، '),
    rejectedQty
  }
}

export const FOLLOW_UP_DEFAULT_TARGET = 120

export function followUpTargetQty(value: string): string {
  const parsed = Math.floor(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? String(parsed) : String(FOLLOW_UP_DEFAULT_TARGET)
}

export type FollowUpRejectedScope = 'total' | 'station'

/** Total mode uses the sum. Station mode uses the highest station count, then the sum if none was entered. */
export function followUpRejectedMeasure(
  row: Pick<QualityFollowUpRow, 'reportRejects' | 'reportStations' | 'rejectedQty'>,
  scope: FollowUpRejectedScope
): number | null {
  if (scope === 'station') {
    const nums = parseReportStationRejects(row)
      .filter(item => item.qty.trim() !== '')
      .map(item => Number(item.qty))
      .filter(value => Number.isFinite(value))
    if (nums.length > 0) return Math.max(...nums)
  }
  const total = Number(reportRejectsPayload(parseReportStationRejects(row), row.rejectedQty).rejectedQty)
  return Number.isFinite(total) ? total : null
}

/** العدد الظاهر في عمود المرفوض. الصفر يعني مفيش مرفوض. */
export function followUpRejectedCount(
  row: Pick<QualityFollowUpRow, 'reportRejects' | 'reportStations' | 'rejectedQty'>
): number {
  const total = Number(reportRejectsPayload(parseReportStationRejects(row), row.rejectedQty).rejectedQty)
  return Number.isFinite(total) && total > 0 ? total : 0
}

/** آخر ظهور يتحدث لما المرفوض يظهر أو يتغير، ومن غير تاريخ متوقع. */
export function followUpAppearanceDate(rejected: number, previousRejected: number, previousDate: string, todayIso: string): string {
  if (rejected < 1) return previousDate.trim()
  if (!previousDate.trim() || rejected !== previousRejected) return formatFollowUpDay(todayIso)
  return previousDate.trim()
}

function headerName(cell: string): string {
  return cell.split('\n')[0]?.trim().toLowerCase() ?? ''
}

/** Follow Up sheet: bilingual header row, then one case per row. */
export function parseQualityFollowUpCsv(csv: string): QualityFollowUpRow[] {
  const parsed = Papa.parse<string[]>(csv, { skipEmptyLines: 'greedy' })
  const table = parsed.data.filter(row => row.some(cell => cell.trim() !== ''))
  if (table.length === 0) return []

  const columns = new Map<Exclude<keyof QualityFollowUpRow, 'actionHistory' | 'vinList' | 'vehicleCount'>, number>()
  table[0].forEach((cell, index) => {
    const field = HEADER_FIELDS[headerName(cell)]
    if (field && field !== 'actionHistory' && field !== 'vinList' && field !== 'vehicleCount') columns.set(field, index)
  })

  const rows: QualityFollowUpRow[] = []
  for (const raw of table.slice(1)) {
    const row = { ...EMPTY_ROW }
    for (const [field, index] of columns) {
      const value = raw[index]?.trim() ?? ''
      if (field === 'problemClass') {
        row.problemClass =
          value === 'appearance' || value === 'function' || value === 'safety' || value === 'repeat' ? value : ''
        continue
      }
      row[field] = value
    }
    if (!row.problem) continue
    rows.push(row)
  }
  return rows
}

export function qualityFollowUpStatus(row: QualityFollowUpRow): string {
  return row.statusOverride.trim() || row.status.trim()
}

export async function loadQualityFollowUpRows(): Promise<QualityFollowUpRow[]> {
  const url = `https://docs.google.com/spreadsheets/d/${QUALITY_FOLLOW_UP_SHEET_ID}/export?format=csv&gid=${QUALITY_FOLLOW_UP_SHEET_GID}&cb=${Date.now()}`
  const response = await fetch(url)
  if (!response.ok) throw new Error('Quality sheet is not available')
  const csv = await response.text()
  if (csv.trimStart().startsWith('<')) throw new Error('Quality sheet is not shared for viewing')
  return parseQualityFollowUpCsv(csv)
}
