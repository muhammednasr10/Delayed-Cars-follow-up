import { useEffect, useState } from 'react'
import { profileIsAdmin, useAuth } from '../Context/AuthContext'
import {
  countPresentToday,
  countTodayAttendanceByStatus,
  getAttendanceDaysForDate,
  localTodayIso
} from '../services/attendanceService'
import { EMPTY_TODAY_STATUS_COUNTS, type TodayAttendanceStatusCounts } from '../Utils/attendanceHubStats'
import { getProductionPlanDayType } from '../services/productionPlanWorkDayDailyService'
import { getAttendanceHeadcounts } from '../services/attendanceHeadcountService'
import { getEmployees } from '../services/employeesService'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { attendanceEfficiencyPct, plannedRoleDenominator, resolveHeadcountDenominator } from '../Utils/attendanceHeadcount'
import { filterAssemblyWorkforce } from '../Utils/assemblyWorkforce'
import { filterAssemblyWorkforceForViewer } from '../Utils/assemblySupervisorScope'

export function useTodayAttendanceEfficiency(refreshKey = 0) {
  const { profile, hasRole } = useAuth()
  const viewerEmployeeId = profile?.employee_id ?? null
  const seesAll = profileIsAdmin(profile) || hasRole('admin', 'production')
  const [efficiency, setEfficiency] = useState<number | null>(null)
  const [presentTodayCount, setPresentTodayCount] = useState(0)
  const [workforceCount, setWorkforceCount] = useState(0)
  const [statusCounts, setStatusCounts] = useState<TodayAttendanceStatusCounts>(EMPTY_TODAY_STATUS_COUNTS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const today = localTodayIso()

    setLoading(true)
    void Promise.all([
      getEmployees(),
      getFactoryOrgUnits({ includeInactive: true }),
      getAttendanceDaysForDate(today),
      getProductionPlanDayType(today),
      getAttendanceHeadcounts()
    ])
      .then(([employees, orgUnits, days, planDayType, planned]) => {
        if (cancelled) return
        const assemblyEmployees = filterAssemblyWorkforceForViewer(
          filterAssemblyWorkforce(employees, orgUnits).filter(e => e.isActive),
          viewerEmployeeId,
          seesAll
        )
        const activeIds = assemblyEmployees.map(e => e.id)
        const activeIdSet = new Set(activeIds)
        const assemblyDays = days.filter(d => activeIdSet.has(d.employeeId))
        const dayRecords = assemblyDays.map(record => ({
          employeeId: record.employeeId,
          workDate: record.workDate,
          status: record.status
        }))
        const present = countPresentToday(activeIds, dayRecords, today, planDayType)
        const activeEmployees = employees.filter(employee => employee.isActive)
        const denominator = resolveHeadcountDenominator(
          assemblyEmployees.map(employee => ({
            id: employee.id,
            factoryOrgUnitId: employee.factoryOrgUnitId
          })),
          activeEmployees,
          orgUnits,
          planned
        )
        const people = assemblyEmployees.map(employee => ({
          id: employee.id,
          factoryOrgUnitId: employee.factoryOrgUnitId
        }))
        const technicianPlan = plannedRoleDenominator(people, activeEmployees, orgUnits, planned, 'technician')
        const technicians =
          technicianPlan > 0 ? technicianPlan : assemblyEmployees.filter(employee => employee.jobRole === 'technician').length
        setEfficiency(attendanceEfficiencyPct(present, technicians))
        setPresentTodayCount(present)
        setWorkforceCount(denominator)
        setStatusCounts(countTodayAttendanceByStatus(activeIds, dayRecords, today))
      })
      .catch(() => {
        if (!cancelled) {
          setEfficiency(null)
          setPresentTodayCount(0)
          setWorkforceCount(0)
          setStatusCounts(EMPTY_TODAY_STATUS_COUNTS)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, viewerEmployeeId, seesAll])

  return { efficiency, presentTodayCount, workforceCount, statusCounts, loading }
}
