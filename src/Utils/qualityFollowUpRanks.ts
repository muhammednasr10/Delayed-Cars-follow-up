import { parseReportStationRejects } from './qualityFollowUpSheet'
import type { FollowUpIndexedRow } from './qualityFollowUpView'

export function followUpRanks(indexed: FollowUpIndexedRow[]) {
  const defects = new Map<string, number>()
  const stations = new Map<string, number>()
  for (const item of indexed) {
    if (item.view.status.kind === 'closed') continue
    const total = Number(item.view.rejectedTotal)
    const qty = Number.isFinite(total) ? total : 0
    const defect = (item.row.defectType || item.row.problem).trim()
    if (defect && qty > 0) defects.set(defect, (defects.get(defect) ?? 0) + qty)
    for (const station of parseReportStationRejects(item.row)) {
      const entered = Number(station.qty)
      const add = station.qty.trim() && Number.isFinite(entered) ? entered : 0
      if (!station.station || add <= 0) continue
      stations.set(station.station, (stations.get(station.station) ?? 0) + add)
    }
  }
  const top = (map: Map<string, number>) =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ar'))
      .slice(0, 5)
      .map(([label, rejected]) => ({ label, rejected }))
  return { defects: top(defects), stations: top(stations) }
}
