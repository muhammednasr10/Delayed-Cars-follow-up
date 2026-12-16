import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { Field, inputCls } from '../FormField'
import { parseReportStationRejects, type QualityFollowUpRow, type ReportStationReject } from '../../Utils/qualityFollowUpSheet'
import { findFollowUpRepeat } from '../../Utils/qualityFollowUpView'
import {
  DefectPartSearch,
  DefectTypeSearch,
  ModelSearchSelect,
  PROBLEM_CLASSES,
  ReportStationField,
  StationMultiField,
  isAllModels
} from './followUpFormFields'

export type FollowUpProblemClass = '' | 'appearance' | 'function' | 'safety' | 'repeat'

export type FollowUpDraft = {
  model: string
  defectType: string
  defectPart: string
  problemClass: FollowUpProblemClass
  rootCause: string
  reportRejects: ReportStationReject[]
  stations: string
  assemblyStation: string
  ownerId: string
  vins: string
  photoUrl: string
  photoFile: File | null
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
  employees: { id: string; name: string }[]
  existingCases: QualityFollowUpRow[]
  onClose: () => void
  onSave: (draft: FollowUpDraft) => void
}

const EMPTY_DRAFT: FollowUpDraft = {
  model: '',
  defectType: '',
  defectPart: '',
  problemClass: '',
  rootCause: '',
  reportRejects: [],
  stations: '',
  assemblyStation: '',
  ownerId: '',
  vins: '',
  photoUrl: '',
  photoFile: null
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
  employees,
  existingCases,
  onClose,
  onSave
}: Props) {
  const { t } = useLang()
  const [draft, setDraft] = useState<FollowUpDraft>(EMPTY_DRAFT)
  const photoPreview = useMemo(() => (draft.photoFile ? URL.createObjectURL(draft.photoFile) : draft.photoUrl), [draft.photoFile, draft.photoUrl])
  useEffect(() => {
    if (!photoPreview.startsWith('blob:')) return
    return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  useEffect(() => {
    if (!open) return
    setDraft(
      mode === 'edit' && row
        ? {
            model: isAllModels(row.model) ? '' : row.model,
            defectType: row.defectType || row.problem,
            defectPart: row.defectPart ?? '',
            problemClass:
              row.problemClass === 'appearance' ||
              row.problemClass === 'function' ||
              row.problemClass === 'safety' ||
              row.problemClass === 'repeat'
                ? row.problemClass
                : '',
            rootCause: row.rootCause,
            reportRejects: parseReportStationRejects(row),
            stations: row.stations,
            assemblyStation: row.assemblyStation ?? '',
            ownerId: row.ownerId ?? '',
            vins: row.vins ?? '',
            photoUrl: row.photoUrl ?? '',
            photoFile: null
          }
        : EMPTY_DRAFT
    )
  }, [open, mode, row])

  const title = mode === 'add' ? t('qualityNotes.followUp.addTitle') : t('qualityNotes.followUp.editTitle')
  const repeat = useMemo(
    () => findFollowUpRepeat(existingCases, { caseId, model: draft.model, defectType: draft.defectType, defectPart: draft.defectPart }),
    [caseId, draft.defectPart, draft.defectType, draft.model, existingCases]
  )
  const ownerChoices = useMemo(() => {
    const list = employees.map(employee => ({ id: employee.id, name: employee.name }))
    if (draft.ownerId && !list.some(employee => employee.id === draft.ownerId)) {
      const current = existingCases.find(item => item.ownerId === draft.ownerId)
      list.unshift({ id: draft.ownerId, name: current?.ownerName || draft.ownerId })
    }
    return list
  }, [draft.ownerId, employees, existingCases])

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
                problemClass:
                  event.target.value === 'appearance' ||
                  event.target.value === 'function' ||
                  event.target.value === 'safety' ||
                  event.target.value === 'repeat'
                    ? event.target.value
                    : ''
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
        {repeat && (
          <div className="sm:col-span-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-100">
            <p>{t('qualityNotes.followUp.repeatWarn', { case: repeat.caseId || repeat.problem })}</p>
            {draft.problemClass !== 'repeat' && (
              <button
                type="button"
                onClick={() => setDraft(current => ({ ...current, problemClass: 'repeat' }))}
                className="mt-2 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950"
              >
                {t('qualityNotes.followUp.repeatUse')}
              </button>
            )}
          </div>
        )}
        <Field label={t('qualityNotes.followUp.cols.owner')}>
          <select
            className={inputCls()}
            value={draft.ownerId}
            onChange={event => setDraft(current => ({ ...current, ownerId: event.target.value }))}
          >
            <option value="">{t('qualityNotes.followUp.ownerNone')}</option>
            {ownerChoices.map(employee => (
              <option key={employee.id} value={employee.id}>
                {employee.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('qualityNotes.followUp.photo')}>
          {photoPreview && <img src={photoPreview} alt="" className="mb-2 h-24 w-24 rounded-lg object-cover" />}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className={inputCls()}
            onChange={event => {
              const file = event.target.files?.[0] ?? null
              setDraft(current => ({ ...current, photoFile: file }))
            }}
          />
        </Field>
        <Field label={t('qualityNotes.followUp.cols.vin')}>
          <input
            className={inputCls()}
            dir="ltr"
            value={draft.vins}
            placeholder={t('qualityNotes.followUp.vinPh')}
            onChange={event => setDraft(current => ({ ...current, vins: event.target.value }))}
          />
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
