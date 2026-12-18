import { useEffect, useMemo, useState } from 'react'
import { Car, Check, Plus, X } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Field, inputCls } from '../FormField'
import { Modal } from '../Modal'
import { searchIplPartsForModels, type IplPartHit } from '../../services/bomCrudService'
import { formatStationReferenceCode } from '../../Utils/stationHierarchy'
import type { VehicleModel } from '../../Types/settings'
import { IplModelTabsBar } from '../bom/IplModelTabsBar'
import { buildModelFamilyGroups, isAssignableModel } from '../../Utils/vehicleModelHierarchy'
import { resizeFollowUpVins, type ReportStationReject } from '../../Utils/qualityFollowUpSheet'

export function isAllModels(value: string): boolean {
  const key = value.trim().toLowerCase()
  return key === '' || key === 'all' || key === 'كل' || key === 'كل الموديلات' || key === 'all models' || key === '*'
}

export function splitList(value: string): string[] {
  return value.split(/[,،]/).map(part => part.trim()).filter(Boolean)
}

export function joinList(values: string[]): string {
  return values.join('، ')
}

type ModelNode = {
  id: string
  name: string
  children: { id: string; name: string }[]
}

/** موديلات الأب، وتحتها الفروع النشطة. الفروع بلا أب تظهر في نفس المستوى. */
export function followUpModelTree(models: VehicleModel[]): ModelNode[] {
  const active = models.filter(model => model.is_active)
  const { groups, orphanVariants } = buildModelFamilyGroups(active)
  const nodes: ModelNode[] = groups
    .filter(group => group.family.is_active)
    .map(group => ({
      id: group.family.id,
      name: group.family.name,
      children: group.variants.filter(variant => variant.is_active).map(variant => ({ id: variant.id, name: variant.name }))
    }))
  for (const variant of orphanVariants) {
    if (!variant.is_active) continue
    nodes.push({ id: variant.id, name: variant.name, children: [] })
  }
  return nodes.sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export function ModelSearchSelect({
  models,
  allLabel,
  emptyLabel,
  value,
  onChange
}: {
  models: VehicleModel[]
  allLabel: string
  emptyLabel: string
  value: string
  onChange: (value: string) => void
}) {
  const selected = isAllModels(value) ? [] : splitList(value)
  const assignable = useMemo(() => models.filter(isAssignableModel), [models])
  const known = useMemo(() => new Set(assignable.map(model => model.name)), [assignable])
  const extras = selected.filter(name => !known.has(name))

  function toggle(name: string) {
    const next = selected.includes(name) ? selected.filter(item => item !== name) : [...selected, name]
    onChange(joinList(next))
  }

  function toggleFamily(names: string[]) {
    const allOn = names.length > 0 && names.every(name => selected.includes(name))
    const next = allOn ? selected.filter(name => !names.includes(name)) : [...selected, ...names.filter(name => !selected.includes(name))]
    onChange(joinList(next))
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onChange('')}
        className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
          selected.length === 0
            ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
            : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
        }`}
      >
        {allLabel}
      </button>
      {assignable.length === 0 ? (
        <p className="px-1 text-xs text-slate-500">{emptyLabel}</p>
      ) : (
        <IplModelTabsBar
          models={assignable}
          allModels={models}
          openTabs={selected}
          onToggleModel={toggle}
          onToggleFamily={toggleFamily}
          showHint={false}
          variantsCollapsible
        />
      )}
      {extras.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {extras.map(name => (
            <button
              key={name}
              type="button"
              onClick={() => toggle(name)}
              className="rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-200"
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        checked ? 'border-cyan-400 bg-cyan-500 text-slate-950' : 'border-slate-600 bg-slate-900'
      }`}
    >
      {checked && <Check className="h-3 w-3" />}
    </span>
  )
}

export const PROBLEM_CLASSES = ['appearance', 'function', 'safety', 'repeat'] as const

export function DefectTypeSearch({
  types,
  value,
  onChange,
  onAdd,
  onRemove
}: {
  types: string[]
  value: string
  onChange: (value: string) => void
  onAdd: (value: string) => void
  onRemove: (value: string) => void
}) {
  const { t } = useLang()
  const [query, setQuery] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const options = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const type of types) {
      const name = type.trim()
      const key = name.toLowerCase()
      if (!name || seen.has(key)) continue
      seen.add(key)
      list.push(name)
    }
    return list
  }, [types])
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter(type => type.toLowerCase().includes(term))
  }, [options, query])

  function pick(type: string) {
    onChange(type)
    setQuery('')
    setListOpen(false)
  }

  function openCatalog() {
    const typed = query.trim()
    const exists = options.some(type => type.toLowerCase() === typed.toLowerCase())
    setDraft(typed && !exists ? typed : '')
    setListOpen(false)
    setCatalogOpen(true)
  }

  function addDraft() {
    const next = draft.trim()
    if (!next) return
    onAdd(next)
    setDraft('')
  }

  return (
    <div className="block space-y-1.5">
      <span className="text-sm font-bold text-slate-300">
        {t('qualityNotes.followUp.cols.defectType')}
        <span className="text-red-400"> *</span>
      </span>
      {value.trim() && (
        <span className="mb-2 inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs font-bold text-cyan-100">
          {value}
          <button type="button" onClick={() => onChange('')} className="rounded p-0.5 text-cyan-200 hover:bg-cyan-500/20">
            <X className="h-3 w-3" />
          </button>
        </span>
      )}
      <div className="relative">
        <input
          className={inputCls()}
          style={{ paddingLeft: '2.5rem' }}
          value={query}
          placeholder={t('qualityNotes.followUp.defectTypePick')}
          onFocus={() => setListOpen(true)}
          onChange={event => {
            setQuery(event.target.value)
            setListOpen(true)
          }}
          onKeyDown={event => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            const term = query.trim().toLowerCase()
            const exact = filtered.find(type => type.toLowerCase() === term)
            if (exact) pick(exact)
            else if (filtered.length === 1) pick(filtered[0])
          }}
        />
        <button
          type="button"
          aria-label={t('qualityNotes.followUp.defectTypeAdd')}
          onClick={openCatalog}
          className="absolute top-1/2 left-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-cyan-500 text-slate-950"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {listOpen && query.trim() && (
        <div className="mt-2 max-h-36 overflow-auto rounded-xl border border-slate-700 bg-slate-950/70 p-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">{t('qualityNotes.followUp.defectTypeAddHint', { name: query.trim() })}</p>
          ) : (
            filtered.map(type => {
              const checked = value === type
              return (
                <button
                  key={type}
                  type="button"
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => pick(type)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-slate-800 ${
                    checked ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-200'
                  }`}
                >
                  <CheckBox checked={checked} />
                  <span className="font-bold">{type}</span>
                </button>
              )
            })
          )}
        </div>
      )}
      <Modal
        open={catalogOpen}
        title={t('qualityNotes.followUp.defectTypes')}
        subtitle={t('qualityNotes.followUp.defectTypeCatalogHint')}
        icon={<Plus className="h-5 w-5" />}
        onClose={() => setCatalogOpen(false)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[140]"
        footer={
          <button
            type="button"
            onClick={() => setCatalogOpen(false)}
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200"
          >
            {t('common.close')}
          </button>
        }
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              className={inputCls()}
              value={draft}
              placeholder={t('qualityNotes.followUp.defectTypeAdd')}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                addDraft()
              }}
            />
            <button
              type="button"
              onClick={addDraft}
              className="shrink-0 rounded-xl bg-cyan-500 px-3 text-sm font-black text-slate-950"
            >
              {t('common.add')}
            </button>
          </div>
          {options.length === 0 ? (
            <p className="text-xs text-slate-500">{t('qualityNotes.followUp.defectTypeEmpty')}</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-auto">
              {options.map(type => (
                <li
                  key={type}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2"
                >
                  <span className="text-sm font-bold text-slate-100">{type}</span>
                  <button
                    type="button"
                    aria-label={`${t('common.delete')} ${type}`}
                    onClick={() => {
                      onRemove(type)
                      if (value.trim().toLowerCase() === type.toLowerCase()) onChange('')
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  )
}

export function FollowUpVinField({ vins, onChange }: { vins: string[]; onChange: (vins: string[]) => void }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [countText, setCountText] = useState('')
  const [slots, setSlots] = useState<string[]>([])
  const many = vins.length > 1

  function openCard() {
    const start = vins.length > 0 ? vins : []
    setSlots(start)
    setCountText(start.length > 0 ? String(start.length) : '')
    setOpen(true)
  }

  function publish(next: string[]) {
    setSlots(next)
    onChange(next)
  }

  function setCount(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    setCountText(digits)
    if (digits === '') return
    publish(resizeFollowUpVins(Number(digits), slots))
  }

  return (
    <div className="block space-y-1.5">
      <span className="text-sm font-bold text-slate-300">{t('qualityNotes.followUp.cols.vin')}</span>
      <div className="relative">
        <input
          readOnly={many}
          className={inputCls()}
          style={{ paddingLeft: '2.5rem' }}
          dir={many ? 'rtl' : 'ltr'}
          inputMode={many ? undefined : 'numeric'}
          value={many ? t('qualityNotes.followUp.vinCountValue', { n: vins.length }) : (vins[0] ?? '')}
          placeholder={t('qualityNotes.followUp.vinSlotPh')}
          onChange={event => {
            if (many) return
            const text = event.target.value
            onChange(text === '' ? [] : [text])
          }}
        />
        <button
          type="button"
          aria-label={t('qualityNotes.followUp.vinOpen')}
          onClick={openCard}
          className="absolute top-1/2 left-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-cyan-500 text-slate-950"
        >
          <Car className="h-4 w-4" />
        </button>
      </div>
      <Modal
        open={open}
        title={t('qualityNotes.followUp.cols.vin')}
        subtitle={t('qualityNotes.followUp.vinCount')}
        icon={<Car className="h-5 w-5" />}
        onClose={() => setOpen(false)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[140]"
        footer={
          <button type="button" onClick={() => setOpen(false)} className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950">
            {t('common.close')}
          </button>
        }
      >
        <div className="space-y-3">
          <Field label={t('qualityNotes.followUp.vinCount')}>
            <input
              className={inputCls()}
              dir="ltr"
              inputMode="numeric"
              value={countText}
              placeholder="0"
              onChange={event => setCount(event.target.value)}
            />
          </Field>
          {slots.length > 0 && (
            <div className="max-h-72 space-y-2 overflow-auto">
              {slots.map((vin, index) => (
                <Field key={index} label={t('qualityNotes.vinN', { n: index + 1 })}>
                  <input
                    className={inputCls()}
                    dir="ltr"
                    inputMode="numeric"
                    value={vin}
                    placeholder={t('qualityNotes.followUp.vinSlotPh')}
                    onChange={event => publish(slots.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))}
                  />
                </Field>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

export function assemblyStationForPart(options: string[], hit: Pick<IplPartHit, 'stationNumber' | 'stationName' | 'stationCodeText'>): string {
  const codes = [hit.stationNumber, hit.stationCodeText].map(value => formatStationReferenceCode(value)).filter(Boolean)
  for (const code of codes) {
    const match = options.find(option => option === code || option.startsWith(`${code} ·`))
    if (match) return match
  }
  const name = hit.stationName.trim()
  if (name) {
    const byName = options.find(option => option.endsWith(` · ${name}`) || option === name)
    if (byName) return byName
  }
  const code = codes[0] ?? ''
  if (code && name) return `${code} · ${name}`
  return code || name
}

export function DefectPartSearch({
  modelValue,
  assemblyStations,
  value,
  onChange
}: {
  modelValue: string
  assemblyStations: string[]
  value: string
  onChange: (value: string, assemblyStation: string) => void
}) {
  const { t } = useLang()
  const models = isAllModels(modelValue) ? [] : splitList(modelValue)
  const [query, setQuery] = useState(value)
  const [hits, setHits] = useState<IplPartHit[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setQuery(value)
  }, [value])

  useEffect(() => {
    const term = query.trim()
    if (models.length === 0 || term.length < 1 || term === value.trim()) {
      setHits([])
      setBusy(false)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      setBusy(true)
      searchIplPartsForModels(models, term)
        .then(rows => {
          if (!cancelled) setHits(rows)
        })
        .catch(() => {
          if (!cancelled) setHits([])
        })
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, modelValue, value, models.length])

  return (
    <Field label={t('qualityNotes.followUp.cols.defectPart')} required>
      <div className="relative">
        <input
          className={inputCls()}
          value={query}
          placeholder={models.length === 0 ? t('qualityNotes.followUp.cols.partNeedsModel') : t('qualityNotes.followUp.cols.partSearch')}
          disabled={models.length === 0}
          onChange={event => {
            setQuery(event.target.value)
            if (!event.target.value.trim()) onChange('', '')
          }}
        />
        {busy && <p className="mt-1 text-[11px] text-slate-500">{t('common.loading')}</p>}
        {hits.length > 0 && (
          <div className="absolute z-20 mt-1 max-h-44 w-full overflow-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-xl">
            {hits.map(hit => (
              <button
                key={`${hit.partNumber}-${hit.name}`}
                type="button"
                onClick={() => {
                  const label = hit.partNumber ? `${hit.name} · ${hit.partNumber}` : hit.name
                  onChange(label, assemblyStationForPart(assemblyStations, hit))
                  setQuery(label)
                  setHits([])
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-start hover:bg-slate-800"
              >
                <span className="text-sm font-bold text-slate-100">{hit.name}</span>
                {hit.partNumber && <span className="text-[11px] text-cyan-200">{hit.partNumber}</span>}
                {(hit.stationName || hit.stationNumber || hit.stationCodeText) && (
                  <span className="text-[11px] text-slate-400">
                    {[hit.stationNumber || hit.stationCodeText, hit.stationName].filter(Boolean).join(' · ')}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  )
}

export function ReportStationField({
  label,
  placeholder,
  qtyLabel,
  totalLabel,
  options,
  value,
  onChange
}: {
  label: string
  placeholder: string
  qtyLabel: string
  totalLabel: string
  options: string[]
  value: ReportStationReject[]
  onChange: (value: ReportStationReject[]) => void
}) {
  const [query, setQuery] = useState('')
  const uniqueOptions = useMemo(() => [...new Set(options)], [options])
  const term = query.trim().toLowerCase()
  const visible = term ? uniqueOptions.filter(option => option.toLowerCase().includes(term)) : uniqueOptions
  const selected = new Map(value.map(item => [item.station, item.qty]))
  const total = value.reduce((sum, item) => {
    const qty = Number(item.qty)
    return item.qty.trim() !== '' && Number.isFinite(qty) ? sum + qty : sum
  }, 0)

  function toggle(option: string) {
    if (selected.has(option)) onChange(value.filter(item => item.station !== option))
    else onChange([...value, { station: option, qty: '' }])
  }

  return (
    <Field label={label}>
      <input className={inputCls()} value={query} placeholder={placeholder} onChange={event => setQuery(event.target.value)} />
      <div className="mt-2 max-h-44 space-y-0.5 overflow-auto rounded-xl border border-slate-700 bg-slate-950/70 p-1">
        {visible.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-500">{placeholder}</p>
        ) : (
          visible.map(option => {
            const checked = selected.has(option)
            return (
              <div key={option} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${checked ? 'bg-cyan-500/15' : ''}`}>
                <button
                  type="button"
                  onClick={() => toggle(option)}
                  className={`flex min-w-0 flex-1 items-center gap-2 text-start text-xs hover:text-white ${
                    checked ? 'text-cyan-100' : 'text-slate-200'
                  }`}
                >
                  <CheckBox checked={checked} />
                  <span className="truncate font-bold">{option}</span>
                </button>
                {checked && (
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`${qtyLabel}: ${option}`}
                    placeholder="0"
                    className="h-7 w-12 shrink-0 rounded-md border border-slate-600 bg-slate-950 px-1 text-center text-xs text-slate-100"
                    value={selected.get(option) ?? ''}
                    onChange={event =>
                      onChange(value.map(item => (item.station === option ? { ...item, qty: event.target.value } : item)))
                    }
                  />
                )}
              </div>
            )
          })
        )}
      </div>
      {value.length > 0 && (
        <p className="mt-1 text-xs font-bold text-slate-300">
          {totalLabel}: {total}
        </p>
      )}
    </Field>
  )
}

export function StationMultiField({
  label,
  placeholder,
  options,
  value,
  onChange
}: {
  label: string
  placeholder: string
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  const [query, setQuery] = useState('')
  const uniqueOptions = useMemo(() => [...new Set(options)], [options])
  const selected = splitList(value)
  const term = query.trim().toLowerCase()
  const visible = term ? uniqueOptions.filter(option => option.toLowerCase().includes(term)) : uniqueOptions

  function toggle(option: string) {
    const next = selected.includes(option) ? selected.filter(item => item !== option) : [...selected, option]
    onChange(joinList(next))
  }

  return (
    <Field label={label}>
      <input className={inputCls()} value={query} placeholder={placeholder} onChange={event => setQuery(event.target.value)} />
      <div className="mt-2 max-h-36 space-y-0.5 overflow-auto rounded-xl border border-slate-700 bg-slate-950/70 p-1">
        {visible.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-500">{placeholder}</p>
        ) : (
          visible.map(option => {
            const checked = selected.includes(option)
            return (
              <button
                key={option}
                type="button"
                onClick={() => toggle(option)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs hover:bg-slate-800 ${
                  checked ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-200'
                }`}
              >
                <CheckBox checked={checked} />
                <span className="font-bold">{option}</span>
              </button>
            )
          })
        )}
      </div>
    </Field>
  )
}
