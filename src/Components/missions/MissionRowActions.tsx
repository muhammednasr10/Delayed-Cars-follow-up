import { BadgeCheck, Microscope, Pencil, Repeat2, Trash2, UserRoundCog } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'

type Props = {
  showDelegate?: boolean
  showEdit?: boolean
  showDelete?: boolean
  /** إجراءات الجودة الداخلية لما المهمة مربوطة بمشكلة جودة داخلية. */
  showInternalQuality?: boolean
  studyCount?: number
  onDelegate?: () => void
  onEdit?: () => void
  onDelete?: () => void
  onStudy?: () => void
  onRecurrence?: () => void
  onOpenInternalQuality?: () => void
}

function stopRow(e: React.SyntheticEvent) {
  e.preventDefault()
  e.stopPropagation()
  e.nativeEvent.stopImmediatePropagation()
}

export function MissionRowActions({
  showDelegate,
  showEdit,
  showDelete,
  showInternalQuality,
  studyCount = 0,
  onDelegate,
  onEdit,
  onDelete,
  onStudy,
  onRecurrence,
  onOpenInternalQuality
}: Props) {
  const { t } = useLang()
  return (
    <div
      className="inline-flex flex-nowrap items-center justify-center gap-1"
      onMouseDown={stopRow}
      onClick={stopRow}
    >
      {showInternalQuality && onStudy && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onStudy()
          }}
          onClick={stopRow}
          className="relative z-10 rounded-lg bg-slate-800 p-2 text-teal-300 hover:bg-slate-700"
          title={t('internalQuality.studyCount', { n: studyCount })}
          aria-label={t('internalQuality.studyCount', { n: studyCount })}
        >
          <Microscope className="pointer-events-none h-4 w-4" />
          <span className="pointer-events-none absolute -top-1.5 -start-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-400 px-1 text-[10px] font-black leading-none text-slate-950">
            {studyCount}
          </span>
        </button>
      )}
      {showInternalQuality && onRecurrence && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onRecurrence()
          }}
          onClick={stopRow}
          className="rounded-lg bg-slate-800 p-2 text-amber-300 hover:bg-slate-700"
          title={t('internalQuality.recurrence')}
        >
          <Repeat2 className="pointer-events-none h-4 w-4" />
        </button>
      )}
      {showInternalQuality && onOpenInternalQuality && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onOpenInternalQuality()
          }}
          onClick={stopRow}
          className="rounded-lg bg-slate-800 p-2 text-violet-300 hover:bg-slate-700"
          title={t('missions.detail.openSource.internal_quality')}
        >
          <BadgeCheck className="pointer-events-none h-4 w-4" />
        </button>
      )}
      {showDelegate && onDelegate && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onDelegate()
          }}
          onClick={stopRow}
          className="rounded-lg bg-slate-800 p-2 text-amber-300 hover:bg-slate-700"
          title={t('missions.delegate.open')}
        >
          <UserRoundCog className="pointer-events-none h-4 w-4" />
        </button>
      )}
      {showEdit && onEdit && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onEdit()
          }}
          onClick={stopRow}
          className="rounded-lg bg-slate-800 p-2 text-cyan-300 hover:bg-slate-700"
          title={t('missions.editMission')}
        >
          <Pencil className="pointer-events-none h-4 w-4" />
        </button>
      )}
      {showDelete && onDelete && (
        <button
          type="button"
          onMouseDown={e => {
            stopRow(e)
            onDelete()
          }}
          onClick={stopRow}
          className="rounded-lg bg-slate-800 p-2 text-red-300 hover:bg-slate-700"
          title={t('common.delete')}
        >
          <Trash2 className="pointer-events-none h-4 w-4" />
        </button>
      )}
    </div>
  )
}
