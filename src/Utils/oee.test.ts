import { describe, expect, it } from 'vitest'
import { formatOeePercent, oeeForWorkDay, oeeWorkedDays, summarizeOee, type OeeDayInput } from './oee'

function day(patch: Partial<OeeDayInput> = {}): OeeDayInput {
  return {
    workDate: '2026-12-16',
    dayType: 'work',
    plannedHours: 10,
    actualHours: 10,
    workDespiteVacation: false,
    stopMinutes: 0,
    exitProductivity: 40,
    repairProductivity: 0,
    ...patch
  }
}

describe('oeeForWorkDay', () => {
  it('is 100% when the line runs the full plan at the line rate with no repair', () => {
    const factors = oeeForWorkDay(day(), 4)
    expect(factors.availability).toBe(1)
    expect(factors.performance).toBe(1)
    expect(factors.quality).toBe(1)
    expect(factors.oee).toBe(1)
    expect(formatOeePercent(factors.oee)).toBe('100%')
  })

  it('drops availability by the recorded stop time', () => {
    const factors = oeeForWorkDay(day({ stopMinutes: 60, exitProductivity: 36 }), 4)
    expect(factors.operatingHours).toBe(9)
    expect(factors.availability).toBeCloseTo(0.9)
    expect(factors.performance).toBe(1)
  })

  it('measures performance against operating hours and the line rate', () => {
    const factors = oeeForWorkDay(day({ exitProductivity: 20 }), 4)
    expect(factors.performance).toBe(0.5)
  })

  it('treats Qasrawi repair deliveries as the quality loss', () => {
    const factors = oeeForWorkDay(day({ repairProductivity: 4 }), 4)
    expect(factors.good).toBe(36)
    expect(factors.quality).toBe(0.9)
    expect(factors.oee).toBe(0.9)
  })

  it('leaves performance blank when the line rate is missing', () => {
    const factors = oeeForWorkDay(day(), 0)
    expect(factors.availability).toBe(1)
    expect(factors.performance).toBeNull()
    expect(factors.oee).toBeNull()
  })
})

describe('oeeWorkedDays', () => {
  it('keeps finished work days and skips today, the future, and unused holidays', () => {
    const rows = oeeWorkedDays(
      [
        day({ workDate: '2026-12-16' }),
        day({ workDate: '2026-12-18' }),
        day({ workDate: '2026-12-19' }),
        day({ workDate: '2026-12-17', dayType: 'vacation', actualHours: 0 })
      ],
      4,
      '2026-12-18'
    )
    expect(rows.map(item => item.row.workDate)).toEqual(['2026-12-16'])
  })

  it('combines the month from the totals, not an average of daily percents', () => {
    const days = oeeWorkedDays(
      [day({ workDate: '2026-12-15', exitProductivity: 40 }), day({ workDate: '2026-12-16', stopMinutes: 60, exitProductivity: 18 })],
      4,
      '2026-12-18'
    )
    const month = summarizeOee(
      days.map(item => item.factors),
      4
    )
    expect(month.plannedHours).toBe(20)
    expect(month.operatingHours).toBe(19)
    expect(month.exit).toBe(58)
    expect(month.availability).toBeCloseTo(19 / 20)
    expect(month.performance).toBeCloseTo(58 / (19 * 4))
  })
})
