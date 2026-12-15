import { describe, expect, it } from 'vitest'
import { dateInPeriod, monthsInPeriod, periodFromMonth, periodFromRange, shiftYm } from './appPeriod'

describe('app period', () => {
  it('shifts across the year boundary', () => {
    expect(shiftYm(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
    expect(shiftYm(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
  })

  it('uses the full month unless a range is set', () => {
    const month = periodFromMonth(2026, 12)
    expect(month).toMatchObject({ mode: 'month', from: '2026-12-01', to: '2026-12-31' })
    expect(dateInPeriod('2026-12-14', month)).toBe(true)
    expect(dateInPeriod('2026-11-30', month)).toBe(false)
  })

  it('orders a reversed range and lists every month it touches', () => {
    const range = periodFromRange('2026-12-10', '2026-11-20')
    expect(range).toMatchObject({ mode: 'range', year: 2026, month: 11, from: '2026-11-20', to: '2026-12-10' })
    expect(monthsInPeriod(range!)).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 }
    ])
  })
})
