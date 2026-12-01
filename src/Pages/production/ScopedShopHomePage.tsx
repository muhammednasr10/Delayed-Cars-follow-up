import { useState } from 'react'
import { DepartmentHub } from '../../Components/DepartmentHub'
import { ReportMissingPartModal } from '../../Components/ReportMissingPartModal'
import { useScopedShopHubSections } from '../../hooks/useScopedShopHubSections'
import { useLang } from '../../i18n/LanguageContext'

type Props = {
  orgUnitId: string | null
  title: string
}

/** رئيسية قسم منفصل عن التجميع: الحضور والنواقص والإنتاجية تخص الوحدة دي بس. */
export function ScopedShopHomePage({ orgUnitId, title }: Props) {
  const { t } = useLang()
  const [refreshKey, setRefreshKey] = useState(0)
  const { sections, reportOpen, setReportOpen } = useScopedShopHubSections(orgUnitId, refreshKey)

  return (
    <section className="space-y-6">
      <DepartmentHub title={title} subtitle={t('hub.externalRepair.subtitle')} sections={sections} />
      <ReportMissingPartModal
        open={reportOpen}
        orgUnitId={orgUnitId}
        onClose={() => setReportOpen(false)}
        onReported={() => setRefreshKey(key => key + 1)}
      />
    </section>
  )
}
