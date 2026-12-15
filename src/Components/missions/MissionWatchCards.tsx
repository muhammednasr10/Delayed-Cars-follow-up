import { useLang } from '../../i18n/LanguageContext'
import { useNavigation } from '../../Context/NavigationContext'
import type { MissionWatchCard } from '../../hooks/useMissionWatches'
import type { MissionAutoRouteEvent } from '../../Types/missionAutoRoute'

const WATCH_TONE: Record<MissionAutoRouteEvent, string> = {
  missing_part_vehicle: 'text-red-300',
  scratch: 'text-rose-300',
  damaged_part: 'text-orange-300',
  internal_quality: 'text-violet-300',
  external_quality: 'text-emerald-300'
}

function watchDestination(event: MissionAutoRouteEvent) {
  const shared = { showGlobalHome: false as const, showProfile: false as const }
  if (event === 'scratch') {
    return { ...shared, department: 'production' as const, productionArea: 'assembly' as const, productionPage: 'scratches' as const }
  }
  if (event === 'damaged_part') {
    return { ...shared, department: 'production' as const, productionArea: 'dm' as const, productionPage: 'damagedParts' as const }
  }
  if (event === 'internal_quality') {
    return {
      ...shared,
      department: 'production' as const,
      productionArea: 'internalQuality' as const,
      productionPage: 'internalQuality' as const
    }
  }
  if (event === 'external_quality') {
    return { ...shared, department: 'quality' as const, qualityTab: 'record' as const }
  }
  return { ...shared, department: 'production' as const, productionArea: 'assembly' as const, productionPage: 'missing' as const }
}

export function MissionWatchCards({ cards, showAssignee = false }: { cards: MissionWatchCard[]; showAssignee?: boolean }) {
  const { t } = useLang()
  const nav = useNavigation()
  if (cards.length === 0) return null

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map(card => (
        <button
          key={card.event}
          type="button"
          onClick={() => nav.navigate(watchDestination(card.event))}
          className="card-industrial flex w-full items-center justify-between gap-4 p-4 text-start transition hover:bg-slate-800/50"
        >
          <div>
            <p className="text-base font-black text-white">{t(`missions.my.watches.${card.event}.title`)}</p>
            <p className="mt-1 text-sm text-slate-400">{t(`missions.my.watches.${card.event}.hint`)}</p>
            {showAssignee && card.assigneeName ? (
              <p className="mt-1 text-sm font-bold text-amber-200">
                {card.assigneeName}
                {card.assigneeCode ? (
                  <span className="ms-2 font-mono text-xs text-slate-400" dir="ltr">
                    {card.assigneeCode}
                  </span>
                ) : null}
              </p>
            ) : null}
            <p className={`mt-2 text-xs font-bold ${WATCH_TONE[card.event]}`}>{t('missions.my.shortageWatchOpen')}</p>
          </div>
          <p className={`text-4xl font-black tabular-nums ${WATCH_TONE[card.event]}`}>
            {card.loading ? '…' : card.count}
          </p>
        </button>
      ))}
    </div>
  )
}
