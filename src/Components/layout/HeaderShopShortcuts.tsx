import { ClipboardList, FileText, MessageSquare } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCanViewPage } from '../../hooks/useCanViewPage'
import { pagePermForProduction } from '../../config/pageAccess'
import { useNavigation } from '../../Context/NavigationContext'
import { useNotificationInbox } from '../../Context/NotificationInboxProvider'
import { useLang } from '../../i18n/LanguageContext'
import { HEADER_SHOP_SHORTCUTS, type HeaderShopShortcut } from '../../Types/navigation'

const ICONS: Record<HeaderShopShortcut, LucideIcon> = {
  missions: ClipboardList,
  requests: FileText,
  feedback: MessageSquare
}

const BADGE: Record<HeaderShopShortcut, string> = {
  missions: 'bg-amber-300 text-slate-950',
  requests: 'bg-sky-300 text-slate-950',
  feedback: 'bg-violet-300 text-slate-950'
}

function badgeLabel(count: number): string {
  return count > 99 ? '99+' : String(count)
}

const TONE: Record<HeaderShopShortcut, { idle: string; active: string }> = {
  missions: {
    idle: 'bg-amber-500/10 text-amber-200 ring-1 ring-amber-500/25 hover:bg-amber-500/20',
    active: 'bg-amber-500/25 text-amber-50 ring-1 ring-amber-300/70'
  },
  requests: {
    idle: 'bg-sky-500/10 text-sky-200 ring-1 ring-sky-500/25 hover:bg-sky-500/20',
    active: 'bg-sky-500/25 text-sky-50 ring-1 ring-sky-300/70'
  },
  feedback: {
    idle: 'bg-violet-500/10 text-violet-200 ring-1 ring-violet-500/25 hover:bg-violet-500/20',
    active: 'bg-violet-500/25 text-violet-50 ring-1 ring-violet-300/70'
  }
}

/** المهمات والطلبات والمقترحات والشكاوى، ثابتة جنب أيقونات الهيدر. */
export function HeaderShopShortcuts() {
  const { t } = useLang()
  const nav = useNavigation()
  const { shortcutCounts } = useNotificationInbox()
  const { canViewPage, loading } = useCanViewPage()

  const visible = HEADER_SHOP_SHORTCUTS.filter(
    key => loading || canViewPage(pagePermForProduction(key))
  )
  if (visible.length === 0) return null

  return (
    <div className="flex items-center gap-1 sm:gap-1.5">
      {visible.map(key => {
        const Icon = ICONS[key]
        const label = t(`nav.${key}`)
        const count = shortcutCounts[key]
        const named = count > 0 ? `${label} (${badgeLabel(count)})` : label
        const active =
          !nav.showProfile && !nav.showGlobalHome && nav.department === 'production' && nav.productionPage === key
        return (
          <button
            key={key}
            type="button"
            onClick={() =>
              nav.navigate({
                department: 'production',
                productionPage: key,
                showGlobalHome: false,
                showProfile: false
              })
            }
            className={`touch-target relative inline-flex items-center justify-center rounded-xl p-2 transition sm:p-2.5 ${
              active ? TONE[key].active : TONE[key].idle
            }`}
            title={named}
            aria-label={named}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className="h-5 w-5 shrink-0" />
            {count > 0 && (
              <span
                className={`pointer-events-none absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-black leading-none ${BADGE[key]}`}
              >
                {badgeLabel(count)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
