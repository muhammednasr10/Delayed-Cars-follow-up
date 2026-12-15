import { useMemo, type ReactNode } from 'react'
import { useLang } from '../i18n/LanguageContext'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { buildOrgPickerLevels, orgLevelLabel } from '../Utils/employeeOrgPicker'
import { FilterCountSelect } from './FilterMultiSelect'

type Props = {
  units: FactoryOrgUnit[]
  path: string[]
  onChange: (path: string[]) => void
  className?: string
  /** Label for the empty option (default —). Ignored when allowEmpty is false and a value is selected. */
  emptyLabel?: string
  /** When false, empty option is only shown while nothing is selected (disabled placeholder). */
  allowEmpty?: boolean
  /** Hide per-level labels (إدارة / قسم / …) — useful when the outer field already has a title. */
  hideLevelLabels?: boolean
  /** When set, each option shows this registered-employee count. */
  optionCounts?: Record<string, number>
  /** Lay levels in one wrapping row instead of a two-column stack. */
  inline?: boolean
}

function selectCls() {
  return 'input-dark'
}

function Field({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  if (!label) return <div className={className ?? 'block'}>{children}</div>
  return (
    <label className={`block space-y-1.5 ${className ?? ''}`}>
      <span className="text-sm font-bold text-slate-300">{label}</span>
      {children}
    </label>
  )
}

export function EmployeeOrgUnitPicker({
  units,
  path,
  onChange,
  className,
  emptyLabel,
  allowEmpty = true,
  hideLevelLabels = false,
  optionCounts,
  inline = false
}: Props) {
  const { t } = useLang()
  const blank = emptyLabel ?? '—'

  const levels = useMemo(() => buildOrgPickerLevels(path, units), [path, units])

  if (units.length === 0) {
    return (
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
        {t('org.f.orgUnitsEmpty')}
      </p>
    )
  }

  function setLevel(depth: number, value: string) {
    const next = path.slice(0, depth)
    if (value) next[depth] = value
    onChange(next)
  }

  const singleCompact = hideLevelLabels && levels.length <= 1
  const levelClass = inline ? 'min-w-[10.5rem] flex-1' : undefined

  return (
    <div
      className={
        inline
          ? (className ?? 'flex flex-wrap items-end gap-3')
          : singleCompact
            ? className ?? ''
            : `grid grid-cols-1 gap-4 sm:grid-cols-2 ${className ?? ''}`
      }
    >
      {levels.map(level => {
        const showEmpty = allowEmpty || !level.selectedId || level.depth > 0
        return (
          <Field
            key={level.depth}
            className={levelClass}
            label={hideLevelLabels ? undefined : orgLevelLabel(level.parentId, units, t)}
          >
            {optionCounts ? (
              <FilterCountSelect
                options={level.options.map(option => ({
                  value: option.id,
                  label: option.name,
                  count: optionCounts[option.id] ?? 0
                }))}
                value={level.selectedId}
                onChange={next => setLevel(level.depth, next)}
                allLabel={level.depth === 0 ? (allowEmpty ? blank : '—') : '—'}
                ariaLabel={orgLevelLabel(level.parentId, units, t)}
              />
            ) : (
              <select
                className={selectCls()}
                value={level.selectedId}
                onChange={e => setLevel(level.depth, e.target.value)}
              >
                {showEmpty && (
                  <option value="" disabled={!allowEmpty && level.depth === 0 && !level.selectedId}>
                    {level.depth === 0 ? (allowEmpty ? blank : '—') : '—'}
                  </option>
                )}
                {level.options.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )
      })}
    </div>
  )
}
