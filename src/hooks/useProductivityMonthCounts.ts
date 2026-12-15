import { useEffect, useState } from 'react'
import { useAppPeriod } from '../Context/AppPeriodContext'
import { dateInPeriod, monthsInPeriod } from '../Utils/appPeriod'
import { localTodayIso } from '../Utils/planningDailyTracking'
import { buildMonthWorkDayRows } from '../Utils/productionPlanWorkDayDaily'
import { monthLineEfficiencies } from '../Utils/productivityEfficiency'
import { getEntryProductivityMonth } from '../services/entryProductivityService'
import { getExitProductivityMonth } from '../services/exitProductivityService'
import { getProductionPlanWorkDaysMonth, sumProductivityByDate } from '../services/productionPlanWorkDayDailyService'
import { getProductionPlanWorkDays } from '../services/productionPlanWorkDaysService'
import type { ProductionArea } from '../Types/navigation'

export function useProductivityMonthCounts(refreshKey = 0, area: ProductionArea = 'assembly') {
  const period = useAppPeriod()
  const year = period.year
  const month = period.month
  const [entryVehicles, setEntryVehicles] = useState(0)
  const [exitVehicles, setExitVehicles] = useState(0)
  const [entryEfficiency, setEntryEfficiency] = useState<number | null>(null)
  const [exitEfficiency, setExitEfficiency] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    const months = monthsInPeriod(period)
    void Promise.all([
      Promise.all(months.map(item => getEntryProductivityMonth(item.year, item.month, area))),
      Promise.all(months.map(item => getExitProductivityMonth(item.year, item.month, area))),
      getProductionPlanWorkDaysMonth(year, month).catch(() => []),
      getProductionPlanWorkDays(year, month).catch(() => null)
    ])
      .then(([entryLists, exitLists, workDayRows, workConfig]) => {
        if (cancelled) return

        const entryScoped = entryLists.flat().filter(row => dateInPeriod(row.workDate, period))
        const exitScoped = exitLists.flat().filter(row => dateInPeriod(row.workDate, period))
        setEntryVehicles(entryScoped.reduce((sum, row) => sum + row.quantity, 0))
        setExitVehicles(exitScoped.reduce((sum, row) => sum + row.quantity, 0))

        const lineJph = workConfig?.lineJph ?? 0
        const calendar = buildMonthWorkDayRows(year, month, workDayRows)
        const entryByDate = sumProductivityByDate(entryScoped)
        const exitByDate = sumProductivityByDate(exitScoped)
        const efficiencies = monthLineEfficiencies(calendar, lineJph, entryByDate, exitByDate, year, month, localTodayIso())
        setEntryEfficiency(efficiencies.entry)
        setExitEfficiency(efficiencies.exit)
      })
      .catch(() => {
        if (!cancelled) {
          setEntryVehicles(0)
          setExitVehicles(0)
          setEntryEfficiency(null)
          setExitEfficiency(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, area, year, month, period])

  return { entryVehicles, exitVehicles, entryEfficiency, exitEfficiency, loading }
}
