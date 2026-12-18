import { ClipboardList } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { writtenStudyStep, type FollowUpStudyEntry } from '../../Utils/qualityFollowUpActions'

type Props = {
  open: boolean
  problem: string
  rootCause: string
  studies: FollowUpStudyEntry[]
  onClose: () => void
  onOpen: (id: string) => void
  onNew: () => void
}

export function QualityFollowUpStudyLogModal({ open, problem, rootCause, studies, onClose, onOpen, onNew }: Props) {
  const { t } = useLang()

  return (
    <Modal
      open={open}
      title={t('qualityNotes.followUp.studyLog')}
      subtitle={problem || undefined}
      icon={<ClipboardList className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-md"
      zIndexClass="z-[120]"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200">
            {t('common.close')}
          </button>
          <button type="button" onClick={onNew} className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950">
            {t('qualityNotes.followUp.studyLogNew')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-sm font-black text-cyan-100">{t('qualityNotes.followUp.studyLogCount', { n: studies.length })}</p>
        {studies.length === 0 ? (
          <p className="text-xs text-slate-500">{t('qualityNotes.followUp.studyLogEmpty')}</p>
        ) : (
          <ul className="space-y-1">
            {studies.map((study, index) => {
              const step = writtenStudyStep(study.study8d, { problem, rootCause })
              return (
                <li key={study.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(study.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-start hover:border-cyan-500/40"
                  >
                    <span className="text-sm font-bold text-slate-100">{t('qualityNotes.followUp.studyLogItem', { n: index + 1 })}</span>
                    <span className="text-xs font-bold text-slate-400" dir="ltr">
                      {[step, study.savedAt].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Modal>
  )
}
