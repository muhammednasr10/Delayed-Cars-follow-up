import { useEffect, useMemo, useState } from 'react'
import { Check, Pencil, Plus, X } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { Field, inputCls } from '../FormField'
import { searchIplPartsForModels, type IplPartHit } from '../../services/bomCrudService'
import { parseReportStationRejects, type QualityFollowUpRow, type ReportStationReject } from '../../Utils/qualityFollowUpSheet'

export type FollowUpDraft = {
  model: string
  defectType: string
  defectPart: string
  problemClass: '' | 'appearance' | 'function' | 'safety'
  rootCause: string
  reportRejects: ReportStationReject[]
  stations: string
  assemblyStation: string
}

type Props = {
  open: boolean
  mode: 'add' | 'edit'
  caseId: string
  row: QualityFollowUpRow | null
  models: string[]
  defectTypes: string[]
  reportStations: string[]
  inspectionStations: string[]
  assemblyStations: string[]
  onClose: () => void
  onSave: (draft: FollowUpDraft) => void
}

function isAllModels(value: string): boolean {
  const key = value.trim().toLowerCase()
  return key === '' || key === 'all' || key === 'كل' || key === 'كل الموديلات' || key === 'all models' || key === '*'
}

const EMPTY_DRAFT: FollowUpDraft = {
  model: '',
  defectType: '',
  defectPart: '',
  problemClass: '',
  rootCause: '',
  reportRejects: [],
  stations: '',
  assemblyStation: ''
}

function splitList(value: string): string[] {
  return value.split(/[,،]/).map(part => part.trim()).filter(Boolean)
}

function joinList(values: string[]): string {
  return values.join('، ')
}

export function QualityFollowUpEditModal({
  open,
  mode,
  caseId,
  row,
  models,
  defectTypes,
  reportStations,
  inspectionStations,
  assemblyStations,
  onClose,
  onSave
}: Props) {
  const { t } = useLang()
  const [draft, setDraft] = useState<FollowUpDraft>(EMPTY_DRAFT)

  useEffect(() => {
    if (!open) return
    setDraft(
      mode === 'edit' && row
        ? {
            model: isAllModels(row.model) ? '' : row.model,
            defectType: row.defectType || row.problem,
            defectPart: row.defectPart ?? '',
            problemClass:
              row.problemClass === 'appearance' || row.problemClass === 'function' || row.problemClass === 'safety'
                ? row.problemClass
                : '',
            rootCause: row.rootCause,
            reportRejects: parseReportStationRejects(row),
            stations: row.stations,
            assemblyStation: row.assemblyStation ?? ''
          }
        : EMPTY_DRAFT
    )
  }, [open, mode, row])

  const title = mode === 'add' ? t('qualityNotes.followUp.addTitle') : t('qualityNotes.followUp.editTitle')

  return (
    <Modal
      open={open}
      title={title}
      subtitle={caseId}
      icon={mode === 'add' ? <Plus className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200">
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={!draft.defectType.trim() || !draft.defectPart.trim() || !draft.problemClass}
            onClick={() => onSave(draft)}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950 disabled:opacity-50"
          >
            {t('common.save')}
          </button>
        </div>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('qualityNotes.followUp.cols.caseAuto')}>
          <input className={inputCls()} value={caseId} readOnly />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t('qualityNotes.followUp.cols.model')}>
            <ModelSearchSelect
              models={models}
              allLabel={t('qualityNotes.followUp.modelAll')}
              placeholder={t('qualityNotes.followUp.modelSearch')}
              emptyLabel={t('qualityNotes.noModelsMatch')}
              value={draft.model}
              onChange={model =>
                setDraft(current => ({
                  ...current,
                  model,
                  defectPart: current.model === model ? current.defectPart : ''
                }))
              }
            />
          </Field>
        </div>
        <Field label={t('qualityNotes.followUp.cols.problemClass')} required>
          <select
            className={inputCls()}
            value={draft.problemClass}
            onChange={event =>
              setDraft(current => ({
                ...current,
                problemClass: event.target.value === 'appearance' || event.target.value === 'function' || event.target.value === 'safety' ? event.target.value : ''
              }))
            }
          >
            <option value="">{t('qualityNotes.followUp.cols.classPick')}</option>
            {PROBLEM_CLASSES.map(id => (
              <option key={id} value={id}>
                {t(`qualityNotes.followUp.cols.${id}`)}
              </option>
            ))}
          </select>
        </Field>
        <DefectTypeSearch
          types={defectTypes}
          value={draft.defectType}
          onChange={defectType => setDraft(current => ({ ...current, defectType }))}
        />
        <DefectPartSearch
          modelValue={draft.model}
          value={draft.defectPart}
          onChange={defectPart => setDraft(current => ({ ...current, defectPart }))}
        />
        {mode !== 'add' && (
          <Field label={t('qualityNotes.followUp.cols.rootCause')}>
            <input
              className={inputCls()}
              value={draft.rootCause}
              onChange={event => setDraft(current => ({ ...current, rootCause: event.target.value }))}
            />
          </Field>
        )}
        <ReportStationField
          label={t('qualityNotes.followUp.cols.reportStations')}
          placeholder={t('qualityNotes.followUp.cols.stationPick')}
          qtyLabel={t('qualityNotes.followUp.cols.rejectedAtStation')}
          totalLabel={t('qualityNotes.followUp.cols.rejectedTotal')}
          options={reportStations}
          value={draft.reportRejects}
          onChange={reportRejects => setDraft(current => ({ ...current, reportRejects }))}
        />
        <StationMultiField
          label={t('qualityNotes.followUp.cols.stations')}
          placeholder={t('qualityNotes.followUp.cols.stationPick')}
          options={inspectionStations}
          value={draft.stations}
          onChange={stations => setDraft(current => ({ ...current, stations }))}
        />
        <StationMultiField
          label={t('qualityNotes.followUp.cols.assemblyStation')}
          placeholder={t('qualityNotes.followUp.cols.stationPick')}
          options={assemblyStations}
          value={draft.assemblyStation}
          onChange={assemblyStation => setDraft(current => ({ ...current, assemblyStation }))}
        />
      </div>
    </Modal>
  )
}

function ModelSearchSelect({
  models,
  allLabel,
  placeholder,
  emptyLabel,
  value,
  onChange
}: {
  models: string[]
  allLabel: string
  placeholder: string
  emptyLabel: string
  value: string
  onChange: (value: string) => void
}) {
  const [query, setQuery] = useState('')
  const selected = isAllModels(value) ? [] : splitList(value)
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return models
    return models.filter(name => name.toLowerCase().includes(term))
  }, [models, query])

  function toggle(name: string) {
    const next = selected.includes(name) ? selected.filter(item => item !== name) : [...selected, name]
    onChange(joinList(next))
  }

  return (
    <div className="space-y-2">
      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selected.map(name => (
            <span
              key={name}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs font-bold text-cyan-100"
            >
              {name}
              <button type="button" onClick={() => toggle(name)} className="rounded p-0.5 text-cyan-200 hover:bg-cyan-500/20">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <span className="inline-flex rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-200">
          {allLabel}
        </span>
      )}
      <input className={inputCls()} value={query} placeholder={placeholder} onChange={event => setQuery(event.target.value)} />
      <div className="max-h-40 overflow-auto rounded-xl border border-slate-700 bg-slate-950/70 p-1">
        <button
          type="button"
          onClick={() => onChange('')}
          className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-slate-800 ${
            selected.length === 0 ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-200'
          }`}
        >
          <CheckBox checked={selected.length === 0} />
          <span className="font-bold">{allLabel}</span>
        </button>
        {filtered.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-500">{emptyLabel}</p>
        ) : (
          filtered.map(name => {
            const checked = selected.includes(name)
            return (
              <button
                key={name}
                type="button"
                onClick={() => toggle(name)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-slate-800 ${
                  checked ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-200'
                }`}
              >
                <CheckBox checked={checked} />
                <span className="font-bold">{name}</span>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}

function CheckBox({ checked }: { checked: boolean }) {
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

const PROBLEM_CLASSES = ['appearance', 'function', 'safety'] as const

function DefectTypeSearch({
  types,
  value,
  onChange
}: {
  types: string[]
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useLang()
  const [query, setQuery] = useState('')
  const options = useMemo(() => {
    const extra = value.trim() && !types.includes(value) ? [value] : []
    return [...extra, ...types]
  }, [types, value])
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter(type => type.toLowerCase().includes(term))
  }, [options, query])

  return (
    <Field label={t('qualityNotes.followUp.cols.defectType')} required>
      {value.trim() && (
        <span className="mb-2 inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs font-bold text-cyan-100">
          {value}
          <button type="button" onClick={() => onChange('')} className="rounded p-0.5 text-cyan-200 hover:bg-cyan-500/20">
            <X className="h-3 w-3" />
          </button>
        </span>
      )}
      <input
        className={inputCls()}
        value={query}
        placeholder={t('qualityNotes.followUp.defectTypePick')}
        onChange={event => setQuery(event.target.value)}
      />
      <div className="mt-2 max-h-36 overflow-auto rounded-xl border border-slate-700 bg-slate-950/70 p-1">
        {options.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-500">{t('qualityNotes.followUp.defectTypeEmpty')}</p>
        ) : filtered.length === 0 ? (
          <p className="px-3 py-2 text-xs text-slate-500">{t('common.noResults')}</p>
        ) : (
          filtered.map(type => {
            const checked = value === type
            return (
              <button
                key={type}
                type="button"
                onClick={() => onChange(checked ? '' : type)}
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
    </Field>
  )
}

function DefectPartSearch({
  modelValue,
  value,
  onChange
}: {
  modelValue: string
  value: string
  onChange: (value: string) => void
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
            if (!event.target.value.trim()) onChange('')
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
                  onChange(label)
                  setQuery(label)
                  setHits([])
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-start hover:bg-slate-800"
              >
                <span className="text-sm font-bold text-slate-100">{hit.name}</span>
                {hit.partNumber && <span className="text-[11px] text-cyan-200">{hit.partNumber}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  )
}

function ReportStationField({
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
              <div key={option} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${checked ? 'bg-cyan-500/15' : ''}`}>
                <button
                  type="button"
                  onClick={() => toggle(option)}
                  className={`flex min-w-0 flex-1 items-center gap-2 text-start text-xs hover:text-white ${
                    checked ? 'text-cyan-100' : 'text-slate-200'
                  }`}
                >
                  <CheckBox checked={checked} />
                  <span className="font-bold">{option}</span>
                </button>
                {checked && (
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`${qtyLabel}: ${option}`}
                    placeholder={qtyLabel}
                    className={`${inputCls()} w-16 shrink-0 px-2 py-1 text-center text-xs`}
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

function StationMultiField({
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
