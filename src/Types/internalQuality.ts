import type { QualityNote8D, QualityNoteStatus } from './qualityNote'

/** حالة المشكلة من ناحية التصنيف التشغيلي (مش حالة الدراسة). */
export type InternalQualityProblemCase = 'individual' | 'recurring' | 'safety'

export const INTERNAL_QUALITY_PROBLEM_CASES: InternalQualityProblemCase[] = [
  'individual',
  'recurring',
  'safety'
]

export type InternalQualityIssue = {
  id: string
  issueNumber: number | null
  problemType: string
  problem: string
  reportingWorkshop: string
  reportingOrgUnitId: string | null
  problemCase: InternalQualityProblemCase
  vehicleModelIds: string[]
  firstReportedAt: string
  status: QualityNoteStatus
  studyNotes: string
  study8d: QualityNote8D
  studyCount: number
  lastStudyAt: string | null
  createdAt: string
  updatedAt: string
}

export type InternalQualityIssueInput = {
  problemType: string
  problem: string
  reportingWorkshop: string
  reportingOrgUnitId?: string | null
  problemCase: InternalQualityProblemCase
  vehicleModelIds: string[]
  firstReportedAt: string
}

export type InternalQualityStudyPatch = {
  status: QualityNoteStatus
  studyNotes: string
  study8d: QualityNote8D
  studyCount: number
  lastStudyAt: string | null
}
