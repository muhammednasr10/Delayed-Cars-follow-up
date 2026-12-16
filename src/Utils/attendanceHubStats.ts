import type { AttendanceDayStatus } from '../Types/attendance'
import type { JobRole } from '../Types/enums'
import type { PlanDayType } from '../Types/productionPlanWorkDayDaily'
import { peopleOnDuty } from '../services/attendanceService'
import {
  jobRoleCounts,
  managementHeadcountByRole,
  type AttendanceHeadcountMap,
  type HeadcountPerson
} from './attendanceHeadcount'

export type TodayAttendanceStatusCounts = Record<
  Extract<AttendanceDayStatus, 'vacation' | 'sick' | 'absent' | 'permission' | 'late'>,
  number
>

export const EMPTY_TODAY_STATUS_COUNTS: TodayAttendanceStatusCounts = {
  vacation: 0,
  sick: 0,
  absent: 0,
  permission: 0,
  late: 0
}

export type AttendanceRoleCount = { role: JobRole; count: number }

type AttendanceHubInput = {
  loading: boolean
  efficiency: number | null
  efficiencyLabel?: string
  efficiencyHint?: string
  presentTodayCount: number
  workforceCount: number
  currentWorkforceCount: number
  presentByRole: AttendanceRoleCount[]
  currentByRole: AttendanceRoleCount[]
  plannedByRole: AttendanceRoleCount[]
  statusCounts: TodayAttendanceStatusCounts
}

type Translate = (key: string) => string

export function attendanceRoleSnapshot(
  people: (HeadcountPerson & { jobRole: JobRole })[],
  allActive: HeadcountPerson[],
  units: { id: string; parentId: string | null }[],
  planned: AttendanceHeadcountMap,
  dayRecords: { employeeId: string; workDate: string; status: AttendanceDayStatus }[],
  today: string,
  planDayType: PlanDayType | null
) {
  const onDuty = peopleOnDuty(people, dayRecords, today, planDayType)
  return {
    presentCount: onDuty.length,
    currentCount: people.length,
    presentByRole: jobRoleCounts(onDuty),
    currentByRole: jobRoleCounts(people),
    plannedByRole: managementHeadcountByRole(people, allActive, units, planned)
  }
}

function roleBreakdown(t: Translate, rows: AttendanceRoleCount[]) {
  return rows.map(row => ({ label: t(`jobRole.${row.role}`), count: row.count }))
}

export function buildAttendanceHubStats(t: Translate, data: AttendanceHubInput) {
  const { loading, efficiency, presentTodayCount, workforceCount, currentWorkforceCount, statusCounts } = data
  const count = (n: number) => (loading ? '…' : String(n))
  const dash = loading ? '…' : '—'

  return [
    {
      label: t('home.attendanceTodayCount'),
      value: dash,
      parts: [
        {
          label: t('home.attendancePresentCount'),
          value: count(presentTodayCount),
          breakdown: roleBreakdown(t, data.presentByRole)
        },
        {
          label: t('home.attendanceCurrentWorkforce'),
          value: count(currentWorkforceCount),
          breakdown: roleBreakdown(t, data.currentByRole)
        },
        {
          label: t('home.attendancePlannedWorkforce'),
          value: loading ? '…' : workforceCount > 0 ? String(workforceCount) : '—',
          breakdown: roleBreakdown(t, data.plannedByRole)
        }
      ]
    },
    {
      label: data.efficiencyLabel ?? t('home.attendanceEfficiency'),
      value: loading ? '…' : efficiency == null ? '—' : `${efficiency}%`,
      hint: loading || efficiency == null ? undefined : data.efficiencyHint
    },
    { label: t('attendance.status.vacation'), value: count(statusCounts.vacation) },
    { label: t('attendance.status.sick'), value: count(statusCounts.sick) },
    { label: t('attendance.status.absent'), value: count(statusCounts.absent) },
    { label: t('attendance.status.permission'), value: count(statusCounts.permission) },
    { label: t('attendance.status.late'), value: count(statusCounts.late) }
  ]
}
