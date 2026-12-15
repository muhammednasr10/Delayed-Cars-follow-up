import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, ChevronDown, ChevronLeft, Hash, Users } from 'lucide-react'
import { useAuth } from '../../Context/AuthContext'
import { usePermissions } from '../../Context/PermissionsContext'
import { useLang } from '../../i18n/LanguageContext'
import { useEmployees } from '../../hooks/useEmployees'
import { getFactoryOrgUnits } from '../../services/factoryOrgService'
import { getAttendanceHeadcounts, saveAttendanceHeadcounts } from '../../services/attendanceHeadcountService'
import { inputCls } from '../FormField'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import type { JobRole } from '../../Types/enums'
import { JOB_ROLES } from '../../Types/enums'
import {
  headcountRoleConflicts,
  headcountRoleKey,
  type AttendanceHeadcountMap
} from '../../Utils/attendanceHeadcount'

type HeadcountPerson = { factoryOrgUnitId: string | null; jobRole: JobRole }

type HeadcountRow = {
  unit: FactoryOrgUnit
  depth: number
  treeParentId: string | null
  hasChildren: boolean
  registered: number
  byRole: Record<JobRole, number>
}

function RoleFields({
  unitId,
  draft,
  disabled,
  bubble,
  labelFor,
  placeholder,
  onChange,
  onBlur
}: {
  unitId: string
  draft: Record<string, string>
  disabled: boolean
  bubble: boolean
  labelFor: (role: JobRole) => string
  placeholder: string
  onChange: (unitId: string, role: JobRole, value: string, bubble: boolean) => void
  onBlur: () => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {JOB_ROLES.map(role => (
        <label key={role} className="block space-y-1">
          <span className="text-[11px] font-bold text-slate-400">{labelFor(role)}</span>
          <input
            className={`${inputCls()} !h-8 !min-h-0 !rounded-lg !px-2 !py-1 text-center text-sm`}
            inputMode="numeric"
            dir="ltr"
            placeholder={placeholder}
            value={draft[headcountRoleKey(unitId, role)] ?? ''}
            disabled={disabled}
            onChange={event => onChange(unitId, role, event.target.value.replace(/[^\d]/g, ''), bubble)}
            onBlur={onBlur}
          />
        </label>
      ))}
    </div>
  )
}

function emptyRoleCounts(): Record<JobRole, number> {
  return {
    general_manager: 0,
    manager: 0,
    engineer: 0,
    supervisor: 0,
    data_entry: 0,
    assistant_supervisor: 0,
    leader: 0,
    technician: 0
  }
}

function RegisteredBreakdown({
  total,
  byRole,
  labelFor
}: {
  total: number
  byRole: Record<JobRole, number>
  labelFor: (role: JobRole) => string
}) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ top: number; left: number } | null>(null)
  const roles = JOB_ROLES.filter(role => byRole[role] > 0)

  useEffect(() => {
    if (!open) return
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      setBox({ top: rect.bottom + 6, left: rect.left + rect.width / 2 })
    }
    place()
    function onDoc(event: MouseEvent) {
      const target = event.target as Node
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (total <= 0 || roles.length === 0) {
    return <span className="tabular-nums text-slate-400">{total}</span>
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(current => !current)}
        className="tabular-nums font-bold text-cyan-200 underline decoration-dotted underline-offset-4 hover:text-cyan-100"
        aria-expanded={open}
      >
        {total}
      </button>
      {open &&
        box &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed z-50 w-52 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl"
            style={{ top: box.top, left: box.left }}
          >
            <ul className="space-y-0.5">
              {roles.map(role => (
                <li key={role} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs">
                  <span className="font-bold text-slate-200">{labelFor(role)}</span>
                  <span className="tabular-nums font-black text-cyan-200">{byRole[role]}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )}
    </>
  )
}

function headcountRows(units: FactoryOrgUnit[], people: HeadcountPerson[]): HeadcountRow[] {
  const active = units.filter(unit => unit.isActive)
  const byId = new Set(active.map(unit => unit.id))
  const children = new Map<string | null, FactoryOrgUnit[]>()
  for (const unit of active) {
    const parent = unit.parentId && byId.has(unit.parentId) ? unit.parentId : null
    const list = children.get(parent) ?? []
    list.push(unit)
    children.set(parent, list)
  }
  for (const list of children.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'))
  }
  const subtree = new Map<string, Set<string>>()
  function collect(id: string): Set<string> {
    const cached = subtree.get(id)
    if (cached) return cached
    const set = new Set<string>([id])
    for (const child of children.get(id) ?? []) {
      for (const item of collect(child.id)) set.add(item)
    }
    subtree.set(id, set)
    return set
  }
  const rows: HeadcountRow[] = []
  function walk(parentId: string | null, depth: number) {
    for (const unit of children.get(parentId) ?? []) {
      const ids = collect(unit.id)
      const members = people.filter(person => person.factoryOrgUnitId && ids.has(person.factoryOrgUnitId))
      const byRole = emptyRoleCounts()
      for (const person of members) byRole[person.jobRole] += 1
      rows.push({
        unit,
        depth,
        treeParentId: parentId,
        hasChildren: (children.get(unit.id) ?? []).length > 0,
        registered: members.length,
        byRole
      })
      walk(unit.id, depth + 1)
    }
  }
  walk(null, 0)
  return rows
}

export function DepartmentHeadcountTab() {
  const { t } = useLang()
  const { hasRole } = useAuth()
  const { hasPermission } = usePermissions()
  const canUpdate = hasRole('admin') || hasPermission('employees', 'update') || hasPermission('employees', 'create')
  const { employees } = useEmployees()
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [openIds, setOpenIds] = useState<Set<string>>(new Set())
  const [editorId, setEditorId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const draftRef = useRef(draft)
  draftRef.current = draft

  const rows = useMemo(
    () =>
      headcountRows(
        orgUnits,
        employees
          .filter(employee => employee.isActive)
          .map(employee => ({ factoryOrgUnitId: employee.factoryOrgUnitId, jobRole: employee.jobRole }))
      ),
    [orgUnits, employees]
  )

  useEffect(() => {
    getFactoryOrgUnits({ includeInactive: true })
      .then(setOrgUnits)
      .catch(() => setOrgUnits([]))
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void getAttendanceHeadcounts()
      .then(saved => {
        if (cancelled) return
        setDraft(current => {
          const next = { ...current }
          for (const [key, count] of Object.entries(saved)) next[key] = count ? String(count) : ''
          return next
        })
      })
      .catch(e => {
        if (!cancelled) setError(e instanceof Error ? e.message : t('common.error'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [t])

  const visibleRows = useMemo(() => {
    const byId = new Map(rows.map(row => [row.unit.id, row]))
    return rows.filter(row => {
      let parent = row.treeParentId
      while (parent) {
        if (!openIds.has(parent)) return false
        parent = byId.get(parent)?.treeParentId ?? null
      }
      return true
    })
  }, [rows, openIds])

  function toggle(id: string) {
    setOpenIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function roleCount(source: Record<string, string>, unitId: string, role: JobRole): number | null {
    const count = Math.floor(Number(source[headcountRoleKey(unitId, role)]))
    return count > 0 ? count : null
  }

  function roleSum(source: Record<string, string>, unitId: string): number {
    return JOB_ROLES.reduce((sum, role) => sum + (roleCount(source, unitId, role) ?? 0), 0)
  }

  const conflicts = useMemo(() => {
    const childIds = new Map<string, string[]>()
    for (const row of rows) {
      if (!row.treeParentId) continue
      const list = childIds.get(row.treeParentId) ?? []
      list.push(row.unit.id)
      childIds.set(row.treeParentId, list)
    }
    return headcountRoleConflicts(
      rows.map(row => ({ id: row.unit.id, childIds: childIds.get(row.unit.id) ?? [] })),
      (unitId, role) => roleCount(draft, unitId, role as JobRole),
      JOB_ROLES
    )
  }, [rows, draft])

  const conflictUnitIds = useMemo(() => new Set(conflicts.map(conflict => conflict.unitId)), [conflicts])
  const childrenByParent = useMemo(() => {
    const map = new Map<string, HeadcountRow[]>()
    for (const row of rows) {
      if (!row.treeParentId) continue
      const list = map.get(row.treeParentId) ?? []
      list.push(row)
      map.set(row.treeParentId, list)
    }
    return map
  }, [rows])
  const parentByUnit = useMemo(() => new Map(rows.map(row => [row.unit.id, row.treeParentId])), [rows])

  function writeRole(source: Record<string, string>, unitId: string, role: JobRole, value: string, bubble: boolean) {
    const next = { ...source, [headcountRoleKey(unitId, role)]: value }
    if (!bubble) return next
    let parent = parentByUnit.get(unitId) ?? null
    while (parent) {
      const kids = childrenByParent.get(parent) ?? []
      if (kids.some(kid => roleCount(next, kid.unit.id, role) != null)) {
        const sum = kids.reduce((total, kid) => total + (roleCount(next, kid.unit.id, role) ?? 0), 0)
        next[headcountRoleKey(parent, role)] = sum > 0 ? String(sum) : ''
      }
      parent = parentByUnit.get(parent) ?? null
    }
    return next
  }

  function updateRole(unitId: string, role: JobRole, value: string, bubble: boolean) {
    setDraft(current => {
      const next = writeRole(current, unitId, role, value, bubble)
      draftRef.current = next
      return next
    })
    if (!bubble) {
      setOpenIds(current => {
        const next = new Set(current)
        next.add(unitId)
        return next
      })
    }
  }

  async function persist(nextDraft: Record<string, string>) {
    if (!canUpdate) return
    setError('')
    const map: AttendanceHeadcountMap = {}
    for (const row of rows) {
      let sum = 0
      for (const role of JOB_ROLES) {
        const count = roleCount(nextDraft, row.unit.id, role) ?? 0
        sum += count
        map[headcountRoleKey(row.unit.id, role)] = count
      }
      if (sum > 0) map[row.unit.id] = sum
      else {
        const legacy = Math.floor(Number(nextDraft[row.unit.id]))
        if (legacy > 0) map[row.unit.id] = legacy
      }
    }
    try {
      await saveAttendanceHeadcounts(map)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'))
    }
  }

  return (
    <section className="card-industrial p-4">
      <div className="mb-3 flex items-center gap-2">
        <Hash className="h-4 w-4 text-cyan-300" />
        <h3 className="text-sm font-black text-cyan-100">{t('org.headcount.title')}</h3>
        {loading && <span className="text-xs text-slate-500">{t('common.loading')}</span>}
      </div>
      <p className="mb-4 text-xs text-slate-400">{t('org.headcount.hint')}</p>
      {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
      {conflicts.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
          <p className="mb-1 flex items-center gap-2 font-black">
            <AlertTriangle className="h-4 w-4" />
            {t('org.headcount.conflictTitle')}
          </p>
          <ul className="space-y-1">
            {conflicts.map(conflict => {
              const unit = rows.find(row => row.unit.id === conflict.unitId)
              return (
                <li key={`${conflict.unitId}:${conflict.role}`}>
                  {t('org.headcount.conflictLine', {
                    unit: unit?.unit.name ?? conflict.unitId,
                    role: t(`jobRole.${conflict.role}`),
                    parent: conflict.parentCount,
                    children: conflict.childrenSum
                  })}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {rows.length === 0 && !loading && <p className="text-sm text-slate-500">{t('org.headcount.empty')}</p>}
      {visibleRows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-slate-400">
                <th className="px-3 py-2 text-start">{t('org.headcount.department')}</th>
                <th className="px-3 py-2 text-center">{t('org.headcount.registered')}</th>
                <th className="w-24 px-3 py-2 text-center">{t('org.headcount.count')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(row => {
                const sum = roleSum(draft, row.unit.id)
                const editing = editorId === row.unit.id
                return (
                <Fragment key={row.unit.id}>
                <tr className="border-t border-slate-800">
                  <td className="px-3 py-2" style={{ paddingInlineStart: `${12 + row.depth * 22}px` }}>
                    <div className="flex items-center gap-2">
                      {row.hasChildren ? (
                        <button
                          type="button"
                          onClick={() => toggle(row.unit.id)}
                          className="rounded-md p-0.5 text-slate-400 hover:bg-slate-800 hover:text-cyan-200"
                          aria-expanded={openIds.has(row.unit.id)}
                        >
                          {openIds.has(row.unit.id) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronLeft className="h-4 w-4" />
                          )}
                        </button>
                      ) : (
                        <span className="w-5" />
                      )}
                      <button
                        type="button"
                        onClick={() => row.hasChildren && toggle(row.unit.id)}
                        className={`text-start ${row.hasChildren ? 'hover:text-cyan-100' : ''} ${row.depth === 0 ? 'font-black text-white' : 'font-bold text-slate-100'}`}
                      >
                        {row.unit.name}
                      </button>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                        {t(`settings.administrations.kinds.${row.unit.unitKind}`)}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <RegisteredBreakdown
                      total={row.registered}
                      byRole={row.byRole}
                      labelFor={role => t(`jobRole.${role}`)}
                    />
                  </td>
                  <td className="w-28 px-3 py-2 text-center">
                    <button
                      type="button"
                      disabled={!canUpdate || loading}
                      title={t('org.headcount.rolesAction')}
                      onClick={() => setEditorId(current => (current === row.unit.id ? null : row.unit.id))}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-black disabled:opacity-50 ${
                        conflictUnitIds.has(row.unit.id)
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-100'
                          : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      {sum > 0 ? sum : t('org.headcount.countPh')}
                    </button>
                  </td>
                </tr>
                {editing && (
                  <tr className="border-t border-slate-800/60 bg-slate-950/40">
                    <td colSpan={3} className="px-3 py-3">
                      <RoleFields
                        unitId={row.unit.id}
                        draft={draft}
                        disabled={!canUpdate || loading}
                        bubble={!row.hasChildren}
                        labelFor={role => t(`jobRole.${role}`)}
                        placeholder={t('org.headcount.countPh')}
                        onChange={updateRole}
                        onBlur={() => void persist(draftRef.current)}
                      />
                      {row.hasChildren && (
                        <div className="mt-4 space-y-3">
                          <p className="text-xs font-bold text-amber-200">{t('org.headcount.adjustChildren')}</p>
                          {(childrenByParent.get(row.unit.id) ?? []).map(child => (
                            <div key={child.unit.id} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                              <p className="mb-2 text-sm font-black text-white">{child.unit.name}</p>
                              <RoleFields
                                unitId={child.unit.id}
                                draft={draft}
                                disabled={!canUpdate || loading}
                                bubble
                                labelFor={role => t(`jobRole.${role}`)}
                                placeholder={t('org.headcount.countPh')}
                                onChange={updateRole}
                                onBlur={() => void persist(draftRef.current)}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
                </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
