import { useMemo } from 'react'
import { localTodayIso } from '../Utils/planningDailyTracking'
import { oeeWorkedDays, summarizeOee } from '../Utils/oee'
import { useWorkDaysData } from './useWorkDaysData'

export function useAssemblyOee() {
  const data = useWorkDaysData(undefined, 'summary')
  const today = localTodayIso()
  const days = useMemo(
    () => oeeWorkedDays(data.displayRows, data.lineJph, today),
    [data.displayRows, data.lineJph, today]
  )
  const month = useMemo(() => summarizeOee(days.map(item => item.factors), data.lineJph), [data.lineJph, days])
  return { loading: data.loading, error: data.error, lineJph: data.lineJph, days, month }
}
