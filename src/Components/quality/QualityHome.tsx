import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { useNavigation } from '../../Context/NavigationContext'
import { useCanViewPage } from '../../hooks/useCanViewPage'
import { pagePermForProduction } from '../../config/pageAccess'
import { QualityStatPill } from './QualityStatPill'
import { loadSharedFollowUp, loadSharedFollowUpSettings } from '../../services/qualityFollowUpService'
import { getQualityNotes } from '../../services/qualityNotesService'
import { getInternalQualityIssues } from '../../services/internalQualityService'
import { readFollowUpSettings } from './followUpSettingsStore'
import { loadFollowUpActions, loadFollowUpCases } from '../../Utils/qualityFollowUpActions'
import { indexFollowUpRows, type FollowUpViewContext } from '../../Utils/qualityFollowUpView'
import { localTodayIso } from '../../Utils/planningDailyTracking'

type Counts = { sheet: number | null; notes: number | null; internal: number | null }

export function QualityHome() {
  const { t } = useLang()
  const { navigate } = useNavigation()
  const { canViewTab, canViewPage, loading: accessLoading } = useCanViewPage()
  const [counts, setCounts] = useState<Counts>({ sheet: null, notes: null, internal: null })

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const next: Counts = { sheet: null, notes: null, internal: null }
      try {
        const [shared, settings] = await Promise.all([loadSharedFollowUp(), loadSharedFollowUpSettings().catch(() => null)])
        const saved = settings ?? readFollowUpSettings()
        const ctx: FollowUpViewContext = {
          actions: shared?.actions ?? {},
          exitDays: [],
          exitReady: false,
          models: [],
          pageTarget: saved.target,
          modelTargets: saved.modelTargets,
          rejectedLimit: saved.rejectedLimit,
          rejectedScope: saved.rejectedScope,
          today: localTodayIso()
        }
        const rows = shared?.rows ?? loadFollowUpCases()
        const actions = shared?.actions ?? loadFollowUpActions()
        next.sheet = indexFollowUpRows(rows, { ...ctx, actions }).filter(item => item.view.status.kind !== 'closed').length
      } catch {
        next.sheet = null
      }
      try {
        const notes = await getQualityNotes()
        next.notes = notes.filter(row => row.status !== 'closed').length
      } catch {
        next.notes = null
      }
      try {
        const issues = await getInternalQualityIssues()
        next.internal = issues.filter(row => row.status !== 'closed').length
      } catch {
        next.internal = null
      }
      if (!cancelled) setCounts(next)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const showSheet = accessLoading || canViewTab('quality_notes', 'followUp')
  const showNotes = accessLoading || canViewTab('quality_notes', 'record') || canViewTab('quality_notes', 'study')
  const showInternal = accessLoading || canViewPage(pagePermForProduction('internalQuality'))

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-black text-white">{t('qualityNotes.homeTitle')}</h2>
        <p className="mt-1 text-sm text-slate-400">{t('qualityNotes.homeHint')}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {showSheet && (
          <button type="button" onClick={() => navigate({ qualityTab: 'followUp' })} className="text-start">
            <QualityStatPill label={t('qualityNotes.tabs.followUp')} value={counts.sheet == null ? '—' : String(counts.sheet)} tone="amber" />
            <p className="mt-1 text-xs text-slate-500">{t('qualityNotes.homeOpen')}</p>
          </button>
        )}
        {showNotes && (
          <button
            type="button"
            onClick={() => navigate({ qualityTab: canViewTab('quality_notes', 'record') ? 'record' : 'study' })}
            className="text-start"
          >
            <QualityStatPill label={t('qualityNotes.title')} value={counts.notes == null ? '—' : String(counts.notes)} tone="sky" />
            <p className="mt-1 text-xs text-slate-500">{t('qualityNotes.homeOpen')}</p>
          </button>
        )}
        {showInternal && (
          <button
            type="button"
            onClick={() =>
              navigate({
                department: 'production',
                productionArea: 'internalQuality',
                productionPage: 'internalQuality',
                showProfile: false,
                showGlobalHome: false
              })
            }
            className="text-start"
          >
            <QualityStatPill
              label={t('departments.productionArea.internalQuality')}
              value={counts.internal == null ? '—' : String(counts.internal)}
              tone="violet"
            />
            <p className="mt-1 text-xs text-slate-500">{t('qualityNotes.homeOpen')}</p>
          </button>
        )}
      </div>
    </section>
  )
}
