import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLang } from '../../../i18n/LanguageContext'
import { getIplFeedingParts } from '../../../services/iplFeedingPartsService'
import { firstAssignableModelId } from '../../../Utils/iplBomLogistics'
import {
  defaultFeedingWarehouseType,
  resolveWarehouseIdForType,
  type FeedingWarehouseType
} from '../../../Utils/feedingWarehouseType'
import type { Warehouse } from '../../../Types/warehouse'
import type { VehicleModel } from '../../../Types/settings'
import { iplPlanRowFromIpl, type IplPlanDraftRow } from '../feedingShared'

export function useFeedingPlanFormState(warehouses: Warehouse[], models: VehicleModel[] = []) {
  const { t } = useLang()
  const [warehouseId, setWarehouseId] = useState('')
  const [warehouseType, setWarehouseType] = useState<FeedingWarehouseType | ''>('')
  const [variantId, setVariantId] = useState('')
  const [stationId, setStationId] = useState('')
  const [plannedDate, setPlannedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [iplRows, setIplRows] = useState<IplPlanDraftRow[]>([])
  const [iplLoading, setIplLoading] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  const defaultVariantId = useMemo(() => firstAssignableModelId(models), [models])
  const reloadIpl = useCallback(() => setReloadToken(token => token + 1), [])

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) {
      setWarehouseId(resolveWarehouseIdForType(warehouses, defaultFeedingWarehouseType()))
    }
  }, [warehouses, warehouseId])

  useEffect(() => {
    if (!variantId && defaultVariantId) setVariantId(defaultVariantId)
  }, [variantId, defaultVariantId])

  useEffect(() => {
    let cancelled = false
    if (!variantId) {
      setIplRows([])
      return
    }
    setIplLoading(true)
    getIplFeedingParts(variantId, { warehouseId: warehouseId || undefined }, t)
      .then(rows => {
        if (!cancelled) setIplRows(rows.map(iplPlanRowFromIpl))
      })
      .catch(() => {
        if (!cancelled) setIplRows([])
      })
      .finally(() => {
        if (!cancelled) setIplLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [variantId, warehouseId, t, reloadToken])

  return {
    warehouseId,
    setWarehouseId,
    warehouseType,
    setWarehouseType,
    variantId,
    setVariantId,
    stationId,
    setStationId,
    plannedDate,
    setPlannedDate,
    notes,
    setNotes,
    iplRows,
    setIplRows,
    iplLoading,
    setIplLoading,
    reloadIpl
  }
}
