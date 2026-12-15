import { useMemo, type ReactNode } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import type { MissingPartDetail, MissingPartFilters, MissingPartsListTab } from '../../Types/missingPart'
import type { MpLookupOption } from '../../Types/mpLookup'
import { FilterCountSelect, FilterMultiSelect, type FilterMultiSelectOption } from '../FilterMultiSelect'
import { MissingPartSearchAutocomplete } from './MissingPartSearchAutocomplete'
import { MissingPartsDateFilters } from './MissingPartsDateFilters'
import { administrationOnlyUnits, orgAdministrationId } from '../../Utils/employeeOrgPicker'
import { mpLookupLabel } from '../../Utils/mpLookupLabel'
import {
  applyFilters,
  countVehiclesByField,
  countVehiclesWithUnassignedField,
  formatResolvedMonthLabel,
  isUnassignedFilter,
  MP_FILTER_UNASSIGNED,
  resolvedMonthKey
} from '../../Utils/missingPartPageUtils'

type Props = {
  listTab: MissingPartsListTab
  canUseFilters: boolean
  hasActiveFilter: boolean
  filteredVehicleCount: number
  tabVehicleCount: number
  searchPool: MissingPartDetail[]
  filters: MissingPartFilters
  onFiltersChange: (patch: Partial<MissingPartFilters>) => void
  orgUnits: FactoryOrgUnit[]
  reasons: MpLookupOption[]
}

export function MissingPartsToolbarFilters({
  listTab,
  canUseFilters,
  hasActiveFilter,
  filteredVehicleCount,
  tabVehicleCount,
  searchPool,
  filters,
  onFiltersChange,
  orgUnits,
  reasons
}: Props) {
  const { t, lang } = useLang()
  const isArchiveTab = listTab === 'history' || listTab === 'historySummary'
  const dateField: 'created' | 'resolved' = isArchiveTab ? 'resolved' : 'created'
  const facets = useMemo(() => {
    const options = { orgUnits, dateField }
    return {
      models: applyFilters(searchPool, { ...filters, modelNames: [] }, options),
      causing: applyFilters(searchPool, { ...filters, departments: [] }, options),
      completing: applyFilters(searchPool, { ...filters, completingDepartments: [] }, options),
      reasons: applyFilters(searchPool, { ...filters, reasons: [] }, options),
      months: applyFilters(searchPool, { ...filters, resolvedMonth: null }, options)
    }
  }, [searchPool, filters, orgUnits, dateField])
  const causingUnassigned = isUnassignedFilter(filters.departments)
  const completingUnassigned = isUnassignedFilter(filters.completingDepartments)
  const reasonUnassigned = isUnassignedFilter(filters.reasons ?? [])
  const departmentFilterValue = causingUnassigned ? MP_FILTER_UNASSIGNED : (filters.departments[0] ?? '')
  const completingDepartmentFilterValue = completingUnassigned
    ? MP_FILTER_UNASSIGNED
    : (filters.completingDepartments[0] ?? '')
  const reasonFilterValue = reasonUnassigned ? MP_FILTER_UNASSIGNED : (filters.reasons?.[0] ?? '')
  const adminUnits = useMemo(
    () => administrationOnlyUnits(orgUnits).filter(u => u.isActive),
    [orgUnits]
  )
  const choiceOptions = useMemo(() => {
    const unitName = (id: string) => orgUnits.find(unit => unit.id === id)?.name ?? id
    const departmentOptions = (items: MissingPartDetail[], field: 'department' | 'completingDepartment', selected: string) => {
      const counts = countVehiclesByField(items, item => {
        const raw = item[field]?.trim()
        return raw ? orgAdministrationId(raw, orgUnits) : ''
      })
      const listed = new Set<string>()
      const options: FilterMultiSelectOption[] = []
      for (const unit of adminUnits) {
        const count = counts.get(unit.id) ?? 0
        if (count === 0 && unit.id !== selected) continue
        listed.add(unit.id)
        options.push({ value: unit.id, label: unit.name, count })
      }
      for (const [id, count] of counts) {
        if (listed.has(id) || count === 0) continue
        options.push({ value: id, label: unitName(id), count })
      }
      return options
    }
    const withUnassigned = (items: MissingPartDetail[], field: 'department' | 'completingDepartment' | 'reason', selected: string, options: FilterMultiSelectOption[]) => {
      const count = countVehiclesWithUnassignedField(items, item => item[field])
      if (count === 0 && selected !== MP_FILTER_UNASSIGNED) return options
      return [{ value: MP_FILTER_UNASSIGNED, label: t('mp.filterUnassigned'), count }, ...options]
    }
    const modelCounts = countVehiclesByField(facets.models, item => item.modelName)
    const models: FilterMultiSelectOption[] = [...modelCounts.entries()]
      .filter(([, count]) => count > 0)
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    for (const name of filters.modelNames) {
      if (!models.some(option => option.value === name)) models.push({ value: name, label: name, count: 0 })
    }
    const reasonCounts = countVehiclesByField(facets.reasons, item => item.reason)
    const reasonOptions: FilterMultiSelectOption[] = []
    const seenReasons = new Set<string>()
    for (const option of reasons) {
      const count = reasonCounts.get(option.code) ?? 0
      if (count === 0 && option.code !== reasonFilterValue) continue
      seenReasons.add(option.code)
      reasonOptions.push({ value: option.code, label: mpLookupLabel(reasons, option.code, lang), count })
    }
    for (const [code, count] of reasonCounts) {
      if (seenReasons.has(code) || count === 0) continue
      reasonOptions.push({ value: code, label: mpLookupLabel(reasons, code, lang), count })
    }
    const monthCounts = countVehiclesByField(facets.months, item => resolvedMonthKey(item.shortageResolvedAt) ?? '')
    const months = [...monthCounts.entries()]
      .filter(([key, count]) => key && count > 0)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, count]) => ({ value: key, label: formatResolvedMonthLabel(key, lang), count }))
    if (filters.resolvedMonth && !months.some(option => option.value === filters.resolvedMonth)) {
      months.unshift({
        value: filters.resolvedMonth,
        label: formatResolvedMonthLabel(filters.resolvedMonth, lang),
        count: 0
      })
    }
    return {
      models,
      causing: withUnassigned(
        facets.causing,
        'department',
        departmentFilterValue,
        departmentOptions(facets.causing, 'department', departmentFilterValue)
      ),
      completing: withUnassigned(
        facets.completing,
        'completingDepartment',
        completingDepartmentFilterValue,
        departmentOptions(facets.completing, 'completingDepartment', completingDepartmentFilterValue)
      ),
      reasons: withUnassigned(facets.reasons, 'reason', reasonFilterValue, reasonOptions),
      months
    }
  }, [
    adminUnits,
    facets,
    filters.modelNames,
    filters.resolvedMonth,
    departmentFilterValue,
    completingDepartmentFilterValue,
    reasonFilterValue,
    lang,
    orgUnits,
    reasons,
    t
  ])
  const filterable =
    listTab === 'active' ||
    listTab === 'byFamily' ||
    listTab === 'reportList' ||
    listTab === 'reportDaily' ||
    listTab === 'reportCustom' ||
    listTab === 'reportStoppage' ||
    listTab === 'history' ||
    listTab === 'historySummary'

  if (!canUseFilters || !filterable) return null

  function onListFilterChange(
    key: 'departments' | 'completingDepartments' | 'reasons',
    raw: string
  ) {
    if (!raw) onFiltersChange({ [key]: [] })
    else if (raw === MP_FILTER_UNASSIGNED) onFiltersChange({ [key]: [MP_FILTER_UNASSIGNED] })
    else onFiltersChange({ [key]: [raw] })
  }

  return (
    <div className="space-y-2">
      {hasActiveFilter && (
        <p className="text-xs font-bold text-cyan-300">
          {t('mp.filterVehicleCountFiltered', { n: filteredVehicleCount, total: tabVehicleCount })}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <FilterField label={t('mp.filterSearch')} className="min-w-[12rem] flex-[2]">
          <MissingPartSearchAutocomplete
            items={searchPool}
            value={filters.search}
            onChange={search => onFiltersChange({ search })}
          />
        </FilterField>
        <FilterField label={t('mp.filterModelLabel')} className="min-w-[10rem] flex-1">
          <FilterMultiSelect
            options={choiceOptions.models}
            value={filters.modelNames}
            onChange={modelNames => onFiltersChange({ modelNames })}
            allLabel={t('mp.filterModel')}
            selectedCountLabel={n => t('mp.filterSelectedCount', { n })}
            clearLabel={t('mp.filterClear')}
          />
        </FilterField>
        <MissingPartsDateFilters
          dateFrom={filters.dateFrom}
          dateTo={filters.dateTo}
          onChange={patch => onFiltersChange(patch)}
        />
        {isArchiveTab && (
          <FilterField label={t('mp.filterMonthLabel')} className="min-w-[9rem]">
            <FilterCountSelect
              options={choiceOptions.months}
              value={filters.resolvedMonth ?? ''}
              onChange={month => onFiltersChange({ resolvedMonth: month || null })}
              allLabel={t('mp.filterMonth')}
              ariaLabel={t('mp.filterMonthLabel')}
            />
          </FilterField>
        )}
        <FilterField label={t('mp.cols.causingDepartment')} className="min-w-[10rem] flex-1">
          <FilterCountSelect
            options={choiceOptions.causing}
            value={departmentFilterValue}
            onChange={value => onListFilterChange('departments', value)}
            allLabel={t('mp.filterCausingDepartmentAll')}
            ariaLabel={t('mp.cols.causingDepartment')}
          />
        </FilterField>
        <FilterField label={t('mp.cols.completingDepartment')} className="min-w-[10rem] flex-1">
          <FilterCountSelect
            options={choiceOptions.completing}
            value={completingDepartmentFilterValue}
            onChange={value => onListFilterChange('completingDepartments', value)}
            allLabel={t('mp.filterCompletingDepartmentAll')}
            ariaLabel={t('mp.cols.completingDepartment')}
          />
        </FilterField>
        <FilterField label={t('mp.cols.reasonClass')} className="min-w-[10rem] flex-1">
          <FilterCountSelect
            options={choiceOptions.reasons}
            value={reasonFilterValue}
            onChange={value => onListFilterChange('reasons', value)}
            allLabel={t('mp.filterReasonClassAll')}
            ariaLabel={t('mp.cols.reasonClass')}
          />
        </FilterField>
      </div>
    </div>
  )
}

function FilterField({
  label,
  badge,
  badgeTitle,
  className,
  children
}: {
  label: string
  badge?: number
  badgeTitle?: string
  className?: string
  children: ReactNode
}) {
  return (
    <label className={`flex flex-col gap-1 ${className ?? ''}`}>
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
        {label}
        {badge != null && (
          <span
            title={badgeTitle}
            className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-black leading-none text-cyan-200 ring-1 ring-cyan-400/30"
          >
            {badge}
          </span>
        )}
      </span>
      {children}
    </label>
  )
}
