import { useEffect, useMemo, useRef, useState } from 'react'
import { Users } from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'
import { useEmployees } from '../hooks/useEmployees'
import { getAttendanceHeadcounts } from '../services/attendanceHeadcountService'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { ATTENDANCE_STATUSES, type AttendanceDayStatus } from '../Types/attendance'
import type { Employee } from '../Types/employee'
import type { JobRole } from '../Types/enums'
import { JOB_ROLES } from '../Types/enums'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import {
  attendanceEfficiencyPct,
  plannedRoleDenominator,
  resolveHeadcountDenominator,
  type AttendanceHeadcountMap
} from '../Utils/attendanceHeadcount'
import {
  ATTENDANCE_AREA_KEYS,
  employeeAttendanceArea,
  type AttendanceAreaKey
} from '../Utils/attendanceAreaBreakdown'
import { isCurrentRosterEmployee } from '../Utils/employeeRoster'
import { Modal } from './Modal'

function countByRole(people: Employee[]): Record<JobRole, number> {
  const counts = Object.fromEntries(JOB_ROLES.map(role => [role, 0])) as Record<JobRole, number>
  for (const person of people) counts[person.jobRole] += 1
  return counts
}

function RoleCountHover({
  value,
  byRole,
  labelFor,
  className
}: {
  value: number
  byRole: Record<JobRole, number>
  labelFor: (role: JobRole) => string
  className: string
}) {
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const roles = JOB_ROLES.filter(role => byRole[role] > 0)

  function show() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setOpen(true)
  }

  function hide() {
    closeTimer.current = setTimeout(() => setOpen(false), 120)
  }

  if (roles.length === 0) {
    return <p className={className}>{value}</p>
  }

  return (
    <span className="relative inline-block" onMouseEnter={show} onMouseLeave={hide}>
      <span
        role="button"
        tabIndex={0}
        className={`${className} cursor-help underline decoration-dotted underline-offset-4`}
        aria-expanded={open}
        onMouseDown={event => event.stopPropagation()}
        onClick={event => {
          event.stopPropagation()
          setOpen(current => !current)
        }}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          event.stopPropagation()
          setOpen(current => !current)
        }}
      >
        {value}
      </span>
      {open && (
        <span className="absolute left-1/2 top-full z-50 mt-1 w-44 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 p-2 text-start shadow-xl">
          <span className="block space-y-0.5">
            {roles.map(role => (
              <span key={role} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 text-xs">
                <span className="font-bold text-slate-200">{labelFor(role)}</span>
                <span className="tabular-nums font-black text-cyan-200">{byRole[role]}</span>
              </span>
            ))}
          </span>
        </span>
      )}
    </span>
  )
}

type Row = { employeeId: string; status: AttendanceDayStatus }
type CardKey = 'total' | AttendanceDayStatus

const STATUS_STYLE: Record<AttendanceDayStatus, { card: string; value: string; dot: string }> = {
  present: {
    card: 'border-emerald-500/25 bg-emerald-500/10',
    value: 'text-emerald-300',
    dot: 'bg-emerald-400'
  },
  absent: {
    card: 'border-red-500/25 bg-red-500/10',
    value: 'text-red-300',
    dot: 'bg-red-400'
  },
  vacation: {
    card: 'border-sky-500/25 bg-sky-500/10',
    value: 'text-sky-300',
    dot: 'bg-sky-400'
  },
  sick: {
    card: 'border-orange-500/25 bg-orange-500/10',
    value: 'text-orange-300',
    dot: 'bg-orange-400'
  },
  permission: {
    card: 'border-violet-500/25 bg-violet-500/10',
    value: 'text-violet-300',
    dot: 'bg-violet-400'
  },
  late: {
    card: 'border-amber-500/25 bg-amber-500/10',
    value: 'text-amber-300',
    dot: 'bg-amber-400'
  }
}

type Props = {
  rows: Row[]
  employees: Employee[]
  /** نفس نطاق الصفحة قبل استبعاد الموقوفين، عشان إجمالي الموظفين الحاليين. */
  rosterEmployees?: Employee[]
  loading?: boolean
  /** يوم أجازة في خطة الإنتاج: حالة الإجازة هنا مش إجازة موظف. */
  officialHoliday?: boolean
}

export function TodayAttendanceSummary({
  rows,
  employees,
  rosterEmployees,
  loading,
  officialHoliday = false
}: Props) {
  const { t } = useLang()
  const { employees: companyEmployees } = useEmployees()
  const [openKey, setOpenKey] = useState<CardKey | null>(null)
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
  const [planned, setPlanned] = useState<AttendanceHeadcountMap>({})
  const [headcountReady, setHeadcountReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      getFactoryOrgUnits({ includeInactive: true }).catch(() => [] as FactoryOrgUnit[]),
      getAttendanceHeadcounts().catch(() => ({}) as AttendanceHeadcountMap)
    ]).then(([units, headcounts]) => {
      if (cancelled) return
      setOrgUnits(units)
      setPlanned(headcounts)
      setHeadcountReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const employeeById = useMemo(() => new Map(employees.map(employee => [employee.id, employee])), [employees])

  const counts = useMemo(() => {
    const byStatus = Object.fromEntries(ATTENDANCE_STATUSES.map(s => [s, 0])) as Record<AttendanceDayStatus, number>
    for (const row of rows) {
      if (officialHoliday && row.status === 'vacation') continue
      byStatus[row.status] = (byStatus[row.status] ?? 0) + 1
    }
    const total = rows.length
    const onSite = byStatus.present + byStatus.late + byStatus.permission
    const away = byStatus.absent + byStatus.vacation + byStatus.sick
    let technicianOnDuty = 0
    for (const row of rows) {
      if (officialHoliday && row.status === 'vacation') continue
      if (employeeById.get(row.employeeId)?.jobRole !== 'technician') continue
      if (row.status === 'present' || row.status === 'late') technicianOnDuty += 1
    }
    return { total, onSite, away, byStatus, technicianOnDuty }
  }, [rows, officialHoliday, employeeById])

  const currentPeople = useMemo(() => {
    const roster = rosterEmployees ?? employees
    return roster.filter(employee => isCurrentRosterEmployee(employee))
  }, [rosterEmployees, employees])
  const currentTotal = currentPeople.length
  const currentByRole = useMemo(() => countByRole(currentPeople), [currentPeople])
  const plannedByRole = useMemo(() => countByRole(employees), [employees])

  const plannedTotal = useMemo(() => {
    const people = employees.map(employee => ({ id: employee.id, factoryOrgUnitId: employee.factoryOrgUnitId }))
    const allActive = companyEmployees
      .filter(employee => employee.isActive)
      .map(employee => ({ id: employee.id, factoryOrgUnitId: employee.factoryOrgUnitId }))
    return resolveHeadcountDenominator(people, allActive, orgUnits, planned)
  }, [employees, companyEmployees, orgUnits, planned])

  const technicianPlan = useMemo(
    () =>
      plannedRoleDenominator(
        employees.map(employee => ({ id: employee.id, factoryOrgUnitId: employee.factoryOrgUnitId })),
        companyEmployees
          .filter(employee => employee.isActive)
          .map(employee => ({ id: employee.id, factoryOrgUnitId: employee.factoryOrgUnitId })),
        orgUnits,
        planned,
        'technician'
      ),
    [employees, companyEmployees, orgUnits, planned]
  )
  const efficiency = headcountReady
    ? attendanceEfficiencyPct(counts.technicianOnDuty, technicianPlan > 0 ? technicianPlan : plannedByRole.technician)
    : null

  const areaCounts = useMemo(() => {
    const scoped =
      openKey == null || openKey === 'total'
        ? rows
        : rows.filter(row => row.status === openKey && !(officialHoliday && row.status === 'vacation'))
    const byArea = { trimA: 0, trimB: 0, chassis: 0, final: 0, other: 0 } satisfies Record<AttendanceAreaKey, number>
    for (const row of scoped) {
      const area = employeeAttendanceArea(employeeById.get(row.employeeId))
      byArea[area] += 1
    }
    return byArea
  }, [rows, openKey, employeeById, officialHoliday])

  const cards: {
    key: CardKey
    label: string
    value: number
    style?: (typeof STATUS_STYLE)[AttendanceDayStatus]
    highlight?: boolean
  }[] = [
    {
      key: 'total',
      label: t('attendance.today.summary.total'),
      value: counts.total,
      highlight: true
    },
    ...ATTENDANCE_STATUSES.map(status => ({
      key: status,
      label: t(`attendance.status.${status}`),
      value: counts.byStatus[status],
      style: STATUS_STYLE[status]
    }))
  ]

  const openCard = cards.find(card => card.key === openKey) ?? null

  return (
    <section className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Users className="h-4 w-4 text-violet-300" />
        <h4 className="text-sm font-black text-violet-200">{t('attendance.today.summary.title')}</h4>
        {loading && <span className="text-xs text-slate-500">{t('common.loading')}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
        {cards.map(card => {
          const style = card.style
          const selected = openKey === card.key
          return (
            <button
              key={card.key}
              type="button"
              disabled={loading}
              onClick={() => setOpenKey(card.key)}
              className={`rounded-xl border px-3 py-2.5 text-center transition hover:brightness-125 disabled:cursor-wait ${
                card.highlight ? 'col-span-2 border-cyan-500/30 bg-cyan-500/10' : (style?.card ?? 'border-slate-700 bg-slate-950/50')
              } ${selected ? 'ring-2 ring-white/70' : ''}`}
            >
              <p className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {style && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />}
                {card.label}
              </p>
              {card.key === 'total' ? (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <div>
                    {loading || !headcountReady ? (
                      <p className="text-2xl font-black tabular-nums text-cyan-200">—</p>
                    ) : (
                      <RoleCountHover
                        value={plannedTotal}
                        byRole={plannedByRole}
                        labelFor={role => t(`jobRole.${role}`)}
                        className="text-2xl font-black tabular-nums text-cyan-200"
                      />
                    )}
                    <p className="text-[10px] font-bold text-slate-400">{t('attendance.today.summary.planned')}</p>
                  </div>
                  <div>
                    {loading ? (
                      <p className="text-2xl font-black tabular-nums text-slate-100">—</p>
                    ) : (
                      <RoleCountHover
                        value={currentTotal}
                        byRole={currentByRole}
                        labelFor={role => t(`jobRole.${role}`)}
                        className="text-2xl font-black tabular-nums text-slate-100"
                      />
                    )}
                    <p className="text-[10px] font-bold text-slate-400">{t('attendance.today.summary.current')}</p>
                  </div>
                </div>
              ) : (
                <p className={`mt-1 text-2xl font-black tabular-nums ${style?.value ?? 'text-slate-100'}`}>
                  {loading ? '—' : card.value}
                </p>
              )}
            </button>
          )
        })}
      </div>
      {!loading && headcountReady && (
        <p className="mt-3 text-xs font-bold text-cyan-200/90">
          {t('attendance.today.summary.efficiency', {
            pct: efficiency == null ? '—' : `${efficiency}%`
          })}
        </p>
      )}
      {!loading && counts.total > 0 && (
        <p className="mt-1 text-xs text-slate-500">
          {t('attendance.today.summary.footnote', {
            onSite: counts.onSite,
            away: counts.away,
            total: counts.total
          })}
        </p>
      )}

      <Modal
        open={openCard != null && !loading}
        title={openCard?.label ?? ''}
        subtitle={t('attendance.today.summary.detailHint')}
        onClose={() => setOpenKey(null)}
        maxWidthClass="max-w-xl"
      >
        <div className="grid grid-cols-2 gap-3">
          {ATTENDANCE_AREA_KEYS.map(area => (
            <div key={area} className="rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-center">
              <p className="text-xs font-bold text-slate-400">{t(`attendance.today.summary.areas.${area}`)}</p>
              <p className="mt-1 text-3xl font-black tabular-nums text-white">{areaCounts[area]}</p>
            </div>
          ))}
          {areaCounts.other > 0 && (
            <div className="col-span-2 rounded-xl border border-slate-700 bg-slate-950/40 px-4 py-3 text-center">
              <p className="text-xs font-bold text-slate-400">{t('attendance.today.summary.other')}</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-slate-200">{areaCounts.other}</p>
            </div>
          )}
        </div>
      </Modal>
    </section>
  )
}
