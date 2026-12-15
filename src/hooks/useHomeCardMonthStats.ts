import { useEffect, useState } from 'react'
import { useAppPeriod } from '../Context/AppPeriodContext'
import { dateInPeriod } from '../Utils/appPeriod'
import { getDamagedParts } from '../services/damagedPartsService'
import { getModelPlanTargets } from '../services/modelProductionPlanService'
import { getProductionOrders } from '../services/productionOrdersService'
import { getProductionPlanWorkDays } from '../services/productionPlanWorkDaysService'
import { getScratches } from '../services/scratchesService'
import { orderBelongsToPlanMonth } from '../Utils/planOrdersCoverage'

function inWindow(iso: string | null | undefined, from: string, to: string): boolean {
  if (!iso) return false
  return dateInPeriod(iso.slice(0, 10), { from, to })
}

export function useHomeCardMonthStats(refreshKey = 0) {
  const period = useAppPeriod()
  const [plannedVehicles, setPlannedVehicles] = useState(0)
  const [workHours, setWorkHours] = useState(0)
  const [ordersWorked, setOrdersWorked] = useState(0)
  const [ordersCount, setOrdersCount] = useState(0)
  const [damagedQty, setDamagedQty] = useState(0)
  const [damagedCost, setDamagedCost] = useState<number | null>(null)
  const [scratchesCount, setScratchesCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const { year, month, from, to } = period
    setLoading(true)

    void Promise.all([
      getModelPlanTargets(year, month).catch(() => []),
      getProductionPlanWorkDays(year, month).catch(() => null),
      getProductionOrders().catch(() => []),
      getDamagedParts().catch(() => []),
      getScratches().catch(() => [])
    ])
      .then(([modelTargets, workDays, orders, damaged, scratches]) => {
        if (cancelled) return

        setPlannedVehicles(modelTargets.reduce((s, row) => s + (row.targetQty || 0), 0))
        setWorkHours(workDays?.availableHours ?? 0)

        const worked = orders.filter(order => {
          if (order.status === 'cancelled' || order.status === 'planned') return false
          if (order.status === 'in_progress' || order.status === 'on_hold') return true
          if (order.status === 'completed') {
            return (
              inWindow(order.updatedAt, from, to) ||
              inWindow(order.createdAt, from, to) ||
              inWindow(order.plannedEnd, from, to) ||
              inWindow(order.plannedStart, from, to)
            )
          }
          return false
        }).length
        setOrdersWorked(worked)
        setOrdersCount(orders.filter(order => orderBelongsToPlanMonth(order, year, month)).length)

        let qty = 0
        let cost = 0
        let hasCost = false
        for (const row of damaged) {
          if (!inWindow(row.reportedAt, from, to) && !inWindow(row.createdAt, from, to)) continue
          qty += row.quantity || 0
          if (row.unitCost != null && Number.isFinite(row.unitCost)) {
            hasCost = true
            cost += (row.quantity || 0) * row.unitCost
          }
        }
        setDamagedQty(qty)
        setDamagedCost(hasCost ? cost : null)

        setScratchesCount(scratches.filter(row => inWindow(row.recordedAt, from, to)).length)
      })
      .catch(() => {
        if (cancelled) return
        setPlannedVehicles(0)
        setWorkHours(0)
        setOrdersWorked(0)
        setOrdersCount(0)
        setDamagedQty(0)
        setDamagedCost(null)
        setScratchesCount(0)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [refreshKey, period])

  return {
    plannedVehicles,
    workHours,
    ordersWorked,
    ordersCount,
    damagedQty,
    damagedCost,
    scratchesCount,
    loading,
    monthStart: period.from,
    monthEnd: period.to
  }
}
