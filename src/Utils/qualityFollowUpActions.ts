import { EMPTY_QUALITY_NOTE_8D, type QualityNote8D, type QualityNoteStatus, type QualityNoteStudyPatch } from '../Types/qualityNote'
import { type QualityFollowUpRow } from './qualityFollowUpSheet'
import { formatFollowUpDay } from './qualityFollowUpInspected'
import { fishboneCauseSummary, parseQualityNoteFishbone, qualityNoteFishboneHasCauses } from './qualityNoteFishbone'

const STORAGE_KEY = 'afa-quality-follow-up-actions-v1'
const CASES_KEY = 'afa-quality-follow-up-cases-v1'

export type FollowUpActionRecord = {
  deleted?: boolean
  patch?: Partial<QualityFollowUpRow>
  studyNotes?: string | null
  study8d?: QualityNote8D
  studyStatus?: QualityNoteStatus
  studyStarted?: boolean
}

const STUDY_STEPS: { key: keyof QualityNote8D; code: string }[] = [
  { key: 'd1Team', code: 'D1' },
  { key: 'd2Problem', code: 'D2' },
  { key: 'd3Containment', code: 'D3' },
  { key: 'd4RootCause', code: 'D4' },
  { key: 'd5Corrective', code: 'D5' },
  { key: 'd6Implement', code: 'D6' },
  { key: 'd7Prevent', code: 'D7' },
  { key: 'd8Congratulate', code: 'D8' }
]

export type FollowUpColumnStatus =
  | { kind: 'new' }
  | { kind: 'study'; step: string | null }
  | { kind: 'closed' }

function stepWasWritten(study: QualityNote8D, key: keyof QualityNote8D, row: { problem: string; rootCause: string }): boolean {
  const value = study[key].trim()
  if (!value) return false
  if (key === 'd2Problem' && value === row.problem.trim()) return false
  if (key === 'd4RootCause' && value === row.rootCause.trim()) return false
  if (key === 'd4RootCause' && (value.startsWith('{') || value.startsWith('['))) {
    return qualityNoteFishboneHasCauses(parseQualityNoteFishbone(value))
  }
  return true
}

/** آخر خطوة 8D اتكتبت فعلاً، من غير النص المنسوخ من المشكلة أو السبب. */
export function writtenStudyStep(study: QualityNote8D | undefined, row: { problem: string; rootCause: string }): string | null {
  if (!study) return null
  let step: string | null = null
  for (const item of STUDY_STEPS) {
    if (stepWasWritten(study, item.key, row)) step = item.code
  }
  return step
}

export function followUpColumnStatus(input: {
  study8d?: QualityNote8D
  studyStarted?: boolean
  problem: string
  rootCause: string
  inspected: number | null
  target: number | null
  rejected: number | null
  rejectedLimit: number | null
}): FollowUpColumnStatus {
  const reachedTarget = input.target != null && input.inspected != null && input.inspected >= input.target
  const rejectedOk = input.rejectedLimit != null && input.rejected != null && input.rejected < input.rejectedLimit
  if (reachedTarget && rejectedOk) return { kind: 'closed' }
  const step = writtenStudyStep(input.study8d, input)
  if (step) return { kind: 'study', step }
  if (input.studyStarted) return { kind: 'study', step: null }
  return { kind: 'new' }
}

export function followUpRowKey(row: Pick<QualityFollowUpRow, 'caseId' | 'problem'>): string {
  return row.caseId.trim() || row.problem.trim()
}

export function loadFollowUpActions(): Record<string, FollowUpActionRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, FollowUpActionRecord>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveFollowUpActions(actions: Record<string, FollowUpActionRecord>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(actions))
}

export function loadFollowUpCases(): QualityFollowUpRow[] {
  try {
    const raw = localStorage.getItem(CASES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as QualityFollowUpRow[]
    return Array.isArray(parsed) ? parsed.filter(row => row?.problem?.trim()) : []
  } catch {
    return []
  }
}

export function saveFollowUpCases(rows: QualityFollowUpRow[]) {
  localStorage.setItem(CASES_KEY, JSON.stringify(rows))
}

export function nextFollowUpCaseId(rows: { caseId: string }[]): string {
  const nums = rows.map(row => {
    const match = row.caseId.match(/(\d+)\s*$/)
    return match ? Number(match[1]) : 0
  })
  const next = Math.max(0, ...nums) + 1
  return `P-${String(next).padStart(3, '0')}`
}

export function applyFollowUpActions(
  rows: QualityFollowUpRow[],
  actions: Record<string, FollowUpActionRecord>
): QualityFollowUpRow[] {
  return rows.flatMap(row => {
    const action = actions[followUpRowKey(row)]
    if (!action) return [row]
    if (action.deleted) return []
    return [{ ...row, ...action.patch }]
  })
}

export function followUpStudyChanges(
  row: QualityFollowUpRow,
  patch: QualityNoteStudyPatch,
  todayIso: string
): Partial<QualityFollowUpRow> {
  const plainCause = patch.study8d?.d4RootCause.trim() ?? ''
  const rootCause =
    plainCause.startsWith('{') || plainCause.startsWith('[')
      ? fishboneCauseSummary(parseQualityNoteFishbone(plainCause))
      : plainCause
  const action = patch.followUpAction
  if (action) {
    const start = formatFollowUpDay(action.date)
    const round = Math.max(1, Math.floor(action.round))
    const next: Partial<QualityFollowUpRow> = {
      statusOverride: action.kind === 'new' ? 'New action' : `Action ${round}`,
      actionStart: start,
      actionCount: action.kind === 'new' ? '' : String(round),
      ...(rootCause ? { rootCause } : {})
    }
    if (row.actionStart.trim() && row.actionStart.trim() !== start) {
      next.previousAction = row.actionStart.trim()
      next.actionHistory = [
        ...(row.actionHistory ?? []),
        { round: row.actionCount.trim() || '1', date: row.actionStart.trim() }
      ]
    }
    return next
  }
  return {
    statusOverride: patch.status === 'closed' ? 'Closed' : 'Under study',
    ...(rootCause ? { rootCause } : {}),
    ...(patch.status === 'closed' ? { actualClosure: row.actualClosure || formatFollowUpDay(todayIso) } : {})
  }
}

export function studyDraftFor(row: QualityFollowUpRow, action?: FollowUpActionRecord): QualityNote8D {
  return {
    ...EMPTY_QUALITY_NOTE_8D,
    d2Problem: row.problem,
    d4RootCause: row.rootCause,
    ...action?.study8d
  }
}
