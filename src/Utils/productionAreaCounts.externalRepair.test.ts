import { describe, expect, it } from 'vitest'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import {
  externalRepairDepartments,
  externalRepairSections,
  externalRepairSiteForSelection,
  externalRepairSites,
  productionAreaOrgUnitId,
  resolveExternalRepairWorkforceUnitId,
  shopScopeOrgUnitId
} from './productionAreaCounts'

function unit(
  id: string,
  name: string,
  parentId: string | null,
  sortOrder = 0
): FactoryOrgUnit {
  return {
    id,
    name,
    parentId,
    unitKind: parentId ? 'section' : 'administration',
    sortOrder,
    isActive: true
  }
}

describe('externalRepairSites / departments', () => {
  const units = [
    unit('prod', 'الإنتاج', null),
    unit('repair', 'الإصلاح الخارجي', 'prod'),
    unit('ghab', 'غبور', 'repair', 1),
    unit('qasr', 'القصراوى', 'repair', 2),
    unit('g-final', 'ريبير نهائى', 'ghab', 1),
    unit('g-paint', 'إصلاح الدهان', 'ghab', 2),
    unit('g-delivery', 'التسليم النهائى', 'ghab', 3),
    unit('q-final', 'ريبير نهائى', 'qasr', 1),
    unit('legacy', 'C.S', 'repair', 9)
  ]
  units[8]!.isActive = false

  it('returns غبور / القصراوى as top tabs under الإصلاح الخارجي', () => {
    expect(externalRepairSites(units).map(u => u.id)).toEqual(['ghab', 'qasr'])
    expect(externalRepairSections(units).map(u => u.id)).toEqual(['ghab', 'qasr'])
  })

  it('returns every active department under a site, including الإصلاح النهائي', () => {
    const withFinal = [...units, unit('g-named', 'الإصلاح النهائي', 'ghab', 4)]
    expect(externalRepairDepartments(withFinal, 'ghab').map(u => u.id)).toEqual([
      'g-final',
      'g-paint',
      'g-delivery',
      'g-named'
    ])
  })

  it('keeps DM out of the repair sites and resolves it as its own area', () => {
    const withDm = [...units, unit('dm', 'DM', 'repair', 3)]
    expect(externalRepairSites(withDm).map(u => u.id)).toEqual(['ghab', 'qasr'])
    expect(externalRepairDepartments(withDm, 'repair').map(u => u.id)).not.toContain('dm')
    expect(productionAreaOrgUnitId(withDm, 'dm')).toBe('dm')
  })

  it('resolves site from a selected department', () => {
    expect(externalRepairSiteForSelection(units, 'g-paint')?.id).toBe('ghab')
    expect(externalRepairSiteForSelection(units, 'ghab')?.id).toBe('ghab')
  })

  it('scopes the open department away from assembly', () => {
    expect(shopScopeOrgUnitId(units, 'externalRepair', 'g-paint')).toBe('g-paint')
    expect(shopScopeOrgUnitId(units, 'assembly', 'g-paint')).toBeNull()
    expect(shopScopeOrgUnitId([...units, unit('dm', 'DM', 'repair', 3)], 'dm', null)).toBe('dm')
  })

  it('resolves workforce unit to the first department when a site is selected', () => {
    expect(resolveExternalRepairWorkforceUnitId(units, 'ghab')).toBe('g-final')
    expect(resolveExternalRepairWorkforceUnitId(units, 'g-paint')).toBe('g-paint')
  })

  it('treats القصراوي and القصراوى as the same site name', () => {
    const yeh = [
      unit('prod', 'الإنتاج', null),
      unit('repair', 'الإصلاح الخارجي', 'prod'),
      unit('qasr', 'القصراوي', 'repair', 1)
    ]
    expect(externalRepairSites(yeh).map(u => u.id)).toEqual(['qasr'])
  })

  it('matches legacy الإصلاح الخارجى parent name', () => {
    const legacy = [
      unit('prod', 'الإنتاج', null),
      unit('repair', 'الإصلاح الخارجى', 'prod'),
      unit('ghab', 'غبور', 'repair', 1)
    ]
    expect(externalRepairSites(legacy).map(u => u.id)).toEqual(['ghab'])
  })

  it('falls back to a top-level administration when the section is missing', () => {
    const topLevel = [
      unit('prod', 'الإنتاج', null),
      unit('final', 'الإصلاح النهائي', null),
      unit('ghab', 'غبور', 'final', 1),
      unit('qasr', 'القصراوى', 'final', 2),
      unit('g-final', 'ريبير نهائى', 'ghab', 1)
    ]
    topLevel[1]!.unitKind = 'administration'
    expect(externalRepairSites(topLevel).map(u => u.id)).toEqual(['ghab', 'qasr'])
    expect(externalRepairDepartments(topLevel, 'ghab').map(u => u.id)).toEqual(['g-final'])
  })

  it('returns empty when external repair is missing', () => {
    expect(externalRepairSites([unit('prod', 'الإنتاج', null)])).toEqual([])
  })
})
