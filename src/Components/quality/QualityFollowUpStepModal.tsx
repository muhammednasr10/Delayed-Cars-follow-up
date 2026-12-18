import { useEffect, useState } from 'react'
import { ListChecks } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { Field, inputCls } from '../FormField'
import { QualityNoteFishboneDiagram } from './QualityNoteFishboneDiagram'
import type { QualityNote8D } from '../../Types/qualityNote'
import { followUpCorrectiveText } from '../../Utils/qualityFollowUpActions'
import {
  fishboneCorrectiveText,
  fishboneHasActions,
  parseQualityNoteFishbone,
  qualityNoteFishboneHasCauses,
  serializeQualityNoteFishbone,
  type QualityNoteFishbone
} from '../../Utils/qualityNoteFishbone'

type Props = {
  open: boolean
  code: string
  stepKey: keyof QualityNote8D
  problem: string
  description: string
  rejected: number
  sound: number
  target: number
  study8d: QualityNote8D
  carried?: QualityNote8D
  onClose: () => void
  onSave: (study8d: QualityNote8D, extra?: { targetQty: string; restartAction: true }) => void
  onNewStudy: (study8d: QualityNote8D) => void
}

export function QualityFollowUpStepModal({
  open,
  code,
  stepKey,
  problem,
  description,
  rejected,
  sound,
  target,
  study8d,
  carried,
  onClose,
  onSave,
  onNewStudy
}: Props) {
  const { t } = useLang()
  const [text, setText] = useState('')
  const [diagram, setDiagram] = useState<QualityNoteFishbone>(() => parseQualityNoteFishbone(''))
  const [nextTarget, setNextTarget] = useState(String(target))
  const [seeded, setSeeded] = useState(false)
  const fishbone = stepKey === 'd4RootCause'
  const verification = stepKey === 'd6Implement'
  const needsNewStudy = verification && rejected > 0
  const passedTarget = sound > target
  const priorActions = fishbone
    ? fishboneCorrectiveText(parseQualityNoteFishbone(carried?.d4RootCause ?? ''))
    : stepKey === 'd5Corrective'
      ? followUpCorrectiveText(carried)
      : ''
  const draftActions = fishbone ? fishboneCorrectiveText(diagram) : text.trim()
  const actionsChanged = seeded && Boolean(priorActions) && draftActions !== priorActions && (fishbone || stepKey === 'd5Corrective')
  const targetReady = !actionsChanged || Math.floor(Number(nextTarget)) > 0

  useEffect(() => {
    if (!open) {
      setSeeded(false)
      return
    }
    const stored = study8d[stepKey] ?? ''
    const carriedText = carried?.[stepKey] ?? ''
    const seededText = stored.trim() ? stored : stepKey === 'd2Problem' ? carriedText.trim() || description.trim() : carriedText
    setText(seededText)
    setDiagram(parseQualityNoteFishbone(study8d.d4RootCause.trim() || carried?.d4RootCause || ''))
    setNextTarget(String(target))
    setSeeded(true)
  }, [carried, description, open, stepKey, study8d, target])

  const ready = (fishbone ? qualityNoteFishboneHasCauses(diagram) : verification ? needsNewStudy || passedTarget : text.trim().length > 0) && targetReady

  function save() {
    const extra = actionsChanged ? { targetQty: nextTarget, restartAction: true as const } : undefined
    if (fishbone) {
      const actions = fishboneCorrectiveText(diagram)
      const sourceCause = study8d.d4RootCause.trim() || carried?.d4RootCause || ''
      const previousHadActions = fishboneHasActions(parseQualityNoteFishbone(sourceCause))
      onSave(
        {
          ...study8d,
          d4RootCause: serializeQualityNoteFishbone(diagram),
          d5Corrective: actions || (previousHadActions ? '' : study8d.d5Corrective)
        },
        extra
      )
      return
    }
    if (verification) {
      onSave({ ...study8d, d6Implement: t('qualityNotes.followUp.d6Sound', { sound, target }) })
      return
    }
    onSave({ ...study8d, [stepKey]: text.trim() }, extra)
  }

  return (
    <Modal
      open={open}
      title={`${code} — ${t(`qualityNotes.study8d.${stepKey}`)}`}
      subtitle={problem || undefined}
      icon={<ListChecks className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass={fishbone ? 'max-w-5xl' : 'max-w-2xl'}
      zIndexClass="z-[130]"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200">
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => (needsNewStudy ? onNewStudy({ ...study8d, d6Implement: text.trim() }) : save())}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950 disabled:opacity-50"
          >
            {needsNewStudy ? t('qualityNotes.followUp.studyLogNew') : t('common.save')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
      {verification ? (
        <div
          className={`rounded-xl border px-3 py-3 text-sm ${
            needsNewStudy ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
          }`}
        >
          <p className="font-black">{t('qualityNotes.followUp.d6Rejected', { n: rejected })}</p>
          <p className="mt-1 font-black">{t('qualityNotes.followUp.d6Sound', { sound, target })}</p>
          {needsNewStudy && <p className="mt-1 text-xs font-bold">{t('qualityNotes.followUp.d6NeedsStudy')}</p>}
        </div>
      ) : fishbone ? (
        <QualityNoteFishboneDiagram value={diagram} problem={problem} onChange={setDiagram} />
      ) : (
        <Field label={code}>
          <textarea
            className={`${inputCls()} min-h-[16rem] resize-y`}
            value={text}
            placeholder={t(`qualityNotes.study8dPh.${stepKey}`)}
            onChange={event => setText(event.target.value)}
          />
        </Field>
      )}
      {actionsChanged && (
        <Field label={t('qualityNotes.followUp.cols.target')}>
          <input
            type="number"
            min={1}
            className={inputCls()}
            value={nextTarget}
            onChange={event => setNextTarget(event.target.value)}
          />
          <p className="mt-1 text-xs font-bold text-amber-200">{t('qualityNotes.followUp.actionTargetHint')}</p>
        </Field>
      )}
      </div>
    </Modal>
  )
}
