import { EMPTY_QUALITY_NOTE_8D, type QualityNote8D, type QualityNoteStatus, type QualityNoteStudyPatch } from '../Types/qualityNote'
import { type QualityFollowUpRow } from './qualityFollowUpSheet'
import { formatFollowUpDay } from './qualityFollowUpInspected'
import { fishboneCauseSummary, fishboneCorrectiveText, parseQualityNoteFishbone, qualityNoteFishboneHasCauses } from './qualityNoteFishbone'

const STORAGE_KEY = 'afa-quality-follow-up-actions-v1'
const CASES_KEY = 'afa-quality-follow-up-cases-v1'

export type FollowUpStepStamps = Partial<Record<keyof QualityNote8D, string>>

export type FollowUpStudyEntry = {
  id: string
  savedAt: string
  study8d: QualityNote8D
  studyNotes: string | null
  status: QualityNoteStatus
  stepSavedAt?: FollowUpStepStamps
  /** بيانات الدراسة السابقة لملء الخطوات الفاضية، ومن غير ما تتحسب مكتوبة. */
  carried?: QualityNote8D
}

export type FollowUpActionRecord = {
  deleted?: boolean
  patch?: Partial<QualityFollowUpRow>
  studyNotes?: string | null
  study8d?: QualityNote8D
  studyStatus?: QualityNoteStatus
  studyStarted?: boolean
  studies?: FollowUpStudyEntry[]
  stepSavedAt?: FollowUpStepStamps
  studySavedAt?: string
}

const STUDY_KEYS = Object.keys(EMPTY_QUALITY_NOTE_8D) as (keyof QualityNote8D)[]

/** يحفظ وقت الخطوة لما نصها يتغير، ويمسح الوقت لو الخطوة اتفصّت. */
export function stampChangedStudySteps(
  previous: QualityNote8D | undefined,
  next: QualityNote8D,
  stamps: FollowUpStepStamps | undefined,
  nowIso: string
): FollowUpStepStamps {
  const result: FollowUpStepStamps = { ...stamps }
  for (const key of STUDY_KEYS) {
    const before = previous?.[key]?.trim() ?? ''
    const after = next[key].trim()
    if (!after) {
      delete result[key]
      continue
    }
    if (before !== after) result[key] = nowIso
  }
  return result
}

function studyHasContent(study?: QualityNote8D): boolean {
  if (!study) return false
  return (Object.keys(EMPTY_QUALITY_NOTE_8D) as (keyof QualityNote8D)[]).some(key => study[key].trim().length > 0)
}

/** نص فريق آخر دراسة اتعملت للمشكلة. */
export function followUpLastStudyTeamText(action?: FollowUpActionRecord): string {
  const studies = followUpStudies(action)
  return studies[studies.length - 1]?.study8d.d1Team.trim() ?? ''
}

/** الدراسات المحفوظة. الدراسة القديمة اللي متسجلة مرة واحدة تظهر كدراسة رقم 1. */
export function followUpStudies(action?: FollowUpActionRecord): FollowUpStudyEntry[] {
  if (action?.studies && action.studies.length > 0) return action.studies
  if (!studyHasContent(action?.study8d)) return []
  return [
    {
      id: 'legacy',
      savedAt: '',
      study8d: { ...EMPTY_QUALITY_NOTE_8D, ...action?.study8d },
      studyNotes: action?.studyNotes ?? null,
      status: action?.studyStatus ?? 'under_study'
    }
  ]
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

/** أول خطوة لسه متكتبتش. D5 تتأجل لحد ما يخلص تحليل السبب. */
export function nextFollowUpStep(
  study: QualityNote8D | undefined,
  row: { problem: string; rootCause: string }
): { key: keyof QualityNote8D; code: string } | null {
  const source = study ?? EMPTY_QUALITY_NOTE_8D
  for (const step of STUDY_STEPS) {
    if (stepWasWritten(source, step.key, row)) continue
    if (step.key === 'd5Corrective' && !stepWasWritten(source, 'd4RootCause', row)) continue
    return step
  }
  return null
}

/** التحقق اتكتب ولسه فيه مرفوض، فالخطوة الجاية دراسة جديدة مش D7. */
export function followUpVerificationOpensNewStudy(
  study: QualityNote8D | undefined,
  row: { problem: string; rootCause: string },
  rejected: number
): boolean {
  return rejected > 0 && nextFollowUpStep(study, row)?.key === 'd7Prevent'
}

export function followUpColumnStatus(input: {
  study8d?: QualityNote8D
  studyStarted?: boolean
  problem: string
  rootCause: string
  inspected: number | null
  target: number | null
  rejected: number | null
}): FollowUpColumnStatus {
  const reachedTarget = input.target != null && input.inspected != null && input.inspected >= input.target
  if (reachedTarget && (input.rejected ?? 0) < 1) return { kind: 'closed' }
  const step = writtenStudyStep(input.study8d, input)
  if (step) return { kind: 'study', step }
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
  const correctiveStart = missingCorrectiveStart(row, { study8d: patch.study8d }, todayIso)
  return {
    statusOverride: patch.status === 'closed' ? 'Closed' : 'Under study',
    ...(rootCause ? { rootCause } : {}),
    ...(patch.status === 'closed' ? { actualClosure: row.actualClosure || formatFollowUpDay(todayIso) } : {}),
    ...(correctiveStart ? { actionStart: correctiveStart, actionCount: row.actionCount.trim() || '1' } : {})
  }
}

/** تاريخ بداية الإجراء لو الإجراءات التصحيحية موجودة والتاريخ لسه فاضي. */
export function missingCorrectiveStart(
  row: Pick<QualityFollowUpRow, 'actionStart'>,
  action: FollowUpActionRecord | undefined,
  todayIso: string
): string | null {
  if (row.actionStart.trim()) return null
  const studies = followUpStudies(action)
  const saved = studies.find(item => followUpCorrectiveText(item.study8d))
  const text = followUpCorrectiveText(saved?.study8d) || followUpCorrectiveText(action?.study8d)
  if (!text) return null
  const raw = saved?.stepSavedAt?.d5Corrective || saved?.stepSavedAt?.d4RootCause || saved?.savedAt || todayIso
  const formatted = formatFollowUpDay(raw)
  return formatted.trim() || formatFollowUpDay(todayIso)
}

export function followUpCorrectiveText(study?: QualityNote8D): string {
  if (!study) return ''
  const written = study.d5Corrective.trim()
  if (written && !written.startsWith('{') && !written.startsWith('[')) return written
  return fishboneCorrectiveText(parseQualityNoteFishbone(study.d4RootCause)).trim() || written
}

/** الدراسة الجديدة تاخد الفريق والمشكلة والاحتواء والسبب والإجراءات، والتحقق والإغلاق يفضلوا فاضيين. */
export function carryFollowUpStudy(study: QualityNote8D): QualityNote8D {
  return {
    ...EMPTY_QUALITY_NOTE_8D,
    d1Team: study.d1Team,
    d2Problem: study.d2Problem,
    d3Containment: study.d3Containment,
    d4RootCause: study.d4RootCause,
    d5Corrective: study.d5Corrective
  }
}

export function nextFollowUpActionRound(row: Pick<QualityFollowUpRow, 'actionCount' | 'actionStart'>): number {
  const current = Math.max(1, Math.floor(Number(row.actionCount) || 1))
  return row.actionStart.trim() ? current + 1 : current
}

export function studyDraftFor(row: QualityFollowUpRow, action?: FollowUpActionRecord): QualityNote8D {
  return {
    ...EMPTY_QUALITY_NOTE_8D,
    d2Problem: row.problem,
    d4RootCause: row.rootCause,
    ...action?.study8d
  }
}
