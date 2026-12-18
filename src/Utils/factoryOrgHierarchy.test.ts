import { describe, expect, it } from 'vitest'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { followUpTeamEmployeeIds, followUpTeamSide, formatFollowUpTeam, parseFollowUpTeamNames } from './factoryOrgHierarchy'

function unit(id: string, name: string, kind: FactoryOrgUnit['unitKind'], parentId: string | null = null): FactoryOrgUnit {
  return { id, name, parentId, unitKind: kind, sortOrder: 1, isActive: true }
}

const units = [
  unit('prod', 'إدارة الإنتاج', 'administration'),
  unit('prod-line', 'التجميع', 'section', 'prod'),
  unit('qual', 'إدارة الجودة', 'administration'),
  unit('qual-a', 'تريم أ', 'section', 'qual'),
  unit('eng', 'الإدارة الهندسية', 'administration'),
  unit('eng-proc', 'العمليات', 'section', 'eng'),
  unit('wh', 'إدارة المخازن', 'administration'),
  unit('plan', 'إدارة التخطيط', 'administration'),
  unit('maint', 'إدارة الصيانة', 'administration')
]

describe('followUpTeamSide', () => {
  it('groups a section by its administration', () => {
    expect(followUpTeamSide('prod-line', units)).toBe('production')
    expect(followUpTeamSide('qual-a', units)).toBe('quality')
    expect(followUpTeamSide('eng-proc', units)).toBe('engineering')
    expect(followUpTeamSide('wh', units)).toBe('warehouse')
    expect(followUpTeamSide('plan', units)).toBe('planning')
    expect(followUpTeamSide('maint', units)).toBe('maintenance')
    expect(followUpTeamSide('missing', units)).toBeNull()
  })

  it('keeps several people from the same administration on one line', () => {
    const text = formatFollowUpTeam(
      [
        { id: '1', fullName: 'أحمد', factoryOrgUnitId: 'qual-a' },
        { id: '2', fullName: 'سارة', factoryOrgUnitId: 'qual' },
        { id: '3', fullName: 'محمد', factoryOrgUnitId: 'prod-line' }
      ],
      ['1', '2', '3'],
      units,
      {
        production: 'إنتاج',
        quality: 'جودة',
        engineering: 'هندسية',
        warehouse: 'المخازن',
        planning: 'التخطيط',
        maintenance: 'الصيانة'
      }
    )
    expect(text).toBe('إنتاج: محمد\nجودة: أحمد، سارة')
    expect(parseFollowUpTeamNames(text)).toEqual(['محمد', 'أحمد', 'سارة'])
    expect(
      followUpTeamEmployeeIds(text, [
        { id: '1', fullName: 'أحمد' },
        { id: '3', fullName: 'محمد' },
        { id: '9', fullName: 'غير موجود' }
      ])
    ).toEqual(['1', '3'])
  })
})
