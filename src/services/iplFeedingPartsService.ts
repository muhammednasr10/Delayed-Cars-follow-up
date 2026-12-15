import { supabase } from '../lib/supabase'
import type { BomItemDetail } from '../Types/bom'
import type { FeedingWarehouseType, IplFeedingRow } from '../Types/warehouse'
import { iplFieldsFromBomItem } from '../Utils/iplFeedingFields'
import { iplLogisticsFromBomItem } from '../Utils/iplBomLogistics'
import { feedingWarehouseTypeFromBomItem, feedingWarehouseTypeLabel } from '../Utils/feedingWarehouseType'
import { buildIplModelMergedRows, fetchIplBomAndMasters } from './bomIplService'
import { getVehicleModels } from './settingsService'
import { selectableVehicleModels } from '../Utils/vehicleModelHierarchy'
import { getModelPartInventory } from './warehouseService'

function client() {
  if (!supabase) throw new Error('Supabase is not configured. Check .env')
  return supabase
}

export type IplFeedingPartsOptions = {
  warehouseId?: string
  warehouseType?: FeedingWarehouseType | ''
  stationCode?: string
}

function feedingRowFromItem(
  item: BomItemDetail,
  qtyAvailable: number,
  t: (key: string) => string
): IplFeedingRow | null {
  if (!(Number(item.quantity) > 0) || !item.part_number?.trim()) return null
  const fields = iplFieldsFromBomItem(item, t)
  const warehouseType = feedingWarehouseTypeFromBomItem(item)
  return {
    bomItemId: item.id,
    partId: item.part_id,
    partNumber: item.part_number,
    partName: item.part_name || item.part_name_ar || item.part_name_en || item.part_number,
    partNameAr: item.part_name_ar?.trim() || item.part_name?.trim() || '—',
    partNameEn: item.part_name_en?.trim() || '—',
    qtyPerVehicle: Number(item.quantity),
    stationCode: fields.stationCode || item.station_code_text || item.station_number,
    stationSortOrder: item.station_sort_order ?? null,
    warehouseType,
    warehouseTypeLabel: feedingWarehouseTypeLabel(warehouseType, t),
    qtyAvailable,
    partDirection: fields.partDirection,
    partDirectionLabel: fields.partDirectionLabel,
    partKindLabel: fields.partKindLabel,
    dimensions: fields.dimensions,
    weight: fields.weight,
    classification: fields.classification,
    rackCapacity: fields.rackCapacity,
    supplierLabel: fields.supplierLabel,
    cartonQty: fields.cartonQty,
    feedingMethod: fields.feedingMethod,
    packingLabel: fields.packingLabel,
    dimensionsLwh: fields.dimensionsLwh,
    rackAddress: fields.rackAddress,
    shelfNo: fields.shelfNo,
    rackQty: fields.rackQty
  }
}

export type RackFeedingUsage = {
  partCount: number
  /** Sum of part volume × qty per vehicle, once per distinct part. */
  volumeM3: number
}

function partOccupiedM3(item: BomItemDetail): number {
  const volume = Number(String(iplLogisticsFromBomItem(item).part_volume).replace(/,/g, ''))
  if (!(volume > 0)) return 0
  const qty = Number(item.quantity)
  return volume * (qty > 0 ? qty : 1)
}

/** Distinct parts whose feeding-plan line uses this rack, across every selectable model. */
export async function countFeedingPartsByRack(): Promise<Record<string, RackFeedingUsage>> {
  const [models, { allBom, masters }] = await Promise.all([
    getVehicleModels(),
    fetchIplBomAndMasters(undefined, { force: true })
  ])
  const byRack = new Map<string, Map<string, number>>()
  for (const model of selectableVehicleModels(models)) {
    for (const item of buildIplModelMergedRows(model.name, allBom, masters, {})) {
      if (!(Number(item.quantity) > 0) || !item.part_number?.trim()) continue
      const code = item.rack_code?.trim().toUpperCase()
      if (!code) continue
      const partKey = item.part_id || item.part_number.trim().toUpperCase()
      const occupied = partOccupiedM3(item)
      const parts = byRack.get(code) ?? new Map<string, number>()
      const previous = parts.get(partKey)
      if (previous == null || occupied > previous) parts.set(partKey, occupied)
      byRack.set(code, parts)
    }
  }
  return Object.fromEntries(
    [...byRack].map(([code, parts]) => [
      code,
      {
        partCount: parts.size,
        volumeM3: [...parts.values()].reduce((sum, value) => sum + value, 0)
      }
    ])
  )
}

/** Same IPL model lines the engineering screen edits, plus warehouse stock. */
export async function getIplFeedingParts(
  vehicleModelId: string,
  warehouseIdOrOptions?: string | IplFeedingPartsOptions,
  t?: (key: string) => string
): Promise<IplFeedingRow[]> {
  const options: IplFeedingPartsOptions =
    typeof warehouseIdOrOptions === 'string' ? { warehouseId: warehouseIdOrOptions } : (warehouseIdOrOptions ?? {})

  const { data: vm, error: vmErr } = await client()
    .from('vehicle_models')
    .select('name')
    .eq('id', vehicleModelId)
    .maybeSingle()
  if (vmErr) throw new Error(vmErr.message)
  if (!vm?.name) return []

  const tr = t ?? ((key: string) => key)
  const [{ allBom, masters }, inventory] = await Promise.all([
    fetchIplBomAndMasters(undefined, { force: true }),
    getModelPartInventory({ vehicleModelId, warehouseId: options.warehouseId })
  ])
  const stock = new Map(inventory.map(row => [row.partId, row.qtyAvailable]))
  const rows: IplFeedingRow[] = []

  for (const item of buildIplModelMergedRows(vm.name, allBom, masters, { stationCode: options.stationCode })) {
    const row = feedingRowFromItem(item, stock.get(item.part_id) ?? 0, tr)
    if (!row) continue
    if (options.warehouseType && row.warehouseType !== options.warehouseType) continue
    rows.push(row)
  }

  return rows.sort(
    (a, b) => (a.stationCode ?? '').localeCompare(b.stationCode ?? '') || a.partNumber.localeCompare(b.partNumber)
  )
}
