import { useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { Field, inputCls } from '../FormField'
import { OrgUnitAutocomplete } from '../OrgUnitAutocomplete'
import { VehicleModelMultiSelect } from '../VehicleModelMultiSelect'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import type { VehicleModel } from '../../Types/settings'
import type {
  InternalQualityIssue,
  InternalQualityIssueInput,
  InternalQualityProblemCase
} from '../../Types/internalQuality'
import { INTERNAL_QUALITY_PROBLEM_CASES } from '../../Types/internalQuality'
import { orgPathFromLeaf, orgPathLabel } from '../../Utils/employeeOrgPicker'

function resolveOrgUnitId(units: FactoryOrgUnit[], orgUnitId: string | null, workshopLabel: string): string | null {
  if (orgUnitId && units.some(u => u.id === orgUnitId)) return orgUnitId
  const needle = workshopLabel.trim().toLowerCase()
  if (!needle) return null
  const byPath = units.find(u => (orgPathLabel(orgPathFromLeaf(u.id, units), units) || '').toLowerCase() === needle)
  if (byPath) return byPath.id
  const byName = units.find(u => u.name.trim().toLowerCase() === needle)
  return byName?.id ?? null
}

function todayIso(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function emptyForm(): InternalQualityIssueInput {
  return {
    problemType: '',
    problem: '',
    reportingWorkshop: '',
    reportingOrgUnitId: null,
    problemCase: 'individual',
    vehicleModelIds: [],
    firstReportedAt: todayIso()
  }
}

type Props = {
  open: boolean
  editing: InternalQualityIssue | null
  models: VehicleModel[]
  orgUnits: FactoryOrgUnit[]
  onClose: () => void
  onSave: (input: InternalQualityIssueInput) => void
  saving?: boolean
}

export function InternalQualityFormModal({
  open,
  editing,
  models,
  orgUnits,
  onClose,
  onSave,
  saving
}: Props) {
  const { t } = useLang()
  const [form, setForm] = useState<InternalQualityIssueInput>(emptyForm())
  const [linkedToModels, setLinkedToModels] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (editing) {
      const orgId = resolveOrgUnitId(orgUnits, editing.reportingOrgUnitId, editing.reportingWorkshop)
      setForm({
        problemType: editing.problemType,
        problem: editing.problem,
        reportingWorkshop: editing.reportingWorkshop,
        reportingOrgUnitId: orgId,
        problemCase: editing.problemCase,
        vehicleModelIds: editing.vehicleModelIds,
        firstReportedAt: editing.firstReportedAt.slice(0, 10)
      })
      setLinkedToModels(editing.vehicleModelIds.length > 0)
    } else {
      setForm(emptyForm())
      setLinkedToModels(false)
    }
    setError('')
  }, [open, editing, orgUnits])

  function submit() {
    if (!form.problemType.trim()) {
      setError(t('internalQuality.errType'))
      return
    }
    if (!form.problem.trim()) {
      setError(t('internalQuality.errProblem'))
      return
    }
    if (!form.reportingOrgUnitId && !form.reportingWorkshop.trim()) {
      setError(t('internalQuality.errWorkshop'))
      return
    }
    if (!form.problemCase) {
      setError(t('internalQuality.errProblemCase'))
      return
    }
    if (!form.firstReportedAt) {
      setError(t('internalQuality.errDate'))
      return
    }
    if (linkedToModels && form.vehicleModelIds.length === 0) {
      setError(t('internalQuality.errModels'))
      return
    }
    onSave({
      problemType: form.problemType.trim(),
      problem: form.problem.trim(),
      reportingWorkshop: form.reportingWorkshop.trim(),
      reportingOrgUnitId: form.reportingOrgUnitId || null,
      problemCase: form.problemCase,
      vehicleModelIds: linkedToModels ? form.vehicleModelIds : [],
      firstReportedAt: form.firstReportedAt
    })
  }

  return (
    <Modal
      open={open}
      title={editing ? t('internalQuality.editTitle') : t('internalQuality.addTitle')}
      icon={<ClipboardList className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200 hover:bg-slate-700"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={submit}
            className="rounded-xl bg-teal-500 px-4 py-2 text-sm font-black text-slate-950 hover:bg-teal-400 disabled:opacity-60"
          >
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      }
    >
      <div className="space-y-4 p-5">
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
        )}
        <Field label={t('internalQuality.cols.issueNumber')}>
          <input
            className={`${inputCls()} font-mono text-slate-300`}
            value={
              editing?.issueNumber != null
                ? String(editing.issueNumber)
                : t('internalQuality.issueNumberAuto')
            }
            readOnly
            disabled
          />
        </Field>
        <Field label={t('internalQuality.cols.problemType')} required>
          <input
            className={inputCls()}
            value={form.problemType}
            onChange={e => setForm(f => ({ ...f, problemType: e.target.value }))}
            placeholder={t('internalQuality.problemTypePh')}
          />
        </Field>
        <Field label={t('internalQuality.cols.problem')} required>
          <textarea
            className={`${inputCls()} min-h-[5rem] resize-y`}
            value={form.problem}
            onChange={e => setForm(f => ({ ...f, problem: e.target.value }))}
            placeholder={t('internalQuality.problemPh')}
          />
        </Field>
        <Field label={t('internalQuality.cols.workshop')} required>
          <OrgUnitAutocomplete
            units={orgUnits}
            value={form.reportingOrgUnitId ?? ''}
            onChange={(unitId, label) =>
              setForm(f => ({
                ...f,
                reportingOrgUnitId: unitId || null,
                reportingWorkshop: label || f.reportingWorkshop
              }))
            }
            placeholder={t('internalQuality.workshopSearchPh')}
          />
        </Field>
        <Field label={t('internalQuality.cols.problemCase')} required>
          <select
            className={inputCls()}
            value={form.problemCase}
            onChange={e =>
              setForm(f => ({ ...f, problemCase: e.target.value as InternalQualityProblemCase }))
            }
          >
            {INTERNAL_QUALITY_PROBLEM_CASES.map(code => (
              <option key={code} value={code}>
                {t(`internalQuality.problemCase.${code}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('internalQuality.cols.firstReported')} required>
          <input
            type="date"
            className={inputCls()}
            dir="ltr"
            value={form.firstReportedAt}
            onChange={e => setForm(f => ({ ...f, firstReportedAt: e.target.value }))}
          />
        </Field>

        <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-200">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-teal-500"
            checked={linkedToModels}
            onChange={e => {
              const next = e.target.checked
              setLinkedToModels(next)
              if (!next) setForm(f => ({ ...f, vehicleModelIds: [] }))
            }}
          />
          {t('internalQuality.linkedModels')}
        </label>

        {linkedToModels && (
          <Field label={t('internalQuality.cols.models')} required>
            <VehicleModelMultiSelect
              models={models}
              value={form.vehicleModelIds}
              onChange={vehicleModelIds => setForm(f => ({ ...f, vehicleModelIds }))}
              placeholder={t('internalQuality.modelsPh')}
            />
          </Field>
        )}
      </div>
    </Modal>
  )
}
