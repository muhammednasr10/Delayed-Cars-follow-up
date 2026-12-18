import {
  applyFollowUpActions,
  carryFollowUpStudy,
  followUpColumnStatus,
  followUpCorrectiveText,
  followUpLastStudyTeamText,
  nextFollowUpActionRound,
  followUpRowKey,
  followUpStudies,
  followUpVerificationOpensNewStudy,
  nextFollowUpStep,
  followUpStudyChanges,
  stampChangedStudySteps,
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

  it('sets the action start on the day corrective actions are first saved', () => {
    const changes = followUpStudyChanges(
      row({}),
      { status: 'under_study', study8d: { ...EMPTY_QUALITY_NOTE_8D, d5Corrective: 'تغيير الجوان' } },
      '2026-12-18'
    )
    expect(changes.actionStart).toBe('18 Dec 2026')
    expect(changes.actionCount).toBe('1')
  })

  it('keeps an action start that is already written', () => {
    const changes = followUpStudyChanges(
      row({ actionStart: '03 Dec 2026' }),
      { status: 'under_study', study8d: { ...EMPTY_QUALITY_NOTE_8D, d5Corrective: 'تغيير الجوان' } },
      '2026-12-18'
    )
    expect(changes.actionStart).toBeUndefined()
  })

  it('fills a missing action start when corrective actions were saved earlier', () => {
    const changes = followUpStudyChanges(
      row({}),
      { status: 'under_study', study8d: { ...EMPTY_QUALITY_NOTE_8D, d5Corrective: 'تغيير الجوان' } },
      '2026-12-18'
    )
    expect(changes.actionStart).toBe('18 Dec 2026')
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

describe('stampChangedStudySteps', () => {
  it('stamps only the step whose text changed', () => {
    const previous = { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق' }
    const next = { ...previous, d2Problem: 'صوت' }
    const stamps = stampChangedStudySteps(previous, next, { d1Team: '2026-12-01T10:00:00.000Z' }, '2026-12-18T17:30:00.000Z')
    expect(stamps.d1Team).toBe('2026-12-01T10:00:00.000Z')
    expect(stamps.d2Problem).toBe('2026-12-18T17:30:00.000Z')
  })
})

describe('followUpStudies', () => {
  it('shows one study when only the current 8D record exists', () => {
    expect(followUpStudies({ study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'جودة: أحمد' } })).toHaveLength(1)
    expect(followUpStudies({})).toHaveLength(0)
  })

  it('reads the team from the latest study', () => {
    expect(
      followUpLastStudyTeamText({
        studies: [
          {
            id: '1',
            savedAt: '2026-12-01',
            study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'جودة: أحمد' },
            studyNotes: null,
            status: 'under_study'
          },
          {
            id: '2',
            savedAt: '2026-12-18',
            study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'جودة: سارة' },
            studyNotes: null,
            status: 'under_study'
          }
        ]
      })
    ).toBe('جودة: سارة')
  })
})

describe('carryFollowUpStudy', () => {
  it('copies the working steps and leaves verification empty', () => {
    const carried = carryFollowUpStudy({
      ...EMPTY_QUALITY_NOTE_8D,
      d1Team: 'جودة: أحمد',
      d2Problem: 'صوت',
      d3Containment: 'عزل',
      d5Corrective: 'تغيير الجوان',
      d6Implement: 'تحقق قديم',
      d8Congratulate: 'إغلاق'
    })
    expect(carried.d1Team).toBe('جودة: أحمد')
    expect(carried.d5Corrective).toBe('تغيير الجوان')
    expect(carried.d6Implement).toBe('')
    expect(carried.d8Congratulate).toBe('')
    expect(followUpCorrectiveText(carried)).toBe('تغيير الجوان')
  })

  it('numbers the next action only after a start date exists', () => {
    expect(nextFollowUpActionRound(row({ actionStart: '03 Dec 2026', actionCount: '1' }))).toBe(2)
    expect(nextFollowUpActionRound(row({ actionStart: '', actionCount: '' }))).toBe(1)
  })
})

describe('nextFollowUpStep', () => {
  const row = { problem: 'صوت', rootCause: 'لحام' }
  it('opens the following 8D step', () => {
    expect(nextFollowUpStep(EMPTY_QUALITY_NOTE_8D, row)?.code).toBe('D1')
    expect(nextFollowUpStep({ ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق' }, row)?.code).toBe('D2')
    expect(nextFollowUpStep({ ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق', d2Problem: 'تفصيلة', d3Containment: 'عزل' }, row)?.code).toBe('D4')
  })

  it('asks for a new study when verification is done and rejects remain', () => {
    const verified = {
      ...EMPTY_QUALITY_NOTE_8D,
      d1Team: 'فريق',
      d2Problem: 'تفصيلة',
      d3Containment: 'عزل',
      d4RootCause: 'سبب',
      d5Corrective: 'إجراء',
      d6Implement: 'اتراجع'
    }
    expect(nextFollowUpStep(verified, row)?.code).toBe('D7')
    expect(followUpVerificationOpensNewStudy(verified, row, 3)).toBe(true)
    expect(followUpVerificationOpensNewStudy(verified, row, 0)).toBe(false)
  })
})

describe('followUpColumnStatus', () => {
  const base = {
    problem: 'صوت',
    rootCause: 'لحام',
    inspected: 10,
    target: 120,
    rejected: 2
  }

  it('starts as a new problem', () => {
    expect(followUpColumnStatus(base)).toEqual({ kind: 'new' })
  })

  it('stays a new problem until the work team is written', () => {
    expect(followUpColumnStatus({ ...base, studyStarted: true })).toEqual({ kind: 'new' })
    expect(
      followUpColumnStatus({
        ...base,
        study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق الجودة' }
      })
    ).toEqual({ kind: 'study', step: 'D1' })
  })

  it('shows the latest written 8D step', () => {
    expect(
      followUpColumnStatus({
        ...base,
        study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق', d2Problem: 'صوت', d3Containment: 'عزل' }
      })
    ).toEqual({ kind: 'study', step: 'D3' })
  })

  it('closes when inspected reaches the target and nothing was rejected', () => {
    expect(followUpColumnStatus({ ...base, inspected: 120, rejected: 0, studyStarted: true })).toEqual({ kind: 'closed' })
  })

  it('stays open when a single car was rejected', () => {
    expect(
      followUpColumnStatus({
        ...base,
        inspected: 130,
        rejected: 1,
        study8d: { ...EMPTY_QUALITY_NOTE_8D, d1Team: 'فريق الجودة' }
      })
    ).toEqual({
      kind: 'study',
      step: 'D1'
    })
  })
})
