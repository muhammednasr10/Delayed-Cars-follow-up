import type { Employee } from '../../Types/employee'
import { ConfirmDialog } from '../ConfirmDialog'
import { followUpRowKey, followUpStudies, type FollowUpActionRecord } from '../../Utils/qualityFollowUpActions'
import { followUpRejectedCount, followUpTargetQty, type QualityFollowUpRow } from '../../Utils/qualityFollowUpSheet'
import { followUpAsStudyNote, type FollowUpIndexedRow } from '../../Utils/qualityFollowUpView'
import { useQualityFollowUp } from '../../hooks/useQualityFollowUp'
import { QualityFollowUpEditModal } from './QualityFollowUpEditModal'
import { QualityFollowUpBoard } from './QualityFollowUpBoard'
import { QualityFollowUpTable } from './QualityFollowUpTable'
import { QualityNoteStudyModal } from './QualityNoteStudyModal'
import { QualityFollowUpTeamModal } from './QualityFollowUpTeamModal'
import { QualityFollowUpStudyLogModal } from './QualityFollowUpStudyLogModal'
import { QualityFollowUpStepModal } from './QualityFollowUpStepModal'
import { EMPTY_QUALITY_NOTE_8D } from '../../Types/qualityNote'

export function QualityFollowUpTab() {
  const page = useQualityFollowUp()

  return (
    <div className="space-y-4">
      <QualityFollowUpBoard
        defects={page.ranks.defects}
        stations={page.ranks.stations}
        stats={page.stats}
        statFilter={page.statFilter}
        onStat={key => page.setStatFilter(current => (current === key ? null : key))}
        query={page.query}
        onQuery={page.setQuery}
        shareError={page.shareError}
        loading={page.loading}
        onRefresh={() => void page.load()}
        onAdd={() => page.setAdding(true)}
        modelOptions={page.options.models}
        statusOptions={page.options.statuses}
        classOptions={page.options.classes}
        stationOptions={page.options.stations}
        modelFilter={page.modelFilter}
        statusFilter={page.statusFilter}
        classFilter={page.classFilter}
        stationFilter={page.stationFilter}
        onModel={page.setModelFilter}
        onStatus={page.setStatusFilter}
        onClass={page.setClassFilter}
        onStation={page.setStationFilter}
      />
      <QualityFollowUpTable
        items={page.visible}
        loading={page.loading}
        onStartStudy={item => page.openNextStudyStep(item.row)}
        onEdit={item => page.setEditing(item.row)}
        onStudy={item => page.setStudyLog(item.row)}
        onDelete={item => page.setDeleteTarget(item.row)}
      />
      <QualityFollowUpEditModal
        open={page.adding || page.editing != null}
        mode={page.adding ? 'add' : 'edit'}
        caseId={page.adding ? page.nextCaseId : page.editing?.caseId ?? ''}
        row={page.editing}
        models={page.vehicleModels}
        defectTypes={page.defectTypes}
        reportStations={page.stationChoices.inspection}
        inspectionStations={page.stationChoices.inspection}
        assemblyStations={page.stationChoices.assembly}
        employees={ownerEmployees(page.qualityEmployees, page.employees, page.editing?.ownerId)}
        existingCases={page.cases}
        onAddDefectType={page.addDefectType}
        onRemoveDefectType={page.removeDefectType}
        onClose={() => {
          page.setAdding(false)
          page.setEditing(null)
        }}
        onSave={draft => void page.saveDraft(draft)}
      />
      <QualityFollowUpStepModal
        open={page.stepTarget != null}
        code={page.stepTarget?.code ?? ''}
        stepKey={page.stepTarget?.stepKey ?? 'd2Problem'}
        problem={page.stepTarget?.row.defectType || page.stepTarget?.row.problem || ''}
        description={page.stepTarget ? followUpProblemColumnText(page.stepTarget.row) : ''}
        rejected={page.stepTarget ? followUpRejectedCount(page.stepTarget.row) : 0}
        sound={stepSoundCars(page.visible, page.stepTarget?.row)}
        target={stepTargetCars(page.visible, page.stepTarget?.row)}
        study8d={page.stepTarget?.study8d ?? EMPTY_QUALITY_NOTE_8D}
        carried={page.stepTarget?.carried}
        onClose={() => page.setStepTarget(null)}
        onSave={page.saveStepStudy}
        onNewStudy={page.startVerifiedStudy}
      />
      <QualityFollowUpTeamModal
        open={page.teamTarget != null}
        problem={page.teamTarget?.defectType || page.teamTarget?.problem || ''}
        employees={page.employees}
        orgUnits={page.orgUnits}
        initialTeam={page.teamSeed}
        onClose={page.closeTeamModal}
        onSave={team => {
          if (!page.teamTarget) return
          page.confirmStudyTeam(page.teamTarget, team)
        }}
      />
      <QualityFollowUpStudyLogModal
        open={page.studyLog != null}
        problem={page.studyLog?.defectType || page.studyLog?.problem || ''}
        rootCause={page.studyLog?.rootCause ?? ''}
        studies={page.studyLog ? followUpStudies(page.actions[followUpRowKey(page.studyLog)]) : []}
        onClose={() => page.setStudyLog(null)}
        onOpen={id => {
          if (!page.studyLog) return
          page.openLoggedStudy(page.studyLog, id)
        }}
        onNew={() => {
          if (!page.studyLog) return
          page.beginFollowUpStudy(page.studyLog)
        }}
      />
      <QualityNoteStudyModal
        open={page.studying != null}
        zIndexClass="z-[140]"
        stepSavedAt={
          page.studying
            ? studyNoteAction(page.actions[followUpRowKey(page.studying)], page.studyingId)?.stepSavedAt
            : undefined
        }
        studySavedAt={
          page.studying
            ? studyNoteAction(page.actions[followUpRowKey(page.studying)], page.studyingId)?.studySavedAt
            : undefined
        }
        note={
          page.studying
            ? followUpAsStudyNote(page.studying, studyNoteAction(page.actions[followUpRowKey(page.studying)], page.studyingId))
            : null
        }
        followUp={page.studyingView ? { rejectedOver: page.studyingView.rejectedOver } : undefined}
        onClose={() => {
          page.setStudying(null)
          page.setStudyingId(null)
        }}
        onSave={(_id, patch) => {
          if (!page.studying) return
          void page.saveStudy(page.studying, patch, page.studyingId)
          page.setStudying(null)
          page.setStudyingId(null)
        }}
      />
      <ConfirmDialog
        open={page.deleteTarget != null}
        title={page.t('qualityNotes.followUp.deleteTitle')}
        message={page.t('qualityNotes.followUp.deleteMsg', { name: page.deleteTarget?.caseId || page.deleteTarget?.problem || '' })}
        confirmLabel={page.t('common.delete')}
        cancelLabel={page.t('common.cancel')}
        onCancel={() => page.setDeleteTarget(null)}
        onConfirm={page.confirmDelete}
      />
    </div>
  )
}

function stepView(items: FollowUpIndexedRow[], row?: QualityFollowUpRow) {
  if (!row) return null
  return items.find(item => followUpRowKey(item.row) === followUpRowKey(row)) ?? null
}

function stepSoundCars(items: FollowUpIndexedRow[], row?: QualityFollowUpRow): number {
  if (!row) return 0
  const inspected = Number(stepView(items, row)?.view.inspected ?? row.inspectedQty)
  const count = Number.isFinite(inspected) ? inspected : 0
  return Math.max(0, count - followUpRejectedCount(row))
}

function stepTargetCars(items: FollowUpIndexedRow[], row?: QualityFollowUpRow): number {
  if (!row) return Number(followUpTargetQty(''))
  return stepView(items, row)?.view.target ?? Number(followUpTargetQty(row.targetQty))
}

function followUpProblemColumnText(row: { problem: string; defectType?: string; defectDetail?: string; defectPart?: string }): string {
  const lines = [row.defectType, row.defectDetail, row.defectPart].map(part => part?.trim() ?? '').filter(Boolean)
  return lines.length > 0 ? lines.join('\n') : row.problem.trim()
}

function studyNoteAction(action: FollowUpActionRecord | undefined, studyId: string | null): FollowUpActionRecord | undefined {
  if (studyId?.startsWith('new:')) {
    return { ...action, study8d: { ...EMPTY_QUALITY_NOTE_8D }, studyNotes: null, studyStatus: 'under_study' }
  }
  const opened = followUpStudies(action).find(item => item.id === studyId)
  if (!opened) return action
  return {
    ...action,
    study8d: opened.study8d,
    studyNotes: opened.studyNotes,
    studyStatus: opened.status,
    stepSavedAt: opened.stepSavedAt,
    studySavedAt: opened.savedAt
  }
}

function ownerEmployees(quality: Employee[], all: Employee[], ownerId: string | null | undefined): Employee[] {
  if (!ownerId || quality.some(person => person.id === ownerId)) return quality
  const current = all.find(person => person.id === ownerId)
  return current ? [current, ...quality] : quality
}
