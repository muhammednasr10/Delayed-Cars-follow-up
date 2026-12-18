import { useLang } from '../../i18n/LanguageContext'
import { formatOeePercent, type OeeFactors } from '../../Utils/oee'
import { formatDayLabel } from '../../Utils/workDayLabels'
import { oeePercentClass } from './oeeDisplay'

type Day = { row: { workDate: string }; factors: OeeFactors }

export function OeeDaysTable({ days }: { days: Day[] }) {
  const { t, lang } = useLang()
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800">
      <table className="w-full min-w-[40rem] text-center text-sm">
        <thead className="bg-slate-950/90">
          <tr>
            <th className="px-3 py-2 text-xs font-black text-slate-400">{t('productionOrders.workDaysTab.cols.date')}</th>
            <th className="px-3 py-2 text-xs font-black text-cyan-200">{t('hub.assembly.oeeAvailability')}</th>
            <th className="px-3 py-2 text-xs font-black text-violet-200">{t('hub.assembly.oeePerformance')}</th>
            <th className="px-3 py-2 text-xs font-black text-emerald-200">{t('hub.assembly.oeeQuality')}</th>
            <th className="px-3 py-2 text-xs font-black text-slate-200">OEE</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {days.map(item => (
            <tr key={item.row.workDate} className="bg-slate-900/30">
              <td className="px-3 py-2 font-bold text-slate-100">{formatDayLabel(item.row.workDate, lang)}</td>
              <td
                className={`px-3 py-2 ${oeePercentClass(item.factors.availability)}`}
                title={`${item.factors.plannedHours} h − ${Math.round(item.factors.stopHours * 60)} min`}
              >
                {formatOeePercent(item.factors.availability)}
              </td>
              <td className={`px-3 py-2 ${oeePercentClass(item.factors.performance)}`} title={`${item.factors.exit}`}>
                {formatOeePercent(item.factors.performance)}
              </td>
              <td
                className={`px-3 py-2 ${oeePercentClass(item.factors.quality)}`}
                title={`${item.factors.good} / ${item.factors.exit}`}
              >
                {formatOeePercent(item.factors.quality)}
              </td>
              <td className={`px-3 py-2 ${oeePercentClass(item.factors.oee)}`}>{formatOeePercent(item.factors.oee)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
