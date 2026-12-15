import type { ReactNode } from 'react'
import { inputCls } from '../../FormField'
import { useLang } from '../../../i18n/LanguageContext'
import {
  DEFAULT_RACK_HEIGHT_CM,
  DEFAULT_RACK_LENGTH_CM,
  DEFAULT_RACK_WIDTH_CM,
  PACKING_TYPES,
  partWeightFromCarton,
  type BomIplFeedingCard,
  type PackingType
} from '../../../Utils/iplBomLogistics'
import type { WarehouseRack } from '../../../Types/warehouse'
import type { FeedingLotFigures } from '../../warehouse/feeding/feedingPlanLot'
import { IplFeedingChoiceField } from './IplFeedingChoiceField'

const DIRECTION_OPTIONS = [
  { value: 'ي', labelKey: 'bom.iplLogistics.directionRight' },
  { value: 'ش', labelKey: 'bom.iplLogistics.directionLeft' },
  { value: 'ي/ش', labelKey: 'bom.iplLogistics.directionBoth' }
] as const

const PACKING_OPTION_KEYS: Record<PackingType, string> = {
  carton: 'bom.iplLogistics.packingCarton',
  bin: 'bom.iplLogistics.packingBin',
  bag: 'bom.iplLogistics.packingBag',
  part: 'bom.iplLogistics.packingPart'
}

type Choice = {
  options: string[]
  adding: boolean
  draft: string
  setAdding: (open: boolean | ((current: boolean) => boolean)) => void
  setDraft: (value: string) => void
  commit: () => void
}

type Props = {
  draft: BomIplFeedingCard
  canUpdate: boolean
  racks: WarehouseRack[]
  lot: FeedingLotFigures
  packing: Choice
  launch: Choice
  partExtra?: ReactNode
  onPatch: (partial: Partial<BomIplFeedingCard>) => void
}

function label(t: (key: string) => string, key: string, unit?: string) {
  const base = t(`bom.iplLogistics.${key}`)
  return unit ? `${base} (${unit})` : base
}

export function IplFeedingCardBody({ draft, canUpdate, racks, lot, packing, launch, partExtra, onPatch }: Props) {
  const { t } = useLang()
  const packingOptions = [
    ...PACKING_TYPES.map(kind => ({ value: kind, label: t(PACKING_OPTION_KEYS[kind]) })),
    ...packing.options.map(name => ({ value: name, label: name })),
    ...(draft.packing &&
    !PACKING_TYPES.includes(draft.packing as PackingType) &&
    !packing.options.includes(draft.packing)
      ? [{ value: draft.packing, label: draft.packing }]
      : [])
  ]
  const launchOptions = [
    ...launch.options.map(name => ({ value: name, label: name })),
    ...(draft.launch_point && !launch.options.includes(draft.launch_point)
      ? [{ value: draft.launch_point, label: draft.launch_point }]
      : [])
  ]

  return (
    <div className="space-y-3">
      <Section title={t('bom.iplLogistics.partSection')}>
        {partExtra}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-0.5 block text-[10px] font-bold text-slate-500">{label(t, 'part_direction')}</label>
            <select
              className={`${inputCls()} w-full py-1 text-xs`}
              value={draft.part_direction}
              disabled={!canUpdate}
              onChange={event => onPatch({ part_direction: event.target.value })}
            >
              <option value="">{t('bom.iplLogistics.directionAny')}</option>
              {DIRECTION_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>
          <NumberField
            label={label(t, 'part_weight', t('bom.iplLogistics.unitKg'))}
            value={partWeightFromCarton(draft.carton_weight, draft.carton_qty)}
            readOnly
          />
          <TextField
            label={label(t, 'feeding_method')}
            value={draft.feeding_method}
            disabled={!canUpdate}
            onChange={feeding_method => onPatch({ feeding_method })}
          />
        </div>
        <p className="mb-2 mt-3 text-[10px] font-bold text-slate-500">{t('bom.iplLogistics.partDimsTitle')}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumberField
            label={label(t, 'part_length', t('bom.iplLogistics.unitCm'))}
            value={draft.part_length}
            disabled={!canUpdate}
            onChange={part_length => onPatch({ part_length })}
          />
          <NumberField
            label={label(t, 'part_width', t('bom.iplLogistics.unitCm'))}
            value={draft.part_width}
            disabled={!canUpdate}
            onChange={part_width => onPatch({ part_width })}
          />
          <NumberField
            label={label(t, 'part_height', t('bom.iplLogistics.unitCm'))}
            value={draft.part_height}
            disabled={!canUpdate}
            onChange={part_height => onPatch({ part_height })}
          />
          <NumberField
            label={label(t, 'part_volume', t('bom.iplLogistics.unitM3'))}
            value={draft.part_volume}
            readOnly
          />
        </div>
      </Section>

      <Section title={t('bom.iplLogistics.packingSection')}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <IplFeedingChoiceField
            label={label(t, 'packing')}
            value={draft.packing}
            placeholder={t('bom.iplLogistics.packingSelect')}
            options={packingOptions}
            disabled={!canUpdate}
            canAdd={canUpdate}
            adding={packing.adding}
            draft={packing.draft}
            addTitle={t('bom.iplLogistics.packingAdd')}
            addPlaceholder={t('bom.iplLogistics.packingAddPh')}
            addLabel={t('common.add')}
            onChange={packingValue => onPatch({ packing: packingValue })}
            onToggle={() => packing.setAdding(open => !open)}
            onDraft={packing.setDraft}
            onCommit={packing.commit}
          />
          <NumberField
            label={label(t, 'carton_qty')}
            value={draft.carton_qty}
            disabled={!canUpdate}
            onChange={carton_qty => onPatch({ carton_qty })}
          />
          <NumberField
            label={label(t, 'carton_weight', t('bom.iplLogistics.unitKg'))}
            value={draft.carton_weight}
            disabled={!canUpdate}
            onChange={carton_weight => onPatch({ carton_weight })}
          />
          <IplFeedingChoiceField
            label={label(t, 'launch_point')}
            value={draft.launch_point}
            placeholder={t('bom.iplLogistics.launchSelect')}
            options={launchOptions}
            disabled={!canUpdate}
            canAdd={canUpdate}
            adding={launch.adding}
            draft={launch.draft}
            addTitle={t('bom.iplLogistics.launchAdd')}
            addPlaceholder={t('bom.iplLogistics.launchAddPh')}
            addLabel={t('common.add')}
            onChange={launchPoint => onPatch({ launch_point: launchPoint })}
            onToggle={() => launch.setAdding(open => !open)}
            onDraft={launch.setDraft}
            onCommit={launch.commit}
          />
        </div>
        <p className="mb-2 mt-3 text-[10px] font-bold text-slate-500">{t('bom.iplLogistics.packingDimsTitle')}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumberField
            label={label(t, 'packing_length', t('bom.iplLogistics.unitCm'))}
            value={draft.packing_length}
            disabled={!canUpdate}
            onChange={packing_length => onPatch({ packing_length })}
          />
          <NumberField
            label={label(t, 'packing_width', t('bom.iplLogistics.unitCm'))}
            value={draft.packing_width}
            disabled={!canUpdate}
            onChange={packing_width => onPatch({ packing_width })}
          />
          <NumberField
            label={label(t, 'packing_height', t('bom.iplLogistics.unitCm'))}
            value={draft.packing_height}
            disabled={!canUpdate}
            onChange={packing_height => onPatch({ packing_height })}
          />
          <NumberField
            label={label(t, 'packing_volume', t('bom.iplLogistics.unitM3'))}
            value={draft.packing_volume}
            readOnly
          />
        </div>
      </Section>

      <Section title={t('bom.iplLogistics.rackSection')}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <TextField
            label={label(t, 'shelf_no')}
            value={draft.shelf_no}
            disabled={!canUpdate}
            ltr
            onChange={shelf_no => onPatch({ shelf_no })}
          />
          <div>
            <label className="mb-0.5 block text-[10px] font-bold text-slate-500">{label(t, 'rack_code')}</label>
            <select
              className={`${inputCls()} w-full py-1 text-xs`}
              value={draft.rack_code}
              disabled={!canUpdate}
              onChange={event => {
                const code = event.target.value
                const rack = racks.find(item => item.code === code)
                if (rack?.lengthMm && rack.widthMm && rack.heightMm) {
                  onPatch({
                    rack_code: code,
                    rack_length: String(Math.round(rack.lengthMm / 10)),
                    rack_width: String(Math.round(rack.widthMm / 10)),
                    rack_height: String(Math.round(rack.heightMm / 10))
                  })
                } else {
                  onPatch({ rack_code: code })
                }
              }}
            >
              <option value="">{t('bom.iplLogistics.rackSelect')}</option>
              {draft.rack_code && !racks.some(rack => rack.code === draft.rack_code) && (
                <option value={draft.rack_code}>{draft.rack_code}</option>
              )}
              {racks.map(rack => (
                <option key={rack.id} value={rack.code}>
                  {rack.code}
                  {rack.name ? ` — ${rack.name}` : ''}
                </option>
              ))}
            </select>
          </div>
          <TextField
            label={label(t, 'rack_address')}
            value={draft.rack_code}
            disabled={!canUpdate}
            onChange={rack_code => onPatch({ rack_code })}
          />
          <TextField
            label={label(t, 'line_capacity_parts')}
            value={draft.line_capacity_parts}
            disabled={!canUpdate}
            ltr
            onChange={line_capacity_parts => onPatch({ line_capacity_parts })}
          />
        </div>
        <p className="mb-2 mt-3 text-[10px] font-bold text-slate-500">{t('bom.iplLogistics.rackDimsTitle')}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumberField
            label={label(t, 'rack_length', t('bom.iplLogistics.unitCm'))}
            value={draft.rack_length || DEFAULT_RACK_LENGTH_CM}
            disabled={!canUpdate}
            onChange={rack_length => onPatch({ rack_length })}
          />
          <NumberField
            label={label(t, 'rack_width', t('bom.iplLogistics.unitCm'))}
            value={draft.rack_width || DEFAULT_RACK_WIDTH_CM}
            disabled={!canUpdate}
            onChange={rack_width => onPatch({ rack_width })}
          />
          <NumberField
            label={label(t, 'rack_height', t('bom.iplLogistics.unitCm'))}
            value={draft.rack_height || DEFAULT_RACK_HEIGHT_CM}
            disabled={!canUpdate}
            onChange={rack_height => onPatch({ rack_height })}
          />
          <NumberField
            label={label(t, 'rack_size', t('bom.iplLogistics.unitM3'))}
            value={draft.rack_size}
            readOnly
          />
        </div>
      </Section>

      <div>
        <p className="mb-2 text-[10px] font-bold text-slate-500">{t('bom.iplLogistics.planFigures')}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Readout label={t('warehouses.feeding.cols.lotCartons')} value={lot.cartons} />
          <Readout label={t('warehouses.feeding.cols.totalWeight')} value={lot.weight} />
          <Readout label={t('warehouses.feeding.cols.lineCartons')} value={lot.lineCartons} />
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
      <h3 className="mb-3 text-xs font-black text-cyan-200">{title}</h3>
      {children}
    </section>
  )
}

function TextField({
  label: caption,
  value,
  disabled,
  ltr,
  onChange
}: {
  label: string
  value: string
  disabled: boolean
  ltr?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div>
      <label className="mb-0.5 block text-[10px] font-bold text-slate-500">{caption}</label>
      <input
        className={`${inputCls()} w-full py-1 text-xs`}
        value={value}
        disabled={disabled}
        dir={ltr ? 'ltr' : undefined}
        onChange={event => onChange(event.target.value)}
      />
    </div>
  )
}

function NumberField({
  label: caption,
  value,
  disabled,
  readOnly,
  onChange
}: {
  label: string
  value: string
  disabled?: boolean
  readOnly?: boolean
  onChange?: (value: string) => void
}) {
  return (
    <div>
      <label className="mb-0.5 block text-[10px] font-bold text-slate-500">{caption}</label>
      <input
        className={`${inputCls()} w-full py-1 text-xs ${readOnly ? 'text-cyan-200' : ''}`}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        dir="ltr"
        inputMode="decimal"
        onChange={event => onChange?.(event.target.value)}
      />
    </div>
  )
}

function Readout({ label: caption, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2">
      <p className="text-[10px] font-bold text-slate-500">{caption}</p>
      <p className="mt-1 text-sm font-black text-cyan-100" dir="ltr">
        {value}
      </p>
    </div>
  )
}
