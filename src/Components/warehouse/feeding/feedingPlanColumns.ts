import type { IplPlanDraftRow } from '../feedingShared'
import type { FeedingLotFigures } from './feedingPlanLot'

export type FeedingPlanCellContext = {
  modelName: string
  lot: FeedingLotFigures
  reorderTime?: string
  feedRate?: string
}

export type FeedingPlanColumn = {
  id: string
  place: 'table' | 'card'
  labelKey: string
  headerClass: string
  cellClass: string
  dir?: 'ltr'
  wide?: boolean
  title?: (row: IplPlanDraftRow) => string | undefined
  value: (row: IplPlanDraftRow, ctx: FeedingPlanCellContext) => string
}

const th = 'whitespace-nowrap px-2 py-2 text-center align-middle text-[10px] font-bold text-slate-400'
const td = 'whitespace-nowrap px-2 py-1.5 text-center align-middle text-xs text-slate-300'

function dash(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value).trim()
  return text || '—'
}

export function feedingPlanColumns(): FeedingPlanColumn[] {
  return [
    {
      id: 'station',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.station',
      headerClass: th,
      cellClass: `${td} font-mono text-cyan-200/80`,
      dir: 'ltr',
      value: row => dash(row.stationCode)
    },
    {
      id: 'partNo',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.partNo',
      headerClass: th,
      cellClass: `${td} font-mono text-cyan-200/90`,
      dir: 'ltr',
      value: row => row.partNumber
    },
    {
      id: 'partNameAr',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.partNameAr',
      headerClass: `${th} text-start`,
      cellClass: `${td} max-w-[14rem] truncate text-start text-white`,
      title: row => row.partNameAr,
      value: row => row.partNameAr
    },
    {
      id: 'models',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.models',
      headerClass: th,
      cellClass: td,
      value: (_row, ctx) => dash(ctx.modelName)
    },
    {
      id: 'qtyPerCar',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.qtyPerCar',
      headerClass: th,
      cellClass: `${td} font-bold text-cyan-200`,
      dir: 'ltr',
      value: row => String(row.qtyPerVehicle)
    },
    {
      id: 'partKind',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.partKind',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.partKindLabel)
    },
    {
      id: 'partClass',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.partClass',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.classification)
    },
    {
      id: 'feedingMethod',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.feedingMethod',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.feedingMethod)
    },
    {
      id: 'packing',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.packing',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.packingLabel)
    },
    {
      id: 'partWeight',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.partWeight',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: row => dash(row.weight)
    },
    {
      id: 'boxQty',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.boxQty',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: row => dash(row.cartonQty)
    },
    {
      id: 'lotCartons',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.lotCartons',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: (_row, ctx) => ctx.lot.cartons
    },
    {
      id: 'totalWeight',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.totalWeight',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: (_row, ctx) => ctx.lot.weight
    },
    {
      id: 'lineCartons',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.lineCartons',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: (_row, ctx) => ctx.lot.lineCartons
    },
    {
      id: 'reorderTime',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.reorderTime',
      headerClass: th,
      cellClass: `${td} font-bold text-rose-200`,
      value: (_row, ctx) => ctx.reorderTime || '—'
    },
    {
      id: 'feedRate',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.feedRate',
      headerClass: th,
      cellClass: `${td} font-bold text-amber-200`,
      value: (_row, ctx) => ctx.feedRate || '—'
    },
    {
      id: 'lineParts',
      place: 'card',
      labelKey: 'warehouses.feeding.cols.lineParts',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: row => dash(row.rackQty)
    },
    {
      id: 'dimensions',
      place: 'card',
      wide: true,
      labelKey: 'warehouses.feeding.cols.dimensionsLwh',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: row => dash(row.dimensionsLwh)
    },
    {
      id: 'direction',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.direction',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.partDirectionLabel)
    },
    {
      id: 'rackAddress',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.rackAddress',
      headerClass: th,
      cellClass: td,
      value: row => dash(row.rackAddress)
    },
    {
      id: 'shelfNo',
      place: 'table',
      labelKey: 'warehouses.feeding.cols.shelfNo',
      headerClass: th,
      cellClass: td,
      dir: 'ltr',
      value: row => dash(row.shelfNo)
    }
  ]
}

export function feedingPlanTableColumns(): FeedingPlanColumn[] {
  return feedingPlanColumns().filter(column => column.place === 'table')
}

export function feedingPlanCardFields(): FeedingPlanColumn[] {
  return feedingPlanColumns().filter(column => column.place === 'card')
}
