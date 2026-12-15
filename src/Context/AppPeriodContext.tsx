import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  currentYm,
  loadStoredPeriod,
  periodFromMonth,
  periodFromRange,
  savePeriod,
  shiftYm,
  type AppPeriod
} from '../Utils/appPeriod'

type AppPeriodApi = AppPeriod & {
  shiftMonth: (delta: number) => void
  setYearMonth: (year: number, month: number) => void
  setRange: (from: string, to: string) => void
  resetToCurrentMonth: () => void
}

const AppPeriodContext = createContext<AppPeriodApi | null>(null)

export function AppPeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<AppPeriod>(() => loadStoredPeriod())

  useEffect(() => {
    savePeriod(period)
  }, [period])

  const api = useMemo<AppPeriodApi>(
    () => ({
      ...period,
      shiftMonth(delta) {
        setPeriod(current => {
          const next = shiftYm(current.year, current.month, delta)
          return periodFromMonth(next.year, next.month)
        })
      },
      setYearMonth(year, month) {
        if (!year || month < 1 || month > 12) return
        setPeriod(periodFromMonth(year, month))
      },
      setRange(from, to) {
        const next = periodFromRange(from, to)
        if (next) setPeriod(next)
      },
      resetToCurrentMonth() {
        const now = currentYm()
        setPeriod(periodFromMonth(now.year, now.month))
      }
    }),
    [period]
  )

  return <AppPeriodContext.Provider value={api}>{children}</AppPeriodContext.Provider>
}

export function useAppPeriod(): AppPeriodApi {
  const ctx = useContext(AppPeriodContext)
  if (!ctx) throw new Error('useAppPeriod must be used inside AppPeriodProvider')
  return ctx
}
