import { EMPTY_QUALITY_NOTE_8D } from '../Types/qualityNote'
import { followUpRowKey } from './qualityFollowUpActions'
import { findFollowUpRepeat, followUpFilterOptions, followUpRanks, followUpStationChoices, followUpStats, indexFollowUpRows, visibleFollowUpRows, type FollowUpViewContext } from './qualityFollowUpView'
import type { Station } from '../Types/settings'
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
  today: '2026-12-16'
}

const openFilters = { query: '', stat: null, models: [], statuses: [], classes: [], stations: [] }

describe('followUpStationChoices', () => {
  it('keeps one quality point when the same code is stored under two names', () => {
    const station = (overrides: Partial<Station> & Pick<Station, 'id' | 'station_number' | 'station_name'>): Station => ({
      is_active: true,
      station_type: 'quality',
      ...overrides
    })
    const choices = followUpStationChoices([
      station({ id: '1', station_number: 'QP1', station_name: 'ST-12' }),
      station({ id: '2', station_number: 'QP1-L1', station_name: 'نقطة جودة تريم أ' }),
      station({ id: '3', station_number: 'QP2', station_name: 'St-24' }),
      station({ id: '4', station_number: 'QP2', station_name: 'نقطة جودة تريم ب' })
    ])
    expect(choices.inspection).toEqual(['QP1 · نقطة جودة تريم أ', 'QP2 · نقطة جودة تريم ب'])
  })
})

describe('quality follow-up view', () => {
  it('counts a single reject as open and rejected', () => {
    const indexed = indexFollowUpRows([row({ rejectedQty: '1', problemClass: 'safety' })], ctx)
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

  it('uses the problem target and falls back to 120', () => {
    expect(indexFollowUpRows([row({ targetQty: '10' })], ctx)[0]?.view.target).toBe(10)
    expect(indexFollowUpRows([row({ targetQty: '' })], ctx)[0]?.view.target).toBe(120)
  })

  it('counts saved studies on the row', () => {
    const problem = row({ caseId: 'P-061' })
    const indexed = indexFollowUpRows([problem], {
      ...ctx,
      actions: {
        [followUpRowKey(problem)]: {
          studies: [
            { id: '1', savedAt: '2026-12-01', study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق' }, studyNotes: null, status: 'under_study' },
            { id: '2', savedAt: '2026-12-18', study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق جديد' }, studyNotes: null, status: 'under_study' }
          ]
        }
      }
    })
    expect(indexed[0]?.view.studyCount).toBe(2)
    expect(indexFollowUpRows([problem], ctx)[0]?.view.studyCount).toBe(0)
  })

  it('shows the last appearance date without a forecast', () => {
    const indexed = indexFollowUpRows([row({ lastRecurrence: '18 Dec 2026', targetClosure: '01 Jan 2027' })], ctx)
    expect(indexed[0]?.view.closure).toEqual({ text: '18 Dec 2026', projected: false })
    expect(indexed[0]?.view.late).toBe(false)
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
