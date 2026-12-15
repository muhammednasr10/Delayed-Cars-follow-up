import { useCallback, useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { useAppPeriod } from '../Context/AppPeriodContext'
import { dateInPeriod, monthsInPeriod } from '../Utils/appPeriod'
import { useLang } from '../i18n/LanguageContext'
import { getStationManpowerHistory } from '../services/stationManpowerDailyService'
import type { StationManpowerHistoryEntry } from '../Types/stationManpowerDaily'

export function StationManpowerHistoryTab() {
  const { t } = useLang()
  const period = useAppPeriod()
  const [rows, setRows] = useState<StationManpowerHistoryEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const lists = await Promise.all(monthsInPeriod(period).map(item => getStationManpowerHistory(item.year, item.month)))
      setRows(lists.flat().filter(row => dateInPeriod(row.workDate, period)))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'))
    } finally {
      setLoading(false)
    }
  }, [period, t])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/15 p-3 text-violet-300">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white">{t('manpower.history.title')}</h3>
            <p className="text-sm text-slate-400">{t('manpower.history.subtitle')}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full min-w-[800px] text-start">
          <thead className="bg-slate-950/90">
            <tr>
              <th className="table-cell text-xs font-black uppercase text-slate-400">
                {t('manpower.history.cols.date')}
              </th>
              <th className="table-cell text-xs font-black uppercase text-slate-400">
                {t('manpower.daily.cols.number')}
              </th>
              <th className="table-cell text-xs font-black uppercase text-slate-400">
                {t('manpower.daily.cols.name')}
              </th>
              <th className="table-cell text-xs font-black uppercase text-violet-300">
                {t('manpower.history.cols.employee')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading && (
              <tr>
                <td colSpan={4} className="table-cell p-8 text-center text-slate-500">
                  {t('common.loading')}
                </td>
              </tr>
            )}
            {!loading &&
              rows.map(row => (
                <tr key={row.id} className="bg-slate-900/30 hover:bg-slate-800/40">
                  <td className="table-cell font-mono text-slate-300" dir="ltr">
                    {row.workDate}
                  </td>
                  <td className="table-cell font-mono font-bold text-white" dir="ltr">
                    {row.stationNumber}
                  </td>
                  <td className="table-cell font-bold text-slate-100">{row.stationName}</td>
                  <td className="table-cell">
                    <span className="font-bold text-violet-200">{row.employeeName}</span>
                    <span className="ms-2 font-mono text-xs text-slate-500" dir="ltr">
                      {row.employeeCode}
                    </span>
                  </td>
                </tr>
              ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={4} className="table-cell p-8 text-center text-slate-500">
                  {t('common.noData')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
