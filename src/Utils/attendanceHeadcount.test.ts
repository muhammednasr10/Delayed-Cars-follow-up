import { describe, expect, it } from 'vitest'
import { headcountRoleConflicts, orgHeadcountDenominator } from './attendanceHeadcount'

const units = [
  { id: 'prod', parentId: null },
  { id: 'body', parentId: 'prod' },
  { id: 'paint', parentId: 'prod' }
]

const all = [
  { id: 'b1', factoryOrgUnitId: 'body' },
  { id: 'b2', factoryOrgUnitId: 'body' },
  { id: 'p1', factoryOrgUnitId: 'paint' }
]

describe('org headcount denominator', () => {
  it('uses the branch number for that branch', () => {
    const result = orgHeadcountDenominator(all.filter(person => person.factoryOrgUnitId === 'body'), all, units, {
      body: 40,
      prod: 200
    })
    expect(result).toEqual({ total: 40, usedPlan: true })
  })

  it('uses the administration number when the whole administration is counted', () => {
    const result = orgHeadcountDenominator(all, all, units, { prod: 200 })
    expect(result).toEqual({ total: 200, usedPlan: true })
  })

  it('does not add the administration number on top of a branch number', () => {
    const result = orgHeadcountDenominator(all, all, units, { body: 40, prod: 200 })
    expect(result).toEqual({ total: 41, usedPlan: true })
  })

  it('warns when a parent role count does not match its branches', () => {
    const conflicts = headcountRoleConflicts(
      [
        { id: 'prod', childIds: ['body', 'paint'] },
        { id: 'body', childIds: [] },
        { id: 'paint', childIds: [] }
      ],
      (unitId, role) => {
        if (role !== 'technician') return null
        if (unitId === 'prod') return 100
        if (unitId === 'body') return 40
        return null
      },
      ['technician']
    )
    expect(conflicts).toEqual([{ unitId: 'prod', role: 'technician', parentCount: 100, childrenSum: 40 }])
  })

  it('does not apply an administration number to one branch', () => {
    const body = all.filter(person => person.factoryOrgUnitId === 'body')
    const result = orgHeadcountDenominator(body, all, units, { prod: 200 })
    expect(result).toEqual({ total: body.length, usedPlan: false })
  })
})
