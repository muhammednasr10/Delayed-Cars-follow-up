import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { EmployeeAutocomplete } from '../EmployeeAutocomplete'
import { Field, inputCls } from '../FormField'
import type { Employee } from '../../Types/employee'
import type { VehicleModel } from '../../Types/settings'
import { FOLLOW_UP_DEFAULT_TARGET, followUpTargetQty, followUpVinSlots, parseReportStationRejects, type QualityFollowUpRow, type ReportStationReject } from '../../Utils/qualityFollowUpSheet'
import { findFollowUpRepeat } from '../../Utils/qualityFollowUpView'
import {
  DefectPartSearch,
  DefectTypeSearch,
  FollowUpVinField,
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
  defectDetail: string
  defectPart: string
  problemClass: FollowUpProblemClass
  rootCause: string
  reportRejects: ReportStationReject[]
  stations: string
  assemblyStation: string
  ownerId: string
  targetQty: string
  vins: string[]
  photoUrl: string
  photoFile: File | null
}

type Props = {
  open: boolean
  mode: 'add' | 'edit'
  caseId: string
  row: QualityFollowUpRow | null
  models: VehicleModel[]
  defectTypes: string[]
  reportStations: string[]
  inspectionStations: string[]
  assemblyStations: string[]
  employees: Employee[]
  existingCases: QualityFollowUpRow[]
  onClose: () => void
  onSave: (draft: FollowUpDraft) => void
  onAddDefectType: (name: string) => void
  onRemoveDefectType: (name: string) => void
}

const EMPTY_DRAFT: FollowUpDraft = {
  model: '',
  defectType: '',
  defectDetail: '',
  defectPart: '',
  problemClass: '',
  rootCause: '',
  reportRejects: [],
  stations: '',
  assemblyStation: '',
  ownerId: '',
  targetQty: String(FOLLOW_UP_DEFAULT_TARGET),
  vins: [],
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
  onSave,
  onAddDefectType,
  onRemoveDefectType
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
            defectDetail: row.defectDetail ?? '',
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
            targetQty: followUpTargetQty(row.targetQty),
            vins: followUpVinSlots(row),
            photoUrl: row.photoUrl ?? '',
            photoFile: null
          }
        : EMPTY_DRAFT
    )
  }, [open, mode, row])

  const title = mode === 'add' ? t('qualityNotes.followUp.addTitle') : t('qualityNotes.followUp.editTitle')
  const saveMissing = [
    !draft.defectType.trim() ? t('qualityNotes.followUp.cols.defectType') : '',
    !draft.defectPart.trim() ? t('qualityNotes.followUp.cols.defectPart') : '',
    !draft.problemClass ? t('qualityNotes.followUp.cols.problemClass') : ''
  ].filter(Boolean)
  const repeat = useMemo(
    () => findFollowUpRepeat(existingCases, { caseId, model: draft.model, defectType: draft.defectType, defectPart: draft.defectPart }),
    [caseId, draft.defectPart, draft.defectType, draft.model, existingCases]
  )
  return (
    <Modal
      open={open}
      title={title}
      subtitle={caseId}
      icon={mode === 'add' ? <Plus className="h-5 w-5" /> : <Pencil className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {saveMissing.length > 0 && (
            <p className="me-auto text-xs font-bold text-amber-200">{t('qualityNotes.followUp.saveNeeds', { fields: saveMissing.join('، ') })}</p>
          )}
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200">
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={saveMissing.length > 0}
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
        <Field label={t('qualityNotes.followUp.cols.target')}>
          <input
            type="number"
            min={1}
            className={inputCls()}
            value={draft.targetQty}
            placeholder={String(FOLLOW_UP_DEFAULT_TARGET)}
            onChange={event => setDraft(current => ({ ...current, targetQty: event.target.value }))}
          />
          <p className="mt-1 text-xs text-slate-400">{t('qualityNotes.followUp.targetOwnHint')}</p>
        </Field>
        <div className="sm:col-span-2">
          <Field label={t('qualityNotes.followUp.cols.model')}>
            <ModelSearchSelect
              models={models}
              allLabel={t('qualityNotes.followUp.modelAll')}
              emptyLabel={t('qualityNotes.noModelsMatch')}
              value={draft.model}
              onChange={model =>
                setDraft(current => ({
                  ...current,
                  model,
                  defectPart: current.model === model ? current.defectPart : '',
                  assemblyStation: current.model === model ? current.assemblyStation : ''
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
        <Field label={t('qualityNotes.followUp.ownerQuality')}>
          <EmployeeAutocomplete
            employees={employees}
            value={draft.ownerId}
            onChange={ownerId => setDraft(current => ({ ...current, ownerId }))}
            placeholder={t('qualityNotes.followUp.ownerSearch')}
          />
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
        <FollowUpVinField vins={draft.vins} onChange={vins => setDraft(current => ({ ...current, vins }))} />
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
          <DefectTypeSearch
            types={defectTypes}
            value={draft.defectType}
            onChange={defectType => setDraft(current => ({ ...current, defectType }))}
            onAdd={onAddDefectType}
            onRemove={onRemoveDefectType}
          />
          <Field label={t('qualityNotes.followUp.cols.defectDetail')}>
            <input
              className={inputCls()}
              value={draft.defectDetail}
              placeholder={t('qualityNotes.followUp.defectDetailPh')}
              onChange={event => setDraft(current => ({ ...current, defectDetail: event.target.value }))}
            />
          </Field>
          <DefectPartSearch
            modelValue={draft.model}
            assemblyStations={assemblyStations}
            value={draft.defectPart}
            onChange={(defectPart, assemblyStation) => setDraft(current => ({ ...current, defectPart, assemblyStation }))}
          />
        </div>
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
      </div>
    </Modal>
  )
}
