import { AlertOctagon, AlertTriangle, CalendarClock, GraduationCap, LogIn, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { HubCard, HubSection } from '../Components/DepartmentHub'
import { useAuth } from '../Context/AuthContext'
import { useNavigation } from '../Context/NavigationContext'
import { usePermissions } from '../Context/PermissionsContext'
import { useLang } from '../i18n/LanguageContext'
import { getAttendanceHeadcounts } from '../services/attendanceHeadcountService'
import {
  countPresentToday,
  countTodayAttendanceByStatus,
  getAttendanceDaysForDate,
  localTodayIso
} from '../services/attendanceService'
import { attendanceEfficiencyPct, resolveHeadcountDenominator } from '../Utils/attendanceHeadcount'
import { isDmOrgName } from '../Utils/productionAreaCounts'
import { getEmployees } from '../services/employeesService'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { getMissingParts } from '../services/missingPartsService'
import { getProductionPlanDayType } from '../services/productionPlanWorkDayDailyService'
import { isProductivityRecorder } from '../Utils/assemblyAreas'
import { homeProductivityCardVisible } from '../config/pageTabAccess'
import { attendanceRoleSnapshot, buildAttendanceHubStats, type AttendanceRoleCount } from '../Utils/attendanceHubStats'
import { employeeMatchesOrgFilter } from '../Utils/employeeOrgPicker'
import { useCanReportMissingPart } from './useCanReportMissingPart'
import { useCanViewPage } from './useCanViewPage'
import { useLineSection } from './useLineSection'
import { useProductivityMonthCounts } from './useProductivityMonthCounts'
import { formatStopHoursForCard, useProductionStopMonthCounts } from './useProductionStopMonthCounts'

const DASH = '—'

function formatEfficiencyPct(value: number | null, loading: boolean): string {
  if (loading) return '…'
  if (value == null) return '—'
  return `${value}%`
}

/** أرقام قسم الإصلاح الخارجي أو DM، من غير أرقام التجميع. */
export function useScopedShopHubSections(orgUnitId: string | null, refreshKey = 0) {
  const { t } = useLang()
  const nav = useNavigation()
  const area = useLineSection()
  const { canReport } = useCanReportMissingPart()
  const { hasRole, profile } = useAuth()
  const recorder = isProductivityRecorder(profile?.system_role_code, profile?.system_role_name_ar)
  const { canViewModule, loading: permsLoading, loadError } = usePermissions()
  const { canViewPage, loading: pagesLoading } = useCanViewPage()
  const loading = permsLoading || pagesLoading
  const moduleAllowed = (moduleKey: string) => loadError || canViewModule(moduleKey)
  const [reportOpen, setReportOpen] = useState(false)
  const [attendanceLoading, setAttendanceLoading] = useState(true)
  const [missingLoading, setMissingLoading] = useState(true)
  const [missingCounts, setMissingCounts] = useState<{ active: number; archive: number } | null>(null)
  const [efficiency, setEfficiency] = useState<number | null>(null)
  const [presentTodayCount, setPresentTodayCount] = useState(0)
  const [workforceCount, setWorkforceCount] = useState(0)
  const [currentWorkforceCount, setCurrentWorkforceCount] = useState(0)
  const [presentByRole, setPresentByRole] = useState<AttendanceRoleCount[]>([])
  const [currentByRole, setCurrentByRole] = useState<AttendanceRoleCount[]>([])
  const [plannedByRole, setPlannedByRole] = useState<AttendanceRoleCount[]>([])
  const [statusCounts, setStatusCounts] = useState({
    vacation: 0,
    sick: 0,
    absent: 0,
    permission: 0,
    late: 0
  })

  useEffect(() => {
    let cancelled = false
    const today = localTodayIso()
    setAttendanceLoading(true)
    void Promise.all([
      getEmployees(),
      getFactoryOrgUnits({ includeInactive: true }),
      getAttendanceDaysForDate(today),
      getProductionPlanDayType(today),
      getAttendanceHeadcounts()
    ])
      .then(([employees, orgUnits, days, planDayType, planned]) => {
        if (cancelled) return
        const activeIds = orgUnitId
          ? employees
              .filter(employee => employee.isActive && employeeMatchesOrgFilter(employee.factoryOrgUnitId, orgUnitId, orgUnits))
              .map(employee => employee.id)
          : []
        const activeIdSet = new Set(activeIds)
        const dayRecords = days
          .filter(record => activeIdSet.has(record.employeeId))
          .map(record => ({
            employeeId: record.employeeId,
            workDate: record.workDate,
            status: record.status
          }))
        const present = orgUnitId ? countPresentToday(activeIds, dayRecords, today, planDayType) : 0
        const activeEmployees = employees.filter(employee => employee.isActive)
        const shopPeople = activeEmployees.filter(employee => activeIdSet.has(employee.id))
        const unit = orgUnits.find(item => item.id === orgUnitId)
        const parent = unit?.parentId ? orgUnits.find(item => item.id === unit.parentId) : null
        const dmPlanned = unit && (isDmOrgName(unit.name) || (parent && isDmOrgName(parent.name))) ? planned.dm : undefined
        const denominator = resolveHeadcountDenominator(shopPeople, activeEmployees, orgUnits, planned, dmPlanned)
        const roles = attendanceRoleSnapshot(shopPeople, activeEmployees, orgUnits, planned, dayRecords, today, planDayType)
        setEfficiency(orgUnitId ? attendanceEfficiencyPct(present, denominator) : null)
        setPresentTodayCount(present)
        setWorkforceCount(denominator)
        setCurrentWorkforceCount(roles.currentCount)
        setPresentByRole(roles.presentByRole)
        setCurrentByRole(roles.currentByRole)
        setPlannedByRole(roles.plannedByRole)
        setStatusCounts(
          orgUnitId
            ? countTodayAttendanceByStatus(activeIds, dayRecords, today)
            : { vacation: 0, sick: 0, absent: 0, permission: 0, late: 0 }
        )
      })
      .catch(() => {
        if (!cancelled) {
          setEfficiency(null)
          setPresentTodayCount(0)
          setWorkforceCount(0)
          setCurrentWorkforceCount(0)
          setPresentByRole([])
          setCurrentByRole([])
          setPlannedByRole([])
        }
      })
      .finally(() => {
        if (!cancelled) setAttendanceLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [orgUnitId, refreshKey])

  useEffect(() => {
    let cancelled = false
    setMissingLoading(true)
    void Promise.all([getMissingParts(), getFactoryOrgUnits({ includeInactive: true })])
      .then(([parts, orgUnits]) => {
        if (cancelled) return
        if (!orgUnitId) {
          setMissingCounts({ active: 0, archive: 0 })
          return
        }
        const active = new Set<string>()
        const archive = new Set<string>()
        for (const part of parts) {
          if (!employeeMatchesOrgFilter(part.factoryOrgUnitId, orgUnitId, orgUnits)) continue
          if (part.shortageResolvedAt) archive.add(part.vehicleId)
          else active.add(part.vehicleId)
        }
        setMissingCounts({ active: active.size, archive: archive.size })
      })
      .catch(() => {
        if (!cancelled) setMissingCounts(null)
      })
      .finally(() => {
        if (!cancelled) setMissingLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [orgUnitId, refreshKey])

  const showHomeCard = (card: Parameters<typeof canViewPage>[0]) =>
    loading || loadError || homeProductivityCardVisible(card, canViewPage(card), recorder)
  const canManageStops = hasRole('admin', 'production')
  const {
    entryVehicles,
    exitVehicles,
    entryEfficiency,
    exitEfficiency,
    loading: productivityLoading
  } = useProductivityMonthCounts(refreshKey, area)
  const {
    totalMinutes,
    lostVehicles: stopsLostVehicles,
    loading: stopsLoading
  } = useProductionStopMonthCounts(refreshKey, area)

  function stay(patch: Parameters<typeof nav.navigate>[0]) {
    nav.navigate({
      department: 'production',
      productionArea: nav.productionArea,
      externalRepairSectionId: nav.externalRepairSectionId,
      showProfile: false,
      ...patch
    })
  }

  const attendanceStats = buildAttendanceHubStats(t, {
    loading: attendanceLoading,
    efficiency,
    presentTodayCount,
    workforceCount,
    currentWorkforceCount,
    presentByRole,
    currentByRole,
    plannedByRole,
    statusCounts
  }).map(stat => (!orgUnitId && !attendanceLoading ? { ...stat, value: DASH } : stat))

  const cards = [
    showHomeCard('production_home__attendance') && moduleAllowed('training_matrix') && {
      key: 'attendanceToday',
      title: t('home.attendanceTodayTitle'),
      description: t('hub.externalRepair.subtitle'),
      icon: CalendarClock,
      tone: 'text-cyan-300 bg-cyan-500/15',
      accent: 'cyan' as const,
      wide: true,
      onClick: () => stay({ productionPage: 'training', trainingTab: 'attendance', attendanceSubTab: 'today' }),
      stats: attendanceStats
    },
    area !== 'dm' && showHomeCard('production_home__missing') && moduleAllowed('missing_parts') && {
      key: 'missing',
      title: t('modules.missingParts'),
      description: t('modules.missingPartsDesc'),
      icon: AlertTriangle,
      tone: 'text-red-300 bg-red-500/15',
      accent: 'red' as const,
      onClick: () => stay({ productionPage: 'missing' }),
      stats: [
        {
          label: t('home.missingActiveVehicles'),
          value: missingLoading || !missingCounts ? (missingLoading ? '…' : DASH) : String(missingCounts.active)
        },
        {
          label: t('home.missingArchiveVehicles'),
          value: missingLoading || !missingCounts ? (missingLoading ? '…' : DASH) : String(missingCounts.archive)
        }
      ],
      footerAction: canReport ? { label: t('home.reportMissing'), onClick: () => setReportOpen(true) } : undefined
    },
    area !== 'dm' && showHomeCard('production_home__entry') && moduleAllowed('production') && {
      key: 'entryProductivity',
      title: t('home.entryProductivityShort'),
      description: t('home.entryProductivityCardDesc'),
      icon: LogIn,
      tone: 'text-emerald-300 bg-emerald-500/15',
      accent: 'emerald' as const,
      onClick: () => stay({ productionPage: 'vehicles', productivityTab: 'productivity' }),
      statsLayout: 'stack' as const,
      stats: [
        { label: t('home.productivityVehiclesShort'), value: productivityLoading ? '…' : String(entryVehicles) },
        { label: t('home.productivityEfficiencyShort'), value: formatEfficiencyPct(entryEfficiency, productivityLoading) }
      ]
    },
    area !== 'dm' && showHomeCard('production_home__exit') && moduleAllowed('production') && {
      key: 'exitProductivity',
      title: t('home.exitProductivityShort'),
      description: t('home.exitProductivityCardDesc'),
      icon: LogOut,
      tone: 'text-cyan-300 bg-cyan-500/15',
      accent: 'cyan' as const,
      onClick: () => stay({ productionPage: 'vehicles', productivityTab: 'productivity' }),
      statsLayout: 'stack' as const,
      stats: [
        { label: t('home.productivityVehiclesShort'), value: productivityLoading ? '…' : String(exitVehicles) },
        { label: t('home.productivityEfficiencyShort'), value: formatEfficiencyPct(exitEfficiency, productivityLoading) }
      ]
    },
    area !== 'dm' && showHomeCard('production_home__stops') && moduleAllowed('production') && {
      key: 'stops',
      title: t('productivity.tabs.stops'),
      description: t('productivity.stops.subtitle'),
      icon: AlertOctagon,
      tone: 'text-amber-300 bg-amber-500/15',
      accent: 'amber' as const,
      onClick: () => stay({ productionPage: 'vehicles', productivityTab: 'stops' }),
      stats: [
        { label: t('home.stopsMonthHours'), value: stopsLoading ? '…' : formatStopHoursForCard(totalMinutes) },
        { label: t('home.stopsMonthLost'), value: stopsLoading ? '…' : String(stopsLostVehicles) }
      ],
      footerAction: canManageStops
        ? {
            label: t('home.registerStop'),
            onClick: () => stay({ productionPage: 'vehicles', productivityTab: 'stops', productivityStopFormOpen: true })
          }
        : undefined
    },
    showHomeCard('production_home__training') && moduleAllowed('training_matrix') && {
      key: 'training',
      title: t('modules.training'),
      description: t('modules.trainingDesc'),
      icon: GraduationCap,
      tone: 'text-blue-300 bg-blue-500/15',
      accent: 'blue' as const,
      onClick: () => stay({ productionPage: 'training', trainingTab: 'org' })
    }
  ].filter(Boolean) as HubCard[]

  const section: HubSection = { key: 'scopedShop', title: '', cards }
  return { sections: [section], reportOpen, setReportOpen }
}
