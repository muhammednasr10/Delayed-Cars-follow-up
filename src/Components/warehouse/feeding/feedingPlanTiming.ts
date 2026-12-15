import type { KanbanCalculationBasis } from '../../../Types/kanbanFeeding'
import { computeKanbanPart } from '../../../Utils/kanbanReplenishment'

type TimingSource = {
  qtyPerVehicle: number
  cartonQty: string
  rackQty: string
}

function positiveNumber(value: string | number | null | undefined): number {
  const n = Number(
    String(value ?? '')
      .replace(/,/g, '')
      .trim()
  )
  return Number.isFinite(n) && n > 0 ? n : 0
}

function formatMinutes(minutes: number, t: (key: string) => string): string {
  if (!(minutes > 0)) return '—'
  if (minutes >= 60) return `${(minutes / 60).toFixed(1)} ${t('warehouses.kanban.hours')}`
  return `${Math.round(minutes)} ${t('warehouses.kanban.minutes')}`
}

/** وقت إعادة الطلب ومعدل تكرار التغذية من إعدادات التغذية وبيانات الجزء. */
export function feedingPlanTiming(
  row: TimingSource,
  basis: KanbanCalculationBasis,
  t: (key: string, vars?: Record<string, string | number>) => string
): { reorderTime: string; feedRate: string } {
  const result = computeKanbanPart(
    {
      partNumber: '',
      partName: '',
      qtyPerVehicle: row.qtyPerVehicle,
      rackDirection: '',
      cartonDimensions: '',
      cartonQty: positiveNumber(row.cartonQty),
      rackQty: positiveNumber(row.rackQty),
      stationCode: ''
    },
    basis
  )

  const reorderMinutes =
    result.consumptionPerMinute > 0 ? result.reorderPointQty / result.consumptionPerMinute : 0

  return {
    reorderTime: formatMinutes(reorderMinutes, t),
    feedRate:
      result.replenishmentsPerShift > 0
        ? t('warehouses.feeding.timesPerShift', { n: result.replenishmentsPerShift })
        : '—'
  }
}
