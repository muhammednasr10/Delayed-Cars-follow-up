import { Plus, RefreshCw, Settings2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { FilterMultiSelect } from '../FilterMultiSelect'
import type { FollowUpCountedOption, FollowUpStatKey } from '../../Utils/qualityFollowUpView'
import { QualityFollowUpRanks } from './QualityFollowUpRanks'
import { QualityStatPill } from './QualityStatPill'

type Rank = { label: string; rejected: number }

type Props = {
  defects: Rank[]
  stations: Rank[]
  stats: Record<FollowUpStatKey, number>
  statFilter: FollowUpStatKey | null
  onStat: (key: FollowUpStatKey) => void
  query: string
  onQuery: (value: string) => void
  pageTarget: number | null
  shareError: string
  loading: boolean
  onOpenSettings: () => void
  onRefresh: () => void
  onAdd: () => void
  modelOptions: FollowUpCountedOption[]
  statusOptions: FollowUpCountedOption[]
  classOptions: FollowUpCountedOption[]
  stationOptions: FollowUpCountedOption[]
  modelFilter: string[]
  statusFilter: string[]
  classFilter: string[]
  stationFilter: string[]
  onModel: (value: string[]) => void
  onStatus: (value: string[]) => void
  onClass: (value: string[]) => void
  onStation: (value: string[]) => void
}

export function QualityFollowUpBoard(props: Props) {
  const { t } = useLang()
  const filterProps = {
    clearLabel: t('org.filters.clear'),
    searchPlaceholder: t('permissions.filterListSearch'),
    checkboxBesideCount: true as const
  }

  return (
    <>
      <QualityFollowUpRanks defects={props.defects} stations={props.stations} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QualityStatPill
          label={t('qualityNotes.followUp.stats.open')}
          value={String(props.stats.open)}
          tone="amber"
          active={props.statFilter === 'open'}
          onClick={() => props.onStat('open')}
        />
        <QualityStatPill
          label={t('qualityNotes.followUp.stats.rejected')}
          value={String(props.stats.rejected)}
          tone="red"
          active={props.statFilter === 'rejected'}
          onClick={() => props.onStat('rejected')}
        />
        <QualityStatPill
          label={t('qualityNotes.followUp.stats.study')}
          value={String(props.stats.study)}
          tone="violet"
          active={props.statFilter === 'study'}
          onClick={() => props.onStat('study')}
        />
        <QualityStatPill
          label={t('qualityNotes.followUp.stats.closed')}
          value={String(props.stats.closed)}
          tone="emerald"
          active={props.statFilter === 'closed'}
          onClick={() => props.onStat('closed')}
        />
      </div>
      <div className="card-industrial flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-slate-400">{t('qualityNotes.followUp.hint')}</p>
          {props.shareError && <p className="mt-1 text-sm text-red-300">{props.shareError}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={props.query}
            onChange={event => props.onQuery(event.target.value)}
            placeholder={t('qualityNotes.followUp.search')}
            className="min-w-[14rem] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          />
          <button
            type="button"
            title={t('qualityNotes.followUp.targetTitle')}
            onClick={props.onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800"
          >
            <Settings2 className="h-4 w-4" />
            {props.pageTarget ?? t('qualityNotes.followUp.cols.target')}
          </button>
          <button
            type="button"
            onClick={props.onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${props.loading ? 'animate-spin' : ''}`} />
            {t('qualityNotes.followUp.refresh')}
          </button>
          <button
            type="button"
            onClick={props.onAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-sm font-black text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            {t('qualityNotes.followUp.addProblem')}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <FilterMultiSelect
          {...filterProps}
          options={props.modelOptions}
          value={props.modelFilter}
          onChange={props.onModel}
          allLabel={t('qualityNotes.followUp.cols.model')}
          selectedCountLabel={n => t('qualityNotes.followUp.filters.models', { n })}
        />
        <FilterMultiSelect
          {...filterProps}
          options={props.statusOptions}
          value={props.statusFilter}
          onChange={props.onStatus}
          allLabel={t('qualityNotes.followUp.cols.status')}
          selectedCountLabel={n => t('qualityNotes.followUp.filters.statuses', { n })}
        />
        <FilterMultiSelect
          {...filterProps}
          options={props.classOptions}
          value={props.classFilter}
          onChange={props.onClass}
          allLabel={t('qualityNotes.followUp.cols.problemClass')}
          selectedCountLabel={n => t('qualityNotes.followUp.filters.classes', { n })}
        />
        <FilterMultiSelect
          {...filterProps}
          options={props.stationOptions}
          value={props.stationFilter}
          onChange={props.onStation}
          allLabel={t('qualityNotes.followUp.cols.reportStations')}
          selectedCountLabel={n => t('qualityNotes.followUp.filters.stations', { n })}
        />
      </div>
    </>
  )
}
