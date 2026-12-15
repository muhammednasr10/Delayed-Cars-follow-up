import { countAssemblyExitInspected, inspectedTargetClosure, parseFollowUpDate } from './qualityFollowUpInspected'

const models = [
  { id: 't7', name: 'T7 Pro', parentId: null },
  { id: 't7b', name: 'T7B', parentId: 't7' },
  { id: 't8', name: 'T8', parentId: null }
]

const days = [
  { modelId: 't7', workDate: '2026-12-02', quantity: 10 },
  { modelId: 't7', workDate: '2026-12-03', quantity: 20 },
  { modelId: 't7b', workDate: '2026-12-04', quantity: 5 },
  { modelId: 't8', workDate: '2026-12-03', quantity: 7 },
  { modelId: 't7', workDate: '2026-12-20', quantity: 100 }
]

describe('countAssemblyExitInspected', () => {
  it('parses the sheet date', () => {
    expect(parseFollowUpDate('03 Dec 2026')).toBe('2026-12-03')
  })

  it('sums every assembly model when the case says All', () => {
    expect(
      countAssemblyExitInspected(
        { model: 'All', actionStart: '03 Dec 2026', actualClosure: '' },
        days,
        models,
        '2026-12-15'
      )
    ).toBe(32)
  })

  it('counts every selected model', () => {
    expect(
      countAssemblyExitInspected(
        { model: 'T7 Pro، T8', actionStart: '03 Dec 2026', actualClosure: '' },
        days,
        models,
        '2026-12-15'
      )
    ).toBe(32)
  })

  it('counts a model and its variants only', () => {
    expect(
      countAssemblyExitInspected(
        { model: 'T7 Pro', actionStart: '03 Dec 2026', actualClosure: '' },
        days,
        models,
        '2026-12-15'
      )
    ).toBe(25)
  })

  it('finds the day inspected cars reach the target', () => {
    expect(
      inspectedTargetClosure(
        { model: 'All', actionStart: '03 Dec 2026', actualClosure: '' },
        days,
        models,
        32,
        '2026-12-15'
      )
    ).toEqual({ date: '2026-12-04', projected: false })
  })

  it('projects the closure date from the current exit pace', () => {
    expect(
      inspectedTargetClosure(
        { model: 'All', actionStart: '03 Dec 2026', actualClosure: '' },
        days,
        models,
        40,
        '2026-12-15'
      )
    ).toEqual({ date: '2026-12-19', projected: true })
  })

  it('stops at the actual closure date', () => {
    expect(
      countAssemblyExitInspected(
        { model: 'All', actionStart: '03 Dec 2026', actualClosure: '03 Dec 2026' },
        days,
        models,
        '2026-12-15'
      )
    ).toBe(27)
  })
})
