import { useEffect, useState } from 'react'
import { getAttendanceHeadcounts } from '../services/attendanceHeadcountService'
import { getAttendanceDaysForDate, localTodayIso } from '../services/attendanceService'
import { getEmployees } from '../services/employeesService'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { getMissingParts } from '../services/missingPartsService'
import { getProductionPlanDayType } from '../services/productionPlanWorkDayDailyService'
import type { ProductionArea } from '../Types/navigation'
import { assemblyWorkforceDenominator, resolveHeadcountDenominator } from '../Utils/attendanceHeadcount'
import { todayReportGroup } from '../Utils/todayAttendanceReport'
import {
  attendanceByProductionArea,
  openShortagesByProductionArea,
  workforceIdsForArea,
  type AreaAttendanceCount
} from '../Utils/productionAreaCounts'

export function useProductionAreaCounts(refreshKey = 0) {
  const [attendance, setAttendance] = useState<Record<ProductionArea, AreaAttendanceCount | null> | null>(null)
  const [openShortages, setOpenShortages] = useState<Record<ProductionArea, number | null> | null>(null)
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
      getMissingParts(),
      getAttendanceHeadcounts()
    ])
    .then(([employees, orgUnits, days, planDayType, parts, planned]) => {
        if (cancelled) return
        const counts = attendanceByProductionArea(
          employees,
          orgUnits,
          days.map(record => ({
            employeeId: record.employeeId,
            workDate: record.workDate,
            status: record.status
          })),
          today,
          planDayType
        )
        const activeEmployees = employees.filter(employee => employee.isActive)
        const peopleIn = (ids: string[]) => {
          const idSet = new Set(ids)
          return activeEmployees.filter(employee => idSet.has(employee.id))
        }
        if (counts.body) {
          const ids = workforceIdsForArea(employees, orgUnits, 'body') ?? []
          counts.body.workforce = resolveHeadcountDenominator(peopleIn(ids), activeEmployees, orgUnits, planned, planned.body)
        }
        if (counts.paint) {
          const ids = workforceIdsForArea(employees, orgUnits, 'paint') ?? []
          counts.paint.workforce = resolveHeadcountDenominator(peopleIn(ids), activeEmployees, orgUnits, planned, planned.paint)
        }
        if (counts.dm) {
          const ids = workforceIdsForArea(employees, orgUnits, 'dm') ?? []
          counts.dm.workforce = resolveHeadcountDenominator(peopleIn(ids), activeEmployees, orgUnits, planned, planned.dm)
        }
        if (counts.assembly) {
          const assemblyIds = workforceIdsForArea(employees, orgUnits, 'assembly') ?? []
          counts.assembly.workforce = assemblyWorkforceDenominator(
            peopleIn(assemblyIds).map(employee => ({
              id: employee.id,
              factoryOrgUnitId: employee.factoryOrgUnitId,
              group: todayReportGroup(employee)
            })),
            activeEmployees,
            orgUnits,
            planned
          )
        }
        setAttendance(counts)
        setOpenShortages(openShortagesByProductionArea(parts, orgUnits))
      })
      .catch(() => {
        if (!cancelled) {
          setAttendance(null)
          setOpenShortages(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  return { attendance, openShortages, loading }
}
