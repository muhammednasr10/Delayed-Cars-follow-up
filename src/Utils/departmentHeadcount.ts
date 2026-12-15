import type { FactoryOrgUnit } from '../Types/factoryOrg'
import type { JobRole } from '../Types/enums'
import { JOB_ROLES } from '../Types/enums'
import { headcountRoleKey, type AttendanceHeadcountMap } from './attendanceHeadcount'

export type HeadcountPerson = { factoryOrgUnitId: string | null; jobRole: JobRole }

export type HeadcountRow = {
  unit: FactoryOrgUnit
  depth: number
  treeParentId: string | null
  hasChildren: boolean
  registered: number
  byRole: Record<JobRole, number>
}

export function emptyRoleCounts(): Record<JobRole, number> {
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

export function roleCount(source: Record<string, string>, unitId: string, role: JobRole): number | null {
  const count = Math.floor(Number(source[headcountRoleKey(unitId, role)]))
  return count > 0 ? count : null
}

export function roleSum(source: Record<string, string>, unitId: string): number {
  return JOB_ROLES.reduce((sum, role) => sum + (roleCount(source, unitId, role) ?? 0), 0)
}

export function buildHeadcountRows(units: FactoryOrgUnit[], people: HeadcountPerson[]): HeadcountRow[] {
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

export function visibleHeadcountRows(rows: HeadcountRow[], openIds: Set<string>): HeadcountRow[] {
  const byId = new Map(rows.map(row => [row.unit.id, row]))
  return rows.filter(row => {
    let parent = row.treeParentId
    while (parent) {
      if (!openIds.has(parent)) return false
      parent = byId.get(parent)?.treeParentId ?? null
    }
    return true
  })
}

export function childrenByParent(rows: HeadcountRow[]): Map<string, HeadcountRow[]> {
  const map = new Map<string, HeadcountRow[]>()
  for (const row of rows) {
    if (!row.treeParentId) continue
    const list = map.get(row.treeParentId) ?? []
    list.push(row)
    map.set(row.treeParentId, list)
  }
  return map
}

export function writeHeadcountRole(
  source: Record<string, string>,
  unitId: string,
  role: JobRole,
  value: string,
  bubble: boolean,
  kidsOf: Map<string, HeadcountRow[]>,
  parentOf: Map<string, string | null>
): Record<string, string> {
  const next = { ...source, [headcountRoleKey(unitId, role)]: value }
  if (!bubble) return next
  let parent = parentOf.get(unitId) ?? null
  while (parent) {
    const kids = kidsOf.get(parent) ?? []
    if (kids.some(kid => roleCount(next, kid.unit.id, role) != null)) {
      const sum = kids.reduce((total, kid) => total + (roleCount(next, kid.unit.id, role) ?? 0), 0)
      next[headcountRoleKey(parent, role)] = sum > 0 ? String(sum) : ''
    }
    parent = parentOf.get(parent) ?? null
  }
  return next
}

export function headcountDraftToMap(rows: HeadcountRow[], draft: Record<string, string>): AttendanceHeadcountMap {
  const map: AttendanceHeadcountMap = {}
  for (const row of rows) {
    let sum = 0
    for (const role of JOB_ROLES) {
      const count = roleCount(draft, row.unit.id, role) ?? 0
      sum += count
      map[headcountRoleKey(row.unit.id, role)] = count
    }
    if (sum > 0) map[row.unit.id] = sum
    else {
      const legacy = Math.floor(Number(draft[row.unit.id]))
      if (legacy > 0) map[row.unit.id] = legacy
    }
  }
  return map
}
