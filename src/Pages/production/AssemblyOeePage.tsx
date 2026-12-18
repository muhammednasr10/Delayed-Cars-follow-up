import { Gauge } from 'lucide-react'
import { OeeDaysTable } from '../../Components/production/OeeDaysTable'
import { OeeSummaryCards } from '../../Components/production/OeeSummaryCards'
import { useAssemblyOee } from '../../hooks/useAssemblyOee'
import { useLang } from '../../i18n/LanguageContext'

export function AssemblyOeePage() {
  const { t } = useLang()
  const { loading, error, lineJph, days, month } = useAssemblyOee()

  return (
    <section className="card-industrial space-y-4 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-cyan-500/15 p-3 text-cyan-300">
          <Gauge className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-black text-slate-100">OEE</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">{t('hub.assembly.oeeSubtitle')}</p>
        </div>
      </div>
      {loading ? (
        <p className="text-sm text-slate-500">{t('common.loading')}</p>
      ) : error ? (
        <p className="text-sm font-bold text-rose-300">{error}</p>
      ) : (
        <>
          {lineJph <= 0 && <p className="text-sm font-bold text-amber-200">{t('hub.assembly.oeeNoJph')}</p>}
          <OeeSummaryCards month={month} />
          {days.length === 0 ? <p className="text-sm text-slate-500">{t('hub.assembly.oeeEmpty')}</p> : <OeeDaysTable days={days} />}
          <p className="text-xs text-slate-500">{t('hub.assembly.oeePendingToday')}</p>
        </>
      )}
    </section>
  )
}
