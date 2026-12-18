import { useEffect, useMemo, useState } from 'react'
import { Users, X } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { inputCls } from '../FormField'
import type { Employee } from '../../Types/employee'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import { findEmployeesByQuery, findExactEmployee } from '../../Utils/employeeLookup'
import {
  FOLLOW_UP_TEAM_SIDES,
  followUpTeamEmployeeIds,
  followUpTeamSide,
  formatFollowUpTeam,
  type FollowUpTeamSide
} from '../../Utils/factoryOrgHierarchy'

type Props = {
  open: boolean
  problem: string
  employees: Employee[]
  orgUnits: FactoryOrgUnit[]
  initialTeam?: string
  onClose: () => void
  onSave: (team: string) => void
}

export function QualityFollowUpTeamModal({ open, problem, employees, orgUnits, initialTeam = '', onClose, onSave }: Props) {
  const { t } = useLang()
  const [selected, setSelected] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (!open) return
    setSelected(new Set(followUpTeamEmployeeIds(initialTeam, employees)))
  }, [employees, initialTeam, open])

  const labels: Record<FollowUpTeamSide, string> = {
    production: t('qualityNotes.followUp.teamProduction'),
    quality: t('qualityNotes.followUp.teamQuality'),
    engineering: t('qualityNotes.followUp.teamEngineering'),
    warehouse: t('qualityNotes.followUp.teamWarehouse'),
    planning: t('qualityNotes.followUp.teamPlanning'),
    maintenance: t('qualityNotes.followUp.teamMaintenance')
  }
  const groups = useMemo(() => {
    const buckets = Object.fromEntries(FOLLOW_UP_TEAM_SIDES.map(side => [side, [] as Employee[]])) as Record<
      FollowUpTeamSide,
      Employee[]
    >
    for (const person of employees) {
      const side = followUpTeamSide(person.factoryOrgUnitId, orgUnits)
      if (side) buckets[side].push(person)
    }
    return buckets
  }, [employees, orgUnits])

  function toggle(id: string) {
    setSelected(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Modal
      open={open}
      title={t('qualityNotes.study8d.d1Team')}
      subtitle={problem || 'D1'}
      icon={<Users className="h-5 w-5" />}
      onClose={() => {
        setSelected(new Set())
        onClose()
      }}
      maxWidthClass="max-w-4xl"
      zIndexClass="z-[120]"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setSelected(new Set())
              onClose()
            }}
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={selected.size === 0}
            onClick={() => {
              onSave(formatFollowUpTeam(employees, selected, orgUnits, labels))
              setSelected(new Set())
            }}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950 disabled:opacity-50"
          >
            {t('common.save')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-xs font-bold text-slate-400">{t('qualityNotes.followUp.teamHint')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {FOLLOW_UP_TEAM_SIDES.map(side => (
            <TeamSideSearch
              key={side}
              label={labels[side]}
              people={groups[side]}
              selected={selected}
              placeholder={t('qualityNotes.followUp.ownerSearch')}
              emptyLabel={t('qualityNotes.followUp.teamEmpty')}
              noMatchLabel={t('qualityNotes.followUp.teamNoMatch')}
              onToggle={toggle}
            />
          ))}
        </div>
      </div>
    </Modal>
  )
}

function TeamSideSearch({
  label,
  people,
  selected,
  placeholder,
  emptyLabel,
  noMatchLabel,
  onToggle
}: {
  label: string
  people: Employee[]
  selected: Set<string>
  placeholder: string
  emptyLabel: string
  noMatchLabel: string
  onToggle: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => findEmployeesByQuery(people, query), [people, query])
  const picked = people.filter(person => selected.has(person.id))

  function pick(person: Employee) {
    if (!selected.has(person.id)) onToggle(person.id)
    setQuery('')
  }

  return (
    <section className="space-y-1.5">
      <h4 className="text-sm font-black text-slate-200">
        {label}
        {picked.length > 0 ? <span className="ms-1 text-cyan-200">{picked.length}</span> : null}
      </h4>
      {people.length === 0 ? (
        <p className="text-xs text-slate-500">{emptyLabel}</p>
      ) : (
        <div className="relative">
          <input
            className={inputCls()}
            value={query}
            placeholder={placeholder}
            autoComplete="off"
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              const exact = findExactEmployee(people, query)
              if (exact) pick(exact)
              else if (matches.length === 1) pick(matches[0])
            }}
          />
          {query.trim() && (
            <ul className="absolute z-20 mt-1 max-h-40 w-full overflow-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-xl">
              {matches.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-500">{noMatchLabel}</li>
              ) : (
                matches.map(person => (
                  <li key={person.id}>
                    <button
                      type="button"
                      onMouseDown={event => event.preventDefault()}
                      onClick={() => pick(person)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-slate-800"
                    >
                      <span className="text-xs font-bold text-slate-100">{person.fullName}</span>
                      <span className="font-mono text-[10px] text-amber-300" dir="ltr">
                        {person.employeeCode}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {picked.map(person => (
            <span
              key={person.id}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs font-bold text-cyan-100"
            >
              {person.fullName}
              <button type="button" onClick={() => onToggle(person.id)} className="rounded p-0.5 hover:bg-cyan-500/20" aria-label={person.fullName}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
