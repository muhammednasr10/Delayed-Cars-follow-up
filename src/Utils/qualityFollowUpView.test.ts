import { findFollowUpRepeat, followUpFilterOptions, followUpRanks, followUpStats, indexFollowUpRows, visibleFollowUpRows, type FollowUpViewContext } from './qualityFollowUpView'
import type { QualityFollowUpRow } from './qualityFollowUpSheet'

const row = (patch: Partial<QualityFollowUpRow>): QualityFollowUpRow => ({
  canNo: '',
  model: 'All',
  problem: 'صوت',
  defectType: '',
  defectPart: '',
  problemClass: '',
  rootCause: '',
  reportStations: '',
  reportRejects: '',
  stations: '',
  assemblyStation: '',
  targetQty: '120',
  actionStart: '',
  caseId: 'FU-004',
  targetClosure: '',
  inspectedQty: '',
  actionCount: '',
  previousAction: '',
  rejectedQty: '',
  lastRecurrence: '',
  status: '',
  actualClosure: '',
  statusOverride: '',
  ...patch
})

const ctx: FollowUpViewContext = {
  actions: {},
  exitDays: [],
  exitReady: false,
  models: [],
  pageTarget: null,
  modelTargets: {},
  rejectedLimit: 3,
  rejectedScope: 'total',
  today: '2026-12-16'
}

const openFilters = { query: '', stat: null, models: [], statuses: [], classes: [], stations: [] }

describe('quality follow-up view', () => {
  it('counts an over-limit row as open and rejected', () => {
    const indexed = indexFollowUpRows([row({ rejectedQty: '5', problemClass: 'safety' })], ctx)
    expect(followUpStats(indexed)).toEqual({ open: 1, rejected: 1, study: 0, closed: 0 })
    expect(visibleFollowUpRows(indexed, { ...openFilters, stat: 'rejected' })).toHaveLength(1)
    expect(visibleFollowUpRows(indexed, { ...openFilters, stat: 'study' })).toHaveLength(0)
  })

  it('keeps the other class counts when one class is selected', () => {
    const indexed = indexFollowUpRows(
      [row({ caseId: 'A', problemClass: 'safety' }), row({ caseId: 'B', problemClass: 'appearance', model: 'X' })],
      ctx
    )
    const options = followUpFilterOptions(indexed, { ...openFilters, classes: ['safety'] }, {
      status: value => value,
      problemClass: value => value
    })
    expect(options.classes.map(option => option.value).sort()).toEqual(['appearance', 'safety'])
    expect(visibleFollowUpRows(indexed, { ...openFilters, classes: ['safety'] }).map(item => item.row.caseId)).toEqual(['A'])
  })

  it('uses a model target before the shared target', () => {
    const indexed = indexFollowUpRows([row({ model: 'X70', targetQty: '10' })], { ...ctx, pageTarget: 100, modelTargets: { X70: 20 } })
    expect(indexed[0]?.view.target).toBe(20)
  })

  it('marks an open case late when the closure date has passed', () => {
    const indexed = indexFollowUpRows([row({ targetClosure: '01 Dec 2026' })], ctx)
    expect(indexed[0]?.view.late).toBe(true)
    expect(indexFollowUpRows([row({ targetClosure: '01 Jan 2027' })], ctx)[0]?.view.late).toBe(false)
  })

  it('counts how many days the problem has been open', () => {
    const indexed = indexFollowUpRows([row({ actionStart: '14 Dec 2026' })], ctx)
    expect(indexed[0]?.view.ageDays).toBe(2)
  })

  it('ranks open defects and stations by rejected quantity', () => {
    const indexed = indexFollowUpRows(
      [
        row({
          caseId: 'A',
          defectType: 'خدش',
          rejectedQty: '4',
          reportStations: 'S1',
          reportRejects: JSON.stringify([{ station: 'S1', qty: '4' }])
        }),
        row({
          caseId: 'B',
          defectType: 'صوت',
          rejectedQty: '1',
          reportStations: 'S1',
          reportRejects: JSON.stringify([{ station: 'S1', qty: '1' }])
        })
      ],
      ctx
    )
    expect(followUpRanks(indexed).defects[0]).toEqual({ label: 'خدش', rejected: 4 })
    expect(followUpRanks(indexed).stations[0]).toEqual({ label: 'S1', rejected: 5 })
  })

  it('finds the same model, defect type, and part', () => {
    const existing = row({ caseId: 'A', model: 'X70', defectType: 'خدش', defectPart: 'باب' })
    expect(findFollowUpRepeat([existing], { model: 'X70', defectType: 'خدش', defectPart: 'باب' })?.caseId).toBe('A')
    expect(findFollowUpRepeat([existing], { caseId: 'A', model: 'X70', defectType: 'خدش', defectPart: 'باب' })).toBeNull()
  })
})
