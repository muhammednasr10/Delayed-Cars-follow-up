import type { FactoryOrgUnit, FactoryOrgUnitKind, FactoryOrgUnitNode } from '../Types/factoryOrg'

function compareUnits(a: FactoryOrgUnit, b: FactoryOrgUnit): number {
  const sortDiff = a.sortOrder - b.sortOrder
  if (sortDiff !== 0) return sortDiff
  return a.name.localeCompare(b.name, 'ar')
}

export function nextFactoryOrgSortOrder(units: FactoryOrgUnit[], parentId: string | null): number {
  const siblings = units.filter(u => (u.parentId ?? null) === parentId)
  if (siblings.length === 0) return 1
  return Math.max(...siblings.map(s => s.sortOrder ?? 0)) + 1
}

export function buildFactoryOrgTree(units: FactoryOrgUnit[]): FactoryOrgUnitNode[] {
  const byParent = new Map<string | null, FactoryOrgUnit[]>()
  for (const unit of units) {
    const key = unit.parentId
    const list = byParent.get(key) ?? []
    list.push(unit)
    byParent.set(key, list)
  }

  function build(parentId: string | null): FactoryOrgUnitNode[] {
    const children = (byParent.get(parentId) ?? []).sort(compareUnits)
    return children.map(unit => ({
      unit,
      children: build(unit.id)
    }))
  }

  return build(null)
}

export function belongsToQualityAdministration(unitId: string | null | undefined, units: FactoryOrgUnit[]): boolean {
  return followUpTeamSide(unitId, units) === 'quality'
}

export type FollowUpTeamSide = 'production' | 'quality' | 'engineering' | 'warehouse' | 'planning' | 'maintenance'

export const FOLLOW_UP_TEAM_SIDES: FollowUpTeamSide[] = [
  'production',
  'quality',
  'engineering',
  'warehouse',
  'planning',
  'maintenance'
]

/** إدارة الموظف من اسم الإدارة في الهيكل. */
export function followUpTeamSide(unitId: string | null | undefined, units: FactoryOrgUnit[]): FollowUpTeamSide | null {
  const name = administrationOf(unitId, units)?.name.trim().toLowerCase() ?? ''
  if (name.includes('جودة') || name.includes('quality')) return 'quality'
  if (name.includes('هندس') || name.includes('engineering')) return 'engineering'
  if (name.includes('مخازن') || name.includes('مخزن') || name.includes('warehouse') || name.includes('stores')) return 'warehouse'
  if (name.includes('تخطيط') || name.includes('planning')) return 'planning'
  if (name.includes('صيان') || name.includes('maintenance')) return 'maintenance'
  if (name.includes('إنتاج') || name.includes('انتاج') || name.includes('production')) return 'production'
  return null
}

export function formatFollowUpTeam(
  people: { id: string; fullName: string; factoryOrgUnitId: string | null }[],
  selectedIds: Iterable<string>,
  units: FactoryOrgUnit[],
  labels: Record<FollowUpTeamSide, string>
): string {
  const selected = new Set(selectedIds)
  const chosen = people.filter(person => selected.has(person.id))
  return FOLLOW_UP_TEAM_SIDES.flatMap(side => {
    const names = chosen
      .filter(person => followUpTeamSide(person.factoryOrgUnitId, units) === side)
      .map(person => person.fullName.trim())
      .filter(Boolean)
    return names.length > 0 ? [`${labels[side]}: ${names.join('، ')}`] : []
  }).join('\n')
}

/** الأسماء المكتوبة في نص فريق الدراسة، بعد اسم الإدارة. */
export function parseFollowUpTeamNames(team: string): string[] {
  const names: string[] = []
  for (const line of team.split(/\r?\n/)) {
    const colon = line.indexOf(':')
    const body = colon >= 0 ? line.slice(colon + 1) : line
    for (const part of body.split(/[،,]/)) {
      const name = part.trim()
      if (name) names.push(name)
    }
  }
  return names
}

/** موظفو الفريق من نص آخر دراسة، بالمطابقة على الاسم الكامل. */
export function followUpTeamEmployeeIds(team: string, people: { id: string; fullName: string }[]): string[] {
  const wanted = new Set(parseFollowUpTeamNames(team).map(name => name.toLowerCase()))
  const ids: string[] = []
  const seen = new Set<string>()
  for (const person of people) {
    const name = person.fullName.trim().toLowerCase()
    if (!name || !wanted.has(name) || seen.has(person.id)) continue
    seen.add(person.id)
    ids.push(person.id)
  }
  return ids
}

export function administrationOf(
  unitId: string | null | undefined,
  units: FactoryOrgUnit[]
): FactoryOrgUnit | null {
  if (!unitId) return null
  const byId = new Map(units.map(unit => [unit.id, unit]))
  const seen = new Set<string>()
  let current = byId.get(unitId)
  while (current && !seen.has(current.id)) {
    if (current.unitKind === 'administration') return current
    seen.add(current.id)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return null
}

export function factoryOrgUnitKindLabel(kind: FactoryOrgUnitKind, t: (key: string) => string): string {
  return t(`settings.administrations.kinds.${kind}`)
}

export function allowedChildKind(parent: FactoryOrgUnit | null): FactoryOrgUnitKind | null {
  if (!parent) return 'administration'
  if (parent.unitKind === 'administration') return 'section'
  if (parent.unitKind === 'section' || parent.unitKind === 'subsection') return 'subsection'
  return null
}

export function validateFactoryOrgParent(
  unitKind: FactoryOrgUnitKind,
  parent: FactoryOrgUnit | null | undefined
): boolean {
  if (unitKind === 'administration') return !parent
  if (!parent) return false
  if (unitKind === 'section') return parent.unitKind === 'administration'
  return parent.unitKind === 'section' || parent.unitKind === 'subsection'
}
