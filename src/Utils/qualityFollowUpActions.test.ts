import {
  applyFollowUpActions,
  followUpColumnStatus,
  followUpRowKey,
  followUpStudyChanges,
  nextFollowUpCaseId
} from './qualityFollowUpActions'
import { EMPTY_QUALITY_NOTE_8D } from '../Types/qualityNote'
import { serializeQualityNoteFishbone } from './qualityNoteFishbone'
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
  status: 'Open - monitoring',
  actualClosure: '',
  statusOverride: '',
  ...patch
})

describe('applyFollowUpActions', () => {
  it('overlays edits and hides deleted cases', () => {
    const rows = [row({}), row({ caseId: 'FU-005', problem: 'قطع' })]
    const next = applyFollowUpActions(rows, {
      [followUpRowKey(rows[0]!)]: { patch: { statusOverride: 'Closed' } },
      [followUpRowKey(rows[1]!)]: { deleted: true }
    })
    expect(next).toHaveLength(1)
    expect(next[0]?.statusOverride).toBe('Closed')
    expect(next[0]?.caseId).toBe('FU-004')
  })

  it('starts a numbered action from the study date', () => {
    const changes = followUpStudyChanges(
      row({ actionStart: '03 Dec 2026' }),
      {
        status: 'under_study',
        followUpAction: { kind: 'round', round: 2, date: '2026-12-15' }
      },
      '2026-12-15'
    )
    expect(changes.statusOverride).toBe('Action 2')
    expect(changes.actionStart).toBe('15 Dec 2026')
    expect(changes.actionCount).toBe('2')
    expect(changes.previousAction).toBe('03 Dec 2026')
    expect(changes.actionHistory).toEqual([{ round: '1', date: '03 Dec 2026' }])
  })

  it('writes the fishbone causes into the table root cause', () => {
    const diagram = serializeQualityNoteFishbone({
      v: 1,
      causes: {
        man: [{ text: 'تدريب ناقص', action: 'إعادة تدريب' }],
        machine: [],
        method: [{ text: 'تسلسل خطأ', action: '' }],
        material: [],
        measurement: [],
        environment: []
      }
    })
    const changes = followUpStudyChanges(
      row({}),
      { status: 'under_study', study8d: { ...EMPTY_QUALITY_NOTE_8D, d4RootCause: diagram } },
      '2026-12-15'
    )
    expect(changes.rootCause).toBe('تدريب ناقص، تسلسل خطأ')
  })
})

describe('nextFollowUpCaseId', () => {
  it('starts at P-001 and continues after the highest code', () => {
    expect(nextFollowUpCaseId([])).toBe('P-001')
    expect(nextFollowUpCaseId([{ caseId: 'P-001' }, { caseId: 'P-004' }])).toBe('P-005')
  })
})

describe('followUpColumnStatus', () => {
  const base = {
    problem: 'صوت',
    rootCause: 'لحام',
    inspected: 10,
    target: 120,
    rejected: 2,
    rejectedLimit: 5
  }

  it('starts as a new problem', () => {
    expect(followUpColumnStatus(base)).toEqual({ kind: 'new' })
  })

  it('becomes under study after the badge is opened', () => {
    expect(followUpColumnStatus({ ...base, studyStarted: true })).toEqual({ kind: 'study', step: null })
  })

  it('shows the latest written 8D step', () => {
    expect(
      followUpColumnStatus({
        ...base,
        study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق', d2Problem: 'صوت', d3Containment: 'عزل' }
      })
    ).toEqual({ kind: 'study', step: 'D3' })
  })

  it('closes when inspected reaches the target and rejected stays under the limit', () => {
    expect(followUpColumnStatus({ ...base, inspected: 120, studyStarted: true })).toEqual({ kind: 'closed' })
  })

  it('stays open when rejected reaches the limit', () => {
    expect(followUpColumnStatus({ ...base, inspected: 130, rejected: 5, studyStarted: true })).toEqual({
      kind: 'study',
      step: null
    })
  })
})
