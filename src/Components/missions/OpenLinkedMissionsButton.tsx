import { ListTodo } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { useOpenShortageMissions } from '../../hooks/useOpenShortageMissions'
import type { ShortageMissionLink } from '../../Types/mission'

type Props = {
  linked: ShortageMissionLink[]
  searchHint?: string
  className?: string
  /** `icon` = أيقونة فقط زي الدراسة؛ `badge` = نص + أيقونة. */
  variant?: 'badge' | 'icon'
}

/** Opens the missions board filtered to linked missions (bidirectional from source pages). */
export function OpenLinkedMissionsButton({ linked, searchHint, className, variant = 'badge' }: Props) {
  const { t } = useLang()
  const openMissions = useOpenShortageMissions()
  if (!linked.length) return null
  const q = searchHint?.trim() || linked[0]?.title || linked[0]?.sourceVin || ''
  const count = linked.length
  const title = linked.map(m => m.title).join(' · ') || t('missions.fixedRoutes.linkedCount', { count })

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={() => openMissions(q)}
        className={className ?? 'relative rounded-lg bg-slate-800 p-2 text-violet-300 hover:bg-slate-700'}
        title={title}
        aria-label={t('missions.fixedRoutes.linkedCount', { count })}
      >
        <ListTodo className="h-4 w-4" />
        <span className="absolute -top-1.5 -start-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-400 px-1 text-[10px] font-black leading-none text-slate-950">
          {count > 99 ? '99+' : count}
        </span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={() => openMissions(q)}
      className={
        className ??
        'inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-500/20'
      }
      title={title}
    >
      <ListTodo className="h-3.5 w-3.5" />
      {t('missions.fixedRoutes.linkedCount', { count })}
    </button>
  )
}
