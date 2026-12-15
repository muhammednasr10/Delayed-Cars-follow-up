import { describe, expect, it } from 'vitest'
import { isCurrentlySuspended, isCurrentRosterEmployee, isFormerEmployee } from './employeeRoster'

describe('isCurrentlySuspended', () => {
  it('includes temporary suspension and an inactive record still marked active', () => {
    expect(isCurrentlySuspended({ isActive: false, employmentStatus: 'suspended' })).toBe(true)
    expect(isCurrentlySuspended({ isActive: false, employmentStatus: 'active' })).toBe(true)
  })

  it('leaves people already gone, on leave, or still working', () => {
    expect(isCurrentlySuspended({ isActive: false, employmentStatus: 'resigned' })).toBe(false)
    expect(isCurrentlySuspended({ isActive: false, employmentStatus: 'terminated' })).toBe(false)
    expect(isCurrentlySuspended({ isActive: false, employmentStatus: 'on_leave' })).toBe(false)
    expect(isCurrentlySuspended({ isActive: true, employmentStatus: 'active' })).toBe(false)
  })

  it('treats resigned and terminated as former employees', () => {
    expect(isFormerEmployee({ employmentStatus: 'resigned' })).toBe(true)
    expect(isCurrentRosterEmployee({ employmentStatus: 'suspended' })).toBe(true)
    expect(isCurrentRosterEmployee({ employmentStatus: 'resigned' })).toBe(false)
  })
})
