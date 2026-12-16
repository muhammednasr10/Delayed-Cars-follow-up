import { useMemo } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { FilterMultiSelect } from '../FilterMultiSelect'
import { qualityNoteFilterOptions, type NoteRecordFilters } from '../../Utils/qualityNoteRecordFilters'
import type { QualityNoteRecord } from '../../Types/qualityNote'

type Props = {
  items: QualityNoteRecord[]
  filters: NoteRecordFilters
  onChange: (patch: Partial<NoteRecordFilters>) => void
}

export function QualityNotesRecordFilters({ items, filters, onChange }: Props) {
  const { t } = useLang()
  const options = useMemo(
    () =>
      qualityNoteFilterOptions(items, filters, {
        severity: value => t(`qualityNotes.severity.${value}`),
        status: value => t(`qualityNotes.status.${value}`)
      }),
    [filters, items, t]
  )
  const shared = {
    clearLabel: t('org.filters.clear'),
    searchPlaceholder: t('permissions.filterListSearch'),
    checkboxBesideCount: true as const
  }

  return (
    <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
      <input
        value={filters.query}
        onChange={event => onChange({ query: event.target.value })}
        placeholder={t('qualityNotes.recordSearch')}
        className="input-dark sm:col-span-2"
      />
      <label className="space-y-1 text-xs font-bold text-slate-400">
        <span>{t('qualityNotes.recordDateFrom')}</span>
        <input type="date" value={filters.dateFrom} onChange={event => onChange({ dateFrom: event.target.value })} className="input-dark" />
      </label>
      <label className="space-y-1 text-xs font-bold text-slate-400">
        <span>{t('qualityNotes.recordDateTo')}</span>
        <input type="date" value={filters.dateTo} onChange={event => onChange({ dateTo: event.target.value })} className="input-dark" />
      </label>
      <FilterMultiSelect
        {...shared}
        options={options.models}
        value={filters.models}
        onChange={models => onChange({ models })}
        allLabel={t('qualityNotes.cols.model')}
        selectedCountLabel={n => t('qualityNotes.followUp.filters.models', { n })}
      />
      <FilterMultiSelect
        {...shared}
        options={options.stations}
        value={filters.stations}
        onChange={stations => onChange({ stations })}
        allLabel={t('qualityNotes.cols.station')}
        selectedCountLabel={n => t('qualityNotes.followUp.filters.stations', { n })}
      />
      <FilterMultiSelect
        {...shared}
        options={options.severities}
        value={filters.severities}
        onChange={severities => onChange({ severities })}
        allLabel={t('qualityNotes.cols.severity')}
        selectedCountLabel={n => t('qualityNotes.followUp.filters.statuses', { n })}
      />
      <FilterMultiSelect
        {...shared}
        options={options.statuses}
        value={filters.statuses}
        onChange={statuses => onChange({ statuses })}
        allLabel={t('qualityNotes.cols.status')}
        selectedCountLabel={n => t('qualityNotes.followUp.filters.statuses', { n })}
      />
    </div>
  )
}
