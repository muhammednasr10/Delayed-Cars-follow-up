import { SummaryPill } from './PlanStatCards'
import { useLang } from '../../i18n/LanguageContext'
import { formatOeePercent, type OeeFactors } from '../../Utils/oee'
import { oeePercentTone } from './oeeDisplay'

export function OeeSummaryCards({ month }: { month: OeeFactors }) {
  const { t } = useLang()
  return (
    <div className="grid gap-2 sm:grid-cols-4">
      <SummaryPill label="OEE" value={formatOeePercent(month.oee)} tone={oeePercentTone(month.oee)} />
      <SummaryPill label={t('hub.assembly.oeeAvailability')} value={formatOeePercent(month.availability)} tone="cyan" />
      <SummaryPill label={t('hub.assembly.oeePerformance')} value={formatOeePercent(month.performance)} tone="violet" />
      <SummaryPill label={t('hub.assembly.oeeQuality')} value={formatOeePercent(month.quality)} tone="emerald" />
    </div>
  )
}
