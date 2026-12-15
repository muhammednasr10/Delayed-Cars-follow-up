import { JOB_ROLES, type JobRole } from '../Types/enums'
import { TODAY_REPORT_GROUPS, type TodayReportGroup } from './todayAttendanceReport'

/** أقسام كفاءة الحضور: البودي والدهان، ثم مجموعات تقرير التجميع. */
export const ATTENDANCE_HEADCOUNT_KEYS = ['body', 'paint', ...TODAY_REPORT_GROUPS] as const

export type AttendanceHeadcountKey = (typeof ATTENDANCE_HEADCOUNT_KEYS)[number]

export type AttendanceHeadcountMap = Record<string, number>

export type HeadcountPerson = {
  id: string
  factoryOrgUnitId: string | null
}

type HeadcountUnit = {
  id: string
  parentId: string | null
}

export function headcountRoleKey(unitId: string, role: string): string {
  return `${unitId}::${role}`
}

export type HeadcountRoleConflict = {
  unitId: string
  role: string
  parentCount: number
  childrenSum: number
}

/** تعارض لما القسم الرئيسي والمباشر تحته متحدد لهم نفس المسمى والمجموع مختلف. */
export function headcountRoleConflicts(
  nodes: { id: string; childIds: string[] }[],
  valueOf: (unitId: string, role: string) => number | null,
  roles: readonly string[]
): HeadcountRoleConflict[] {
  const conflicts: HeadcountRoleConflict[] = []
  for (const node of nodes) {
    if (node.childIds.length === 0) continue
    for (const role of roles) {
      const parentCount = valueOf(node.id, role)
      if (parentCount == null) continue
      const childCounts = node.childIds.map(id => valueOf(id, role))
      if (!childCounts.some(count => count != null)) continue
      const childrenSum = childCounts.reduce<number>((sum, count) => sum + (count ?? 0), 0)
      if (childrenSum !== parentCount) conflicts.push({ unitId: node.id, role, parentCount, childrenSum })
    }
  }
  return conflicts
}

/** العدد المحفوظ على الوحدة الأقرب، بشرط إن الوحدة دي كلها جوه المجموعة. */
export function orgHeadcountDenominator(
  people: HeadcountPerson[],
  allActive: HeadcountPerson[],
  units: HeadcountUnit[],
  planned: AttendanceHeadcountMap,
  countUncovered = true
): { total: number; usedPlan: boolean; usedIds: string[]; uncoveredIds: string[] } {
  const byId = new Map(units.map(unit => [unit.id, unit]))
  const children = new Map<string, string[]>()
  for (const unit of units) {
    if (!unit.parentId || !byId.has(unit.parentId)) continue
    const list = children.get(unit.parentId) ?? []
    list.push(unit.id)
    children.set(unit.parentId, list)
  }
  const subtree = new Map<string, Set<string>>()
  function collect(id: string): Set<string> {
    const cached = subtree.get(id)
    if (cached) return cached
    const set = new Set<string>([id])
    for (const child of children.get(id) ?? []) {
      for (const item of collect(child)) set.add(item)
    }
    subtree.set(id, set)
    return set
  }
  const peopleByUnit = new Map<string, string[]>()
  for (const person of allActive) {
    if (!person.factoryOrgUnitId) continue
    const list = peopleByUnit.get(person.factoryOrgUnitId) ?? []
    list.push(person.id)
    peopleByUnit.set(person.factoryOrgUnitId, list)
  }
  const underCache = new Map<string, Set<string>>()
  function peopleUnder(unitId: string): Set<string> {
    const cached = underCache.get(unitId)
    if (cached) return cached
    const ids = new Set<string>()
    for (const node of collect(unitId)) {
      for (const id of peopleByUnit.get(node) ?? []) ids.add(id)
    }
    underCache.set(unitId, ids)
    return ids
  }

  const blocksParent = new Map<string, boolean>()
  function descendantHasPlan(id: string): boolean {
    const cached = blocksParent.get(id)
    if (cached != null) return cached
    let found = false
    for (const child of children.get(id) ?? []) {
      if ((planned[child] ?? 0) > 0 || descendantHasPlan(child)) {
        found = true
        break
      }
    }
    blocksParent.set(id, found)
    return found
  }

  const inSet = new Set(people.map(person => person.id))
  const used = new Set<string>()
  const uncoveredIds: string[] = []
  let uncovered = 0
  for (const person of people) {
    let current = person.factoryOrgUnitId
    let owner: string | null = null
    const seen = new Set<string>()
    while (current && !seen.has(current)) {
      seen.add(current)
      if ((planned[current] ?? 0) > 0 && !descendantHasPlan(current)) {
        const under = peopleUnder(current)
        let covers = under.size > 0
        for (const id of under) {
          if (!inSet.has(id)) {
            covers = false
            break
          }
        }
        if (covers) owner = current
        break
      }
      current = byId.get(current)?.parentId ?? null
    }
    if (owner) used.add(owner)
    else if (countUncovered) {
      uncovered += 1
      uncoveredIds.push(person.id)
    }
  }
  let total = uncovered
  for (const id of used) total += planned[id] ?? 0
  return { total, usedPlan: used.size > 0, usedIds: [...used], uncoveredIds }
}

/** عدد مسمى واحد من أعداد العمالة، من غير ما يتضاف المسجلين اللي مالهمش عدد. */
export function plannedRoleDenominator(
  people: HeadcountPerson[],
  allActive: HeadcountPerson[],
  units: HeadcountUnit[],
  planned: AttendanceHeadcountMap,
  role: string
): number {
  const rolePlanned: AttendanceHeadcountMap = {}
  for (const unit of units) {
    const count = planned[headcountRoleKey(unit.id, role)] ?? 0
    if (count > 0) rolePlanned[unit.id] = count
  }
  const org = orgHeadcountDenominator(people, allActive, units, rolePlanned, false)
  return org.usedPlan ? org.total : 0
}

export function resolveHeadcountDenominator(
  people: HeadcountPerson[],
  allActive: HeadcountPerson[],
  units: HeadcountUnit[],
  planned: AttendanceHeadcountMap,
  legacy?: number | null
): number {
  const org = orgHeadcountDenominator(people, allActive, units, planned)
  if (org.usedPlan) return org.total
  return attendanceDenominator(people.length, legacy)
}

export type JobRoleCount = { role: JobRole; count: number }

export function jobRoleCounts(people: { jobRole: JobRole }[]): JobRoleCount[] {
  const counts = Object.fromEntries(JOB_ROLES.map(role => [role, 0])) as Record<JobRole, number>
  for (const person of people) {
    if (counts[person.jobRole] != null) counts[person.jobRole] += 1
  }
  return JOB_ROLES.flatMap(role => (counts[role] > 0 ? [{ role, count: counts[role] }] : []))
}

/** أعداد الإدارة حسب المسمى، لنفس الوحدات اللي بتدخل في المقام. */
export function managementHeadcountByRole(
  people: (HeadcountPerson & { jobRole: JobRole })[],
  allActive: HeadcountPerson[],
  units: HeadcountUnit[],
  planned: AttendanceHeadcountMap
): JobRoleCount[] {
  const org = orgHeadcountDenominator(people, allActive, units, planned)
  const counts = Object.fromEntries(JOB_ROLES.map(role => [role, 0])) as Record<JobRole, number>
  if (!org.usedPlan) return jobRoleCounts(people)
  for (const unitId of org.usedIds) {
    for (const role of JOB_ROLES) counts[role] += planned[headcountRoleKey(unitId, role)] ?? 0
  }
  const byId = new Map(people.map(person => [person.id, person]))
  for (const id of org.uncoveredIds) {
    const person = byId.get(id)
    if (person && counts[person.jobRole] != null) counts[person.jobRole] += 1
  }
  return JOB_ROLES.flatMap(role => (counts[role] > 0 ? [{ role, count: counts[role] }] : []))
}

export function attendanceDenominator(registered: number, planned: number | null | undefined): number {
  return planned != null && planned > 0 ? Math.floor(planned) : registered
}

export function attendanceEfficiencyPct(onDuty: number, denominator: number): number | null {
  if (!(denominator > 0)) return null
  return Math.round((onDuty / denominator) * 100)
}

export function assemblyWorkforceDenominator(
  people: (HeadcountPerson & { group: TodayReportGroup })[],
  allActive: HeadcountPerson[],
  units: HeadcountUnit[],
  planned: AttendanceHeadcountMap
): number {
  return resolveHeadcountDenominator(people, allActive, units, planned)
}

export function assemblyHeadcountDenominator(
  people: { group: TodayReportGroup }[],
  planned: AttendanceHeadcountMap
): number {
  const counts = Object.fromEntries([...TODAY_REPORT_GROUPS, 'other'].map(group => [group, 0])) as Record<
    TodayReportGroup,
    number
  >
  for (const person of people) counts[person.group] += 1
  let total = 0
  for (const group of TODAY_REPORT_GROUPS) total += attendanceDenominator(counts[group], planned[group])
  total += counts.other
  return total
}
