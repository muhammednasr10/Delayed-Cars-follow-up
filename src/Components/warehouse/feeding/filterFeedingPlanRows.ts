import { normalizeBomStationCodeText } from '../../../Utils/bomStationCode'
import type { FeedingWarehouseType } from '../../../Utils/feedingWarehouseType'
import type { IplPlanDraftRow } from '../feedingShared'

export type FeedingPlanRowFilter = {
  search: string
  warehouseType: FeedingWarehouseType | ''
  stationCode: string
}

export function filterFeedingPlanRows(rows: IplPlanDraftRow[], filter: FeedingPlanRowFilter): IplPlanDraftRow[] {
  const term = filter.search.trim().toLowerCase()
  return [...rows]
    .sort(
      (a, b) => (a.stationCode ?? '').localeCompare(b.stationCode ?? '') || a.partNumber.localeCompare(b.partNumber)
    )
    .filter(row => {
      if (filter.warehouseType && row.warehouseType !== filter.warehouseType) return false
      if (filter.stationCode && normalizeBomStationCodeText(row.stationCode ?? '') !== filter.stationCode) return false
      if (!term) return true
      return [
        row.partNumber,
        row.partName,
        row.partNameAr,
        row.partNameEn,
        row.stationCode ?? '',
        row.warehouseTypeLabel,
        row.partDirectionLabel,
        row.classification
      ].some(value => value.toLowerCase().includes(term))
    })
}
