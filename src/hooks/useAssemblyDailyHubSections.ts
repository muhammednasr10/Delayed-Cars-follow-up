import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  ListTodo,
  LogIn,
  LogOut,
  MessageSquareText,
  ScanLine,
  Wrench
} from 'lucide-react'
import { useState } from 'react'
import type { HubCard, HubSection } from '../Components/DepartmentHub'
import { useAuth } from '../Context/AuthContext'
import { usePermissions } from '../Context/PermissionsContext'
import { useNavigation } from '../Context/NavigationContext'
import { useLang } from '../i18n/LanguageContext'
import { isProductivityRecorder } from '../Utils/assemblyAreas'
import { homeProductivityCardVisible } from '../config/pageTabAccess'
import { buildAttendanceHubStats } from '../Utils/attendanceHubStats'
import { useCanReportMissingPart } from './useCanReportMissingPart'
import { useCanViewPage } from './useCanViewPage'
import { useMissingPartsVehicleCounts } from './useMissingPartsVehicleCounts'
import { useProductivityMonthCounts } from './useProductivityMonthCounts'
import { formatStopHoursForCard, useProductionStopMonthCounts } from './useProductionStopMonthCounts'
import { useTodayAttendanceEfficiency } from './useTodayAttendanceEfficiency'

function formatEfficiencyPct(value: number | null, loading: boolean): string {
  if (loading) return '…'
  if (value == null) return '—'
  return `${value}%`
}

/** كروت التجميع الخمسة بأرقام التجميع وروابط صفحاتها الحالية. */
export function useAssemblyDailyHubSections(refreshKey = 0) {
  const { t } = useLang()
  const nav = useNavigation()
  const { canReport } = useCanReportMissingPart()
  const { hasRole, profile } = useAuth()
  const recorder = isProductivityRecorder(profile?.system_role_code, profile?.system_role_name_ar)
  const { canViewModule, loading: permsLoading, loadError } = usePermissions()
  const { canViewPage, loading: pagesLoading } = useCanViewPage()
  const loading = permsLoading || pagesLoading
  const moduleAllowed = (moduleKey: string) => loadError || canViewModule(moduleKey)
  const [reportOpen, setReportOpen] = useState(false)
  const { activeVehicles, archiveVehicles, loading: countsLoading } = useMissingPartsVehicleCounts(refreshKey)
  const {
    entryVehicles,
    exitVehicles,
    entryEfficiency,
    exitEfficiency,
    loading: productivityLoading
  } = useProductivityMonthCounts(refreshKey)
  const {
    totalMinutes,
    lostVehicles: stopsLostVehicles,
    loading: stopsLoading
  } = useProductionStopMonthCounts(refreshKey)
  const {
    efficiency,
    technicianPresent,
    technicianPlan,
    presentTodayCount,
    workforceCount,
    currentWorkforceCount,
    presentByRole,
    currentByRole,
    plannedByRole,
    statusCounts,
    loading: attendanceLoading
  } = useTodayAttendanceEfficiency(refreshKey)

  const canManageStops = hasRole('admin', 'production')
  const go = nav.navigate
  const showHomeCard = (card: Parameters<typeof canViewPage>[0], _moduleOk = true) =>
    loading || loadError || homeProductivityCardVisible(card, canViewPage(card), recorder)

  const cards = [
    showHomeCard('production_home__attendance', moduleAllowed('training_matrix')) && {
      key: 'attendanceToday',
      title: t('home.attendanceTodayTitle'),
      description: t('home.attendanceTodayDesc'),
      icon: CalendarClock,
      tone: 'text-cyan-300 bg-cyan-500/15',
      accent: 'cyan' as const,
      wide: true,
      onClick: () =>
        go({
          department: 'production',
          productionArea: 'assembly',
          productionPage: 'training',
          trainingTab: 'attendance',
          attendanceSubTab: 'today'
        }),
      stats: buildAttendanceHubStats(t, {
        loading: attendanceLoading,
        efficiency,
        efficiencyLabel: t('home.attendanceTechnicianEfficiency'),
        efficiencyHint:
          technicianPlan > 0 ? t('home.attendanceTechnicianShare', { present: technicianPresent, plan: technicianPlan }) : undefined,
        presentTodayCount,
        workforceCount,
        currentWorkforceCount,
        presentByRole,
        currentByRole,
        plannedByRole,
        statusCounts
      })
    },
    showHomeCard('production_home__missing', moduleAllowed('missing_parts')) && {
      key: 'missing',
      title: t('modules.missingParts'),
      description: t('modules.missingPartsDesc'),
      icon: AlertTriangle,
      tone: 'text-red-300 bg-red-500/15',
      accent: 'red' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'missing' }),
      stats: [
        { label: t('home.missingActiveVehicles'), value: countsLoading ? '…' : String(activeVehicles) },
        { label: t('home.missingArchiveVehicles'), value: countsLoading ? '…' : String(archiveVehicles) }
      ],
      footerAction: canReport ? { label: t('home.reportMissing'), onClick: () => setReportOpen(true) } : undefined
    },
    showHomeCard('production_home__entry', moduleAllowed('production')) && {
      key: 'entryProductivity',
      title: t('home.entryProductivityShort'),
      description: t('home.entryProductivityCardDesc'),
      icon: LogIn,
      tone: 'text-emerald-300 bg-emerald-500/15',
      accent: 'emerald' as const,
      onClick: () =>
        go({
          department: 'production',
          productionArea: 'assembly',
          productionPage: 'vehicles',
          productivityTab: 'productivity'
        }),
      statsLayout: 'stack' as const,
      stats: [
        { label: t('home.productivityVehiclesShort'), value: productivityLoading ? '…' : String(entryVehicles) },
        {
          label: t('home.productivityEfficiencyShort'),
          value: formatEfficiencyPct(entryEfficiency, productivityLoading)
        }
      ]
    },
    showHomeCard('production_home__exit', moduleAllowed('production')) && {
      key: 'exitProductivity',
      title: t('home.exitProductivityShort'),
      description: t('home.exitProductivityCardDesc'),
      icon: LogOut,
      tone: 'text-cyan-300 bg-cyan-500/15',
      accent: 'cyan' as const,
      onClick: () =>
        go({
          department: 'production',
          productionArea: 'assembly',
          productionPage: 'vehicles',
          productivityTab: 'productivity'
        }),
      statsLayout: 'stack' as const,
      stats: [
        { label: t('home.productivityVehiclesShort'), value: productivityLoading ? '…' : String(exitVehicles) },
        {
          label: t('home.productivityEfficiencyShort'),
          value: formatEfficiencyPct(exitEfficiency, productivityLoading)
        }
      ]
    },
    showHomeCard('production_home__stops', moduleAllowed('production')) && {
      key: 'stops',
      title: t('productivity.tabs.stops'),
      description: t('productivity.stops.subtitle'),
      icon: AlertOctagon,
      tone: 'text-amber-300 bg-amber-500/15',
      accent: 'amber' as const,
      onClick: () =>
        go({
          department: 'production',
          productionArea: 'assembly',
          productionPage: 'vehicles',
          productivityTab: 'stops'
        }),
      stats: [
        { label: t('home.stopsMonthHours'), value: stopsLoading ? '…' : formatStopHoursForCard(totalMinutes) },
        { label: t('home.stopsMonthLost'), value: stopsLoading ? '…' : String(stopsLostVehicles) }
      ],
      footerAction: canManageStops
        ? {
            label: t('home.registerStop'),
            onClick: () =>
              go({
                department: 'production',
                productionArea: 'assembly',
                productionPage: 'vehicles',
                productivityTab: 'stops',
                productivityStopFormOpen: true
              })
          }
        : undefined
    },
    showHomeCard('production_home__training', moduleAllowed('training_matrix')) && {
      key: 'training',
      title: t('modules.training'),
      description: t('modules.trainingDesc'),
      icon: GraduationCap,
      tone: 'text-blue-300 bg-blue-500/15',
      accent: 'blue' as const,
      onClick: () =>
        go({
          department: 'production',
          productionArea: 'assembly',
          productionPage: 'training',
          trainingTab: 'org'
        })
    },
    showHomeCard('production_home__missions') && {
      key: 'missions',
      title: t('modules.missions'),
      description: t('modules.missionsDesc'),
      icon: ListTodo,
      tone: 'text-amber-300 bg-amber-500/15',
      accent: 'amber' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'missions' })
    },
    showHomeCard('production_home__requests') && {
      key: 'requests',
      title: t('modules.requests'),
      description: t('modules.requestsDesc'),
      icon: ClipboardList,
      tone: 'text-violet-300 bg-violet-500/15',
      accent: 'violet' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'requests' })
    },
    showHomeCard('production_home__scratches') && {
      key: 'scratches',
      title: t('modules.scratches'),
      description: t('modules.scratchesDesc'),
      icon: ScanLine,
      tone: 'text-rose-300 bg-rose-500/15',
      accent: 'rose' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'scratches' })
    },
    showHomeCard('production_home__equipment') && {
      key: 'equipment',
      title: t('modules.equipment'),
      description: t('modules.equipmentDesc'),
      icon: Wrench,
      tone: 'text-sky-300 bg-sky-500/15',
      accent: 'sky' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'equipment' })
    },
    showHomeCard('production_home__feedback') && {
      key: 'feedback',
      title: t('modules.feedback'),
      description: t('modules.feedbackDesc'),
      icon: MessageSquareText,
      tone: 'text-indigo-300 bg-indigo-500/15',
      accent: 'indigo' as const,
      onClick: () => go({ department: 'production', productionArea: 'assembly', productionPage: 'feedback' })
    }
  ].filter(Boolean) as HubCard[]

  const section: HubSection = { key: 'assemblyDaily', title: '', cards }

  return { sections: [section], reportOpen, setReportOpen }
}
