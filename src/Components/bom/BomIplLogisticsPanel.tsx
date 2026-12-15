import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { inputCls } from '../FormField'
import {
  emptyIplFeedingCard,
  iplFeedingCardFromBomItem,
  loadCustomLaunchPoints,
  loadCustomPackingMethods,
  PACKING_TYPES,
  rememberCustomLaunchPoint,
  rememberCustomPackingMethod,
  type BomIplFeedingCard,
  type PackingType,
  withDerivedFeedingFields
} from '../../Utils/iplBomLogistics'
import type { BomDisplayGroup } from '../../Utils/bomRowGroups'
import { BomStopperExclusionsModal } from './BomStopperExclusionsModal'
import { StopperChip } from '../StatusChips'
import type { StopperType } from '../../Types/enums'
import { getWarehouseRacks } from '../../services/warehouseEquipmentService'
import { isPendingBomItemId } from '../../Utils/iplModelParts'
import type { WarehouseRack } from '../../Types/warehouse'
import { useFeedingScenarioSettings } from '../../hooks/useFeedingScenarioSettings'
import { feedingLotFigures } from '../warehouse/feeding/feedingPlanLot'
import { IplFeedingCardBody } from './feeding/IplFeedingCardBody'
import { useNamedChoice } from './feeding/useNamedChoice'

type Props = {
  group?: BomDisplayGroup | null
  canUpdate: boolean
  saving?: boolean
  onSave?: (itemIds: string[], card: BomIplFeedingCard) => Promise<void>
  value?: BomIplFeedingCard
  onChange?: (card: BomIplFeedingCard) => void
  hideSave?: boolean
  qtyPerVehicle?: number
}

const STOPPER_OPTIONS = [
  { value: 'non_stopper', labelKey: 'bom.stopperNone' },
  { value: 'line_stopper', labelKey: 'bom.stopperLine' },
  { value: 'car_stopper', labelKey: 'bom.stopperCar' }
] as const

const PACKING_LABELS: Record<PackingType, string> = {
  carton: 'bom.iplLogistics.packingCarton',
  bin: 'bom.iplLogistics.packingBin',
  bag: 'bom.iplLogistics.packingBag',
  part: 'bom.iplLogistics.packingPart'
}

export function BomIplLogisticsPanel({
  group,
  canUpdate,
  saving,
  onSave,
  value,
  onChange,
  hideSave,
  qtyPerVehicle
}: Props) {
  const { t } = useLang()
  const { scenario } = useFeedingScenarioSettings()
  const [localDraft, setLocalDraft] = useState<BomIplFeedingCard>(
    () => value ?? (group ? iplFeedingCardFromBomItem(group.primary) : emptyIplFeedingCard())
  )
  const draft = value ? { ...emptyIplFeedingCard(), ...value } : localDraft
  const [error, setError] = useState('')
  const [exclusionsOpen, setExclusionsOpen] = useState(false)
  const [racks, setRacks] = useState<WarehouseRack[]>([])
  const packing = useNamedChoice(loadCustomPackingMethods, rememberCustomPackingMethod)
  const launch = useNamedChoice(loadCustomLaunchPoints, rememberCustomLaunchPoint)

  const itemIds = group
    ? [group.primary.id, ...group.variants.map(v => v.id).filter((id): id is string => Boolean(id))].filter(
        (id, i, arr) => arr.indexOf(id) === i
      )
    : []

  useEffect(() => {
    if (value) return
    setLocalDraft(group ? iplFeedingCardFromBomItem(group.primary) : emptyIplFeedingCard())
    setError('')
  }, [value, group?.key, group?.primary])

  useEffect(() => {
    void getWarehouseRacks()
      .then(setRacks)
      .catch(() => setRacks([]))
  }, [])

  function patch(partial: Partial<BomIplFeedingCard>) {
    const next = withDerivedFeedingFields({
      ...draft,
      ...partial,
      stopper_type: partial.stopper_type ?? draft.stopper_type
    })
    onChange?.(next)
    if (!value) setLocalDraft(next)
  }

  function addPackingMethod() {
    const picked = packing.commit(typed => {
      const builtin = PACKING_TYPES.find(
        type => type === typed.toLowerCase() || t(PACKING_LABELS[type]).trim().toLowerCase() === typed.toLowerCase()
      )
      if (builtin) return builtin
      packing.store(typed)
      return typed
    })
    if (picked) patch({ packing: picked })
  }

  function addLaunchPoint() {
    const picked = launch.commit(typed => {
      const existing = launch.options.find(point => point.toLowerCase() === typed.toLowerCase())
      if (existing) return existing
      launch.store(typed)
      return typed
    })
    if (picked) patch({ launch_point: picked })
  }

  const cars = qtyPerVehicle ?? (group ? Number(group.primary.quantity) || 0 : 0)
  const lot = feedingLotFigures(
    {
      qtyPerVehicle: cars,
      cartonQty: draft.carton_qty,
      weight: draft.part_weight,
      rackQty: draft.line_capacity_parts
    },
    scenario.lotSize
  )

  async function save() {
    if (!onSave) return
    setError('')
    try {
      await onSave(itemIds, withDerivedFeedingFields(draft))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'))
    }
  }

  return (
    <div className="mb-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="mb-2 text-[9px] font-black uppercase tracking-wide text-cyan-300/90">
        {t('bom.iplLogistics.title')}
      </p>
      {error && (
        <div className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      <IplFeedingCardBody
        draft={draft}
        canUpdate={canUpdate}
        racks={racks}
        lot={lot}
        packing={{ ...packing, commit: addPackingMethod }}
        launch={{ ...launch, commit: addLaunchPoint }}
        onPatch={patch}
        partExtra={
          <div className="mb-3">
            <span className="mb-2 block text-[10px] font-bold text-slate-500">{t('bom.stopperType')}</span>
            <div className="flex flex-wrap items-center gap-3">
              <select
                className={`${inputCls()} min-w-[10rem] py-1 text-xs`}
                value={draft.stopper_type}
                disabled={!canUpdate}
                onChange={event => patch({ stopper_type: event.target.value as BomIplFeedingCard['stopper_type'] })}
              >
                {STOPPER_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </select>
              {draft.stopper_type !== 'non_stopper' && (
                <>
                  <StopperChip type={draft.stopper_type as StopperType} />
                  {group && !isPendingBomItemId(group.primary.id) && (
                    <button
                      type="button"
                      className="text-xs font-bold text-cyan-300 hover:text-cyan-200"
                      onClick={() => setExclusionsOpen(true)}
                    >
                      {t('bom.stopperExclusionsClick')}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        }
      />

      {canUpdate && !hideSave && onSave && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="rounded-lg bg-cyan-500/20 px-4 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
          >
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      )}

      {group && !isPendingBomItemId(group.primary.id) && (
        <BomStopperExclusionsModal
          item={group.primary}
          open={exclusionsOpen}
          onClose={() => setExclusionsOpen(false)}
        />
      )}
    </div>
  )
}
