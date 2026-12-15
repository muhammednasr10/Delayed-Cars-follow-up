import { useEffect, useMemo, useState } from 'react'
import { Microscope } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { Field, inputCls } from '../FormField'
import { formatStationReferenceCode } from '../../Utils/stationHierarchy'
import { qualityNote8dFilledCount } from '../../Utils/qualityNote8d'
import {
  fishboneCorrectiveText,
  fishboneHasActions,
  parseQualityNoteFishbone,
  serializeQualityNoteFishbone,
  type QualityNoteFishbone
} from '../../Utils/qualityNoteFishbone'
import { localTodayIso } from '../../Utils/planningDailyTracking'
import {
  EMPTY_QUALITY_NOTE_8D,
  type QualityNote8D,
  type QualityNoteRecord,
  type QualityNoteStatus,
  type QualityNoteStudyPatch
} from '../../Types/qualityNote'
import { QUALITY_NOTE_8D_STEPS, QUALITY_NOTE_STUDY_STATUSES } from './qualityNoteConstants'
import { QualityNoteFishboneDiagram } from './QualityNoteFishboneDiagram'

type FollowUpChoice = 'under_study' | 'closed' | 'new_action' | 'action_round'

type Props = {
  open: boolean
  note: QualityNoteRecord | null
  onClose: () => void
  onSave: (id: string, patch: QualityNoteStudyPatch) => void
  saving?: boolean
  followUp?: { rejectedOver: boolean }
}

export function QualityNoteStudyModal({ open, note, onClose, onSave, saving, followUp }: Props) {
  const { t } = useLang()
  const [status, setStatus] = useState<QualityNoteStatus>('under_study')
  const [choice, setChoice] = useState<FollowUpChoice>('under_study')
  const [round, setRound] = useState('1')
  const [actionDate, setActionDate] = useState(localTodayIso)
  const [study8d, setStudy8d] = useState<QualityNote8D>(EMPTY_QUALITY_NOTE_8D)
  const [summary, setSummary] = useState('')

  useEffect(() => {
    if (!open || !note) return
    const next = note.status === 'closed' ? 'closed' : 'under_study'
    setStatus(next)
    setChoice(next)
    setRound('1')
    setActionDate(localTodayIso())
    setStudy8d({ ...EMPTY_QUALITY_NOTE_8D, ...note.study8d })
    setSummary(note.studyNotes ?? '')
  }, [open, note])

  const filled = qualityNote8dFilledCount(study8d)
  const fishbone = useMemo(() => parseQualityNoteFishbone(study8d.d4RootCause), [study8d.d4RootCause])
  const problemHead = study8d.d2Problem.trim() || note?.description || ''

  if (!note) return null
  const current = note

  function setStep(key: keyof QualityNote8D, value: string) {
    setStudy8d(prev => ({ ...prev, [key]: value }))
  }

  function applyFishbone(next: QualityNoteFishbone) {
    setStudy8d(prev => {
      const actions = fishboneCorrectiveText(next)
      const previousHadActions = fishboneHasActions(parseQualityNoteFishbone(prev.d4RootCause))
      return {
        ...prev,
        d4RootCause: serializeQualityNoteFishbone(next),
        d5Corrective: actions || (previousHadActions ? '' : prev.d5Corrective)
      }
    })
  }

  function submit() {
    const selected = followUp ? choice : status
    const followUpAction =
      selected === 'new_action' || selected === 'action_round'
        ? {
            kind: selected === 'new_action' ? ('new' as const) : ('round' as const),
            round: Math.max(1, Math.floor(Number(round) || 1)),
            date: actionDate || localTodayIso()
          }
        : undefined
    onSave(current.id, {
      status: selected === 'closed' ? 'closed' : 'under_study',
      studyNotes: summary.trim() || null,
      study8d,
      ...(followUpAction ? { followUpAction } : {})
    })
  }

  return (
    <Modal
      open={open}
      title={t('qualityNotes.study8dTitle')}
      subtitle={t('qualityNotes.study8dSubtitle')}
      icon={<Microscope className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-400">
            {t('qualityNotes.study8dProgress', { filled, total: 8 })}
          </p>
          <div className="flex gap-2">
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
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-black text-white hover:bg-emerald-400 disabled:opacity-60"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 p-5">
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-sm text-slate-300">
          <p className="font-bold text-white">{note.description}</p>
          <p className="mt-2 text-xs text-slate-500">
            {note.notedAt}
            {note.stationCode ? ` · ${formatStationReferenceCode(note.stationCode)}` : ''}
            {note.modelNames.length ? ` · ${note.modelNames.join(', ')}` : ''}
            {` · ${t(`qualityNotes.severity.${note.severity}`)}`}
            {` · ${t(`qualityNotes.repairTime.${note.repairTime}`)}`}
          </p>
        </div>

        <Field label={t('qualityNotes.cols.status')} required>
          {followUp ? (
            <div className="space-y-3">
              <select className={inputCls()} value={choice} onChange={e => setChoice(e.target.value as FollowUpChoice)}>
                <option value="under_study">{t('qualityNotes.followUp.statusStudy')}</option>
                <option value="new_action">{t('qualityNotes.followUp.statusNew')}</option>
                <option value="action_round">{t('qualityNotes.followUp.studyActionRound')}</option>
                <option value="closed">{t('qualityNotes.followUp.statusClosed')}</option>
              </select>
              {choice === 'action_round' && (
                <input
                  type="number"
                  min={1}
                  className={inputCls()}
                  value={round}
                  placeholder={t('qualityNotes.followUp.studyActionRoundPh')}
                  onChange={e => setRound(e.target.value)}
                />
              )}
              {(choice === 'new_action' || choice === 'action_round') && (
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-400">{t('qualityNotes.followUp.cols.start')}</span>
                  <input type="date" className={inputCls()} value={actionDate} onChange={e => setActionDate(e.target.value)} />
                </label>
              )}
              {followUp.rejectedOver && (
                <p className="text-xs font-bold text-rose-200">{t('qualityNotes.followUp.rejectedOver')}</p>
              )}
            </div>
          ) : (
            <select className={inputCls()} value={status} onChange={e => setStatus(e.target.value as QualityNoteStatus)}>
              {QUALITY_NOTE_STUDY_STATUSES.map(key => (
                <option key={key} value={key}>
                  {t(`qualityNotes.status.${key}`)}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="space-y-3">
          <h4 className="text-sm font-black text-cyan-200">{t('qualityNotes.study8dStepsTitle')}</h4>
          {QUALITY_NOTE_8D_STEPS.map(step => {
            if (step.key === 'd5Corrective') return null
            const paired = step.key === 'd4RootCause'
            return (
            <Field
              key={step.key}
              label={paired ? `D4 / D5 — ${t('qualityNotes.study8d.d4RootCause')}` : `${step.code} — ${t(`qualityNotes.study8d.${step.key}`)}`}
            >
              {paired ? (
                <>
                  <QualityNoteFishboneDiagram value={fishbone} problem={problemHead} onChange={applyFishbone} />
                  {!fishboneHasActions(fishbone) && study8d.d5Corrective.trim() && (
                    <textarea
                      className={`${inputCls()} mt-2 min-h-[4.5rem] resize-y`}
                      value={study8d.d5Corrective}
                      onChange={e => setStep('d5Corrective', e.target.value)}
                      placeholder={t('qualityNotes.study8dPh.d5Corrective')}
                    />
                  )}
                </>
              ) : (
                <textarea
                  className={`${inputCls()} min-h-[4.5rem] resize-y`}
                  value={study8d[step.key]}
                  onChange={e => setStep(step.key, e.target.value)}
                  placeholder={t(`qualityNotes.study8dPh.${step.key}`)}
                />
              )}
            </Field>
            )
          })}
        </div>

        <Field label={t('qualityNotes.cols.studyNotes')}>
          <textarea
            className={`${inputCls()} min-h-[4rem] resize-y`}
            value={summary}
            onChange={e => setSummary(e.target.value)}
            placeholder={t('qualityNotes.studyNotesPh')}
          />
        </Field>
      </div>
    </Modal>
  )
}
