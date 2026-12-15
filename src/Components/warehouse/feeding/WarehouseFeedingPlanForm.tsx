import { useMemo, useState, type ReactNode } from 'react'
import { RefreshCcw } from 'lucide-react'
import { useLang } from '../../../i18n/LanguageContext'
import { IplModelTabsBar } from '../../bom/IplModelTabsBar'
import { useFeedingScenarioSettings } from '../../../hooks/useFeedingScenarioSettings'
import { normalizeBomStationCodeText } from '../../../Utils/bomStationCode'
import { formatStationReferenceCode } from '../../../Utils/stationHierarchy'
import { selectableVehicleModels } from '../../../Utils/vehicleModelHierarchy'
import {
  FEEDING_WAREHOUSE_TYPES,
  feedingWarehouseTypeLabel,
  type FeedingWarehouseType
} from '../../../Utils/feedingWarehouseType'
import type { Station, VehicleModel } from '../../../Types/settings'
import { FeedingPlanPartsTable } from './FeedingPlanPartsTable'
import { filterFeedingPlanRows } from './filterFeedingPlanRows'
import type { useFeedingPlanFormState } from './useFeedingPlanFormState'

type FormState = ReturnType<typeof useFeedingPlanFormState>

type Props = {
  models: VehicleModel[]
  stations: Station[]
  form: FormState
}

export function WarehouseFeedingPlanForm({ models, stations, form }: Props) {
  const { t } = useLang()
  const { scenario } = useFeedingScenarioSettings()
  const [search, setSearch] = useState('')

  const assignableModels = useMemo(() => selectableVehicleModels(models), [models])
  const masterStations = useMemo(
    () =>
      stations
        .filter(station => station.is_active && !station.parent_station_id)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.station_number.localeCompare(b.station_number)),
    [stations]
  )
  const selectedModelName = useMemo(
    () => models.find(model => model.id === form.variantId)?.name ?? '',
    [models, form.variantId]
  )
  const stationCode = useMemo(() => {
    if (!form.stationId) return ''
    const station = masterStations.find(item => item.id === form.stationId)
    return station ? normalizeBomStationCodeText(station.station_number) : ''
  }, [form.stationId, masterStations])
  const filteredRows = useMemo(
    () => filterFeedingPlanRows(form.iplRows, { search, warehouseType: form.warehouseType, stationCode }),
    [form.iplRows, form.warehouseType, search, stationCode]
  )

  function selectModelName(name: string) {
    const model = assignableModels.find(item => item.name === name)
    if (model && model.id !== form.variantId) form.setVariantId(model.id)
  }

  function selectFamily(names: string[]) {
    if (names.includes(selectedModelName)) return
    const first = names[0]
    if (first) selectModelName(first)
  }

  return (
    <>
      <div>
        {assignableModels.length > 0 ? (
          <>
            <IplModelTabsBar
              models={assignableModels}
              allModels={models}
              openTabs={selectedModelName ? [selectedModelName] : []}
              onToggleModel={selectModelName}
              onToggleFamily={selectFamily}
            />
            <p className="mt-2 text-xs text-slate-500">{t('warehouses.feeding.planFixedHint')}</p>
          </>
        ) : (
          <p className="text-sm text-amber-200">{t('mp.noModelsInSettings')}</p>
        )}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FilterSelect
            label={t('warehouses.feeding.warehouseTypeLabel')}
            labelClass="text-violet-300"
            value={form.warehouseType}
            onChange={value => form.setWarehouseType(value as FeedingWarehouseType | '')}
          >
            <option value="">{t('common.all')}</option>
            {FEEDING_WAREHOUSE_TYPES.map(type => (
              <option key={type} value={type}>
                {feedingWarehouseTypeLabel(type, t)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label={t('bom.filterStation')}
            labelClass="text-cyan-300"
            value={form.stationId}
            onChange={form.setStationId}
          >
            <option value="">{t('bom.allStations')}</option>
            {masterStations.map(station => (
              <option key={station.id} value={station.id}>
                {formatStationReferenceCode(station.station_number)} — {station.station_name}
              </option>
            ))}
          </FilterSelect>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">{t('common.search')}</span>
            <input
              className="input-dark"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={t('warehouses.stock.searchPh')}
            />
          </label>
        </div>
      </div>

      {form.variantId && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-black text-white">
              {t('warehouses.feeding.iplTitle', { model: selectedModelName })}
            </h4>
            {form.warehouseType ? (
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                {feedingWarehouseTypeLabel(form.warehouseType, t)}
              </span>
            ) : null}
            <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
              {t('warehouses.feeding.iplRowCount', { n: filteredRows.length })}
            </span>
            <button
              type="button"
              onClick={form.reloadIpl}
              disabled={form.iplLoading}
              className="ms-auto flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-slate-300 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCcw className={`h-3 w-3 ${form.iplLoading ? 'animate-spin' : ''}`} />
              {t('common.refresh')}
            </button>
          </div>

          {form.iplLoading ? (
            <p className="py-6 text-center text-sm text-slate-400">{t('common.loading')}</p>
          ) : form.iplRows.length === 0 || filteredRows.length === 0 ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              {t('warehouses.feeding.iplEmptyForFilter')}
            </p>
          ) : (
            <FeedingPlanPartsTable rows={filteredRows} modelName={selectedModelName} lotSize={scenario.lotSize} />
          )}
        </div>
      )}

      <div className="mt-3">
        <label className="mb-1 block text-xs text-slate-500">{t('common.notes')}</label>
        <input className="input-dark" value={form.notes} onChange={event => form.setNotes(event.target.value)} />
      </div>
    </>
  )
}

function FilterSelect({
  label,
  labelClass,
  value,
  onChange,
  children
}: {
  label: string
  labelClass: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className={`mb-1 block text-[10px] font-bold uppercase ${labelClass}`}>{label}</span>
      <select className="input-dark" value={value} onChange={event => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}
