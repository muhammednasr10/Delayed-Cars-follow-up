import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../Context/AuthContext'
import { usePermissions } from '../Context/PermissionsContext'
import { useLang } from '../i18n/LanguageContext'
import { useEmployees } from './useEmployees'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { getAttendanceHeadcounts, saveAttendanceHeadcounts } from '../services/attendanceHeadcountService'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import type { JobRole } from '../Types/enums'
import { JOB_ROLES } from '../Types/enums'
import { headcountRoleConflicts } from '../Utils/attendanceHeadcount'
import {
  buildHeadcountRows,
  childrenByParent,
  headcountDraftToMap,
  roleCount,
  roleSum,
  visibleHeadcountRows,
  writeHeadcountRole,
  type HeadcountRow
} from '../Utils/departmentHeadcount'

export function useDepartmentHeadcount() {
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
      buildHeadcountRows(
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

  const visibleRows = useMemo(() => visibleHeadcountRows(rows, openIds), [rows, openIds])
  const kidsOf = useMemo(() => childrenByParent(rows), [rows])
  const parentOf = useMemo(() => new Map(rows.map(row => [row.unit.id, row.treeParentId])), [rows])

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

  const editorRow = useMemo(() => rows.find(row => row.unit.id === editorId) ?? null, [rows, editorId])
  const editorChildren = editorRow ? (kidsOf.get(editorRow.unit.id) ?? []) : []
  const conflictUnitIds = useMemo(() => new Set(conflicts.map(conflict => conflict.unitId)), [conflicts])

  function toggle(id: string) {
    setOpenIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function updateRole(unitId: string, role: JobRole, value: string, bubble: boolean) {
    setDraft(current => {
      const next = writeHeadcountRole(current, unitId, role, value, bubble, kidsOf, parentOf)
      draftRef.current = next
      return next
    })
    if (!bubble) {
      setOpenIds(current => new Set(current).add(unitId))
    }
  }

  async function persist(nextDraft: Record<string, string>) {
    if (!canUpdate) return
    setError('')
    try {
      await saveAttendanceHeadcounts(headcountDraftToMap(rows, nextDraft))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'))
    }
  }

  function closeEditor() {
    void persist(draftRef.current)
    setEditorId(null)
  }

  return {
    t,
    canUpdate,
    loading,
    error,
    rows,
    visibleRows,
    conflicts,
    conflictUnitIds,
    editorRow,
    editorChildren,
    draft,
    openIds,
    toggle,
    setEditorId,
    updateRole,
    persistDraft: () => void persist(draftRef.current),
    closeEditor,
    sumFor: (row: HeadcountRow) => roleSum(draft, row.unit.id)
  }
}
