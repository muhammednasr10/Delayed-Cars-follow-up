import { useLang } from '../../i18n/LanguageContext'
import { Field, inputCls } from '../FormField'
import { fishboneHasActions, type QualityNoteFishbone } from '../../Utils/qualityNoteFishbone'
import type { QualityNote8D } from '../../Types/qualityNote'
import { QUALITY_NOTE_8D_STEPS } from './qualityNoteConstants'
import { QualityNoteFishboneDiagram } from './QualityNoteFishboneDiagram'

type Props = {
  study8d: QualityNote8D
  fishbone: QualityNoteFishbone
  problemHead: string
  onFishbone: (next: QualityNoteFishbone) => void
  onStep: (key: keyof QualityNote8D, value: string) => void
}

export function QualityNote8dFields({ study8d, fishbone, problemHead, onFishbone, onStep }: Props) {
  const { t } = useLang()
  return (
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
