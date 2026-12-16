import { useEffect } from 'react'
import { SetupRequired } from '../../Components/SetupRequired'
import { QualityFollowUpTab } from '../../Components/quality/QualityFollowUpTab'
import { QualityHome } from '../../Components/quality/QualityHome'
import { QualityNotesRecordTab } from '../../Components/quality/QualityNotesRecordTab'
import { QualityNotesStudyTab } from '../../Components/quality/QualityNotesStudyTab'
import { useQualityNotesPage } from '../../hooks/useQualityNotesPage'
import { useCanViewPage } from '../../hooks/useCanViewPage'
import { useNavigation } from '../../Context/NavigationContext'
import type { QualityTab } from '../../Types/navigation'

const QUALITY_TABS: QualityTab[] = ['followUp', 'record', 'study']

export function QualityPage() {
  const { qualityTab: tab, navigate } = useNavigation()
  const { canViewTab, canViewPage, loading: accessLoading } = useCanViewPage()
  const page = useQualityNotesPage()
  const canSeeQuality =
    accessLoading ||
    canViewPage('quality_notes') ||
    QUALITY_TABS.some(key => canViewTab('quality_notes', key))
  const tabAllowed = (key: QualityTab) => (key === 'home' ? canSeeQuality : accessLoading || canViewTab('quality_notes', key))

  useEffect(() => {
    if (accessLoading || tab === 'home' || canViewTab('quality_notes', tab)) return
    const next = QUALITY_TABS.find(key => canViewTab('quality_notes', key))
    if (next) navigate({ qualityTab: next })
  }, [accessLoading, canViewTab, navigate, tab])

  if (!tabAllowed(tab)) return null
  if (tab === 'home') return <QualityHome />
  if (tab === 'followUp') return <QualityFollowUpTab />
  if (page.setupRequired) return <SetupRequired detail={page.error} />

  return (
    <section className="space-y-4">
      {page.error && !page.setupRequired && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{page.error}</div>
      )}
      {page.success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {page.success}
        </div>
      )}

      {tab === 'record' && (
        <QualityNotesRecordTab
          items={page.displayItems}
          loading={page.loading}
          stations={page.stations}
          models={page.models}
          categories={page.categories}
          onCategoriesChange={page.setCategories}
          onAdd={page.handleAdd}
          onUpdate={page.handleUpdate}
          onDelete={page.handleDelete}
          onStatusChange={page.handleStatusChange}
        />
      )}
      {tab === 'study' && (
        <QualityNotesStudyTab
          items={page.displayItems}
          loading={page.loading}
          categories={page.categories}
          employees={page.employees}
          linkedMissions={page.linkedMissions}
          assignBusy={page.assignBusy}
          onStudy={page.handleStudy}
          onAssignMission={page.handleAssignMission}
        />
      )}
    </section>
  )
}
