import { describe, expect, it } from 'vitest'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { headcountRoleKey } from './attendanceHeadcount'
import { buildHeadcountRows, headcountDraftToMap, roleSum, writeHeadcountRole } from './departmentHeadcount'

function unit(id: string, parentId: string | null, name: string, unitKind: FactoryOrgUnit['unitKind']): FactoryOrgUnit {
  return { id, name, parentId, unitKind, isActive: true, sortOrder: 0 }
}

describe('department headcount', () => {
  const units = [unit('prod', null, 'الإنتاج', 'administration'), unit('assy', 'prod', 'التجميع', 'section')]

  it('counts registered people under a department and its branches', () => {
    const rows = buildHeadcountRows(units, [
      { factoryOrgUnitId: 'assy', jobRole: 'technician' },
      { factoryOrgUnitId: 'assy', jobRole: 'supervisor' }
    ])
    const production = rows.find(row => row.unit.id === 'prod')
    expect(production?.registered).toBe(2)
    expect(production?.byRole.technician).toBe(1)
  })

  it('bubbles a branch role count up to the parent', () => {
    const rows = buildHeadcountRows(units, [])
    const kids = new Map([['prod', rows.filter(row => row.unit.id === 'assy')]])
    const parents = new Map(rows.map(row => [row.unit.id, row.treeParentId]))
    const next = writeHeadcountRole({}, 'assy', 'technician', '10', true, kids, parents)
    expect(next[headcountRoleKey('assy', 'technician')]).toBe('10')
    expect(next[headcountRoleKey('prod', 'technician')]).toBe('10')
    expect(roleSum(next, 'prod')).toBe(10)
  })

  it('stores the role sum as the department total', () => {
    const rows = buildHeadcountRows(units, [])
    const draft = {
      [headcountRoleKey('assy', 'technician')]: '8',
      [headcountRoleKey('assy', 'supervisor')]: '2'
    }
    expect(headcountDraftToMap(rows, draft).assy).toBe(10)
  })
})
