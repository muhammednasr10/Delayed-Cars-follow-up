import { useLang } from '../../i18n/LanguageContext'
import { Field, inputCls } from '../FormField'
import { fishboneHasActions, type QualityNoteFishbone } from '../../Utils/qualityNoteFishbone'
import type { QualityNote8D } from '../../Types/qualityNote'
import { formatFollowUpDateTime } from '../../Utils/qualityFollowUpInspected'
import type { FollowUpStepStamps } from '../../Utils/qualityFollowUpActions'
import { QUALITY_NOTE_8D_STEPS } from './qualityNoteConstants'
import { QualityNoteFishboneDiagram } from './QualityNoteFishboneDiagram'

type Props = {
  study8d: QualityNote8D
  fishbone: QualityNoteFishbone
  problemHead: string
  savedAt?: FollowUpStepStamps
  savedOn?: string
  onFishbone: (next: QualityNoteFishbone) => void
  onStep: (key: keyof QualityNote8D, value: string) => void
}

function stepWhen(stamp: string | undefined, text: string, savedOn?: string): string {
  if (!text.trim()) return ''
  if (stamp) return formatFollowUpDateTime(stamp)
  return savedOn ? formatFollowUpDateTime(savedOn) : ''
}

export function QualityNote8dFields({ study8d, fishbone, problemHead, savedAt, savedOn, onFishbone, onStep }: Props) {
  const { t } = useLang()
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-black text-cyan-200">{t('qualityNotes.study8dStepsTitle')}</h4>
      {QUALITY_NOTE_8D_STEPS.map(step => {
        if (step.key === 'd5Corrective') return null
        const paired = step.key === 'd4RootCause'
        const title = paired ? `D4 / D5 — ${t('qualityNotes.study8d.d4RootCause')}` : `${step.code} — ${t(`qualityNotes.study8d.${step.key}`)}`
        const when = paired
          ? [stepWhen(savedAt?.d4RootCause, study8d.d4RootCause, savedOn), stepWhen(savedAt?.d5Corrective, study8d.d5Corrective, savedOn)]
              .filter(Boolean)
              .filter((value, index, all) => all.indexOf(value) === index)
              .join(' · ')
          : stepWhen(savedAt?.[step.key], study8d[step.key], savedOn)
        return (
          <Field
            key={step.key}
            label={title}
            aside={
              when ? (
                <span className="text-[11px] font-bold text-slate-400" dir="ltr">
                  {when}
                </span>
              ) : undefined
            }
          >
            {paired ? (
              <>
                <QualityNoteFishboneDiagram value={fishbone} problem={problemHead} onChange={onFishbone} />
                {!fishboneHasActions(fishbone) && study8d.d5Corrective.trim() && (
                  <textarea
                    className={`${inputCls()} mt-2 min-h-[4.5rem] resize-y`}
                    value={study8d.d5Corrective}
                    onChange={event => onStep('d5Corrective', event.target.value)}
                    placeholder={t('qualityNotes.study8dPh.d5Corrective')}
                  />
                )}
              </>
            ) : (
              <textarea
                className={`${inputCls()} min-h-[4.5rem] resize-y`}
                value={study8d[step.key]}
                onChange={event => onStep(step.key, event.target.value)}
                placeholder={t(`qualityNotes.study8dPh.${step.key}`)}
              />
            )}
          </Field>
        )
      })}
    </div>
  )
}
