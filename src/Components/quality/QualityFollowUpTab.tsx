import { ConfirmDialog } from '../ConfirmDialog'
import { followUpRowKey } from '../../Utils/qualityFollowUpActions'
import { followUpAsStudyNote } from '../../Utils/qualityFollowUpView'
import { useQualityFollowUp } from '../../hooks/useQualityFollowUp'
import { QualityFollowUpEditModal } from './QualityFollowUpEditModal'
import { QualityFollowUpBoard } from './QualityFollowUpBoard'
import { QualityFollowUpTable } from './QualityFollowUpTable'
import { QualityFollowUpTargetModal } from './QualityFollowUpTargetModal'
import { QualityNoteStudyModal } from './QualityNoteStudyModal'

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
        pageTarget={page.pageTarget}
        shareError={page.shareError}
        loading={page.loading}
        onOpenSettings={() => page.setTargetOpen(true)}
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
        rejectedScope={page.rejectedScope}
        pageTarget={page.pageTarget}
        onStartStudy={item => page.startStudy(item.row)}
        onEdit={item => page.setEditing(item.row)}
        onStudy={item => page.setStudying(item.row)}
        onDelete={item => page.setDeleteTarget(item.row)}
      />
      <QualityFollowUpTargetModal
        open={page.targetOpen}
        target={page.pageTarget}
        rejectedLimit={page.rejectedLimit}
        rejectedScope={page.rejectedScope}
        defectTypes={page.defectTypes}
        models={page.modelNames}
        modelTargets={page.modelTargets}
        onClose={() => page.setTargetOpen(false)}
        onSave={page.rememberSettings}
      />
      <QualityFollowUpEditModal
        open={page.adding || page.editing != null}
        mode={page.adding ? 'add' : 'edit'}
        caseId={page.adding ? page.nextCaseId : page.editing?.caseId ?? ''}
        row={page.editing}
        models={page.modelNames}
        defectTypes={page.defectTypes}
        reportStations={page.stationChoices.inspection}
        inspectionStations={page.stationChoices.inspection}
        assemblyStations={page.stationChoices.assembly}
        employees={page.employees.map(person => ({ id: person.id, name: person.fullName }))}
        existingCases={page.cases}
        onClose={() => {
          page.setAdding(false)
          page.setEditing(null)
        }}
        onSave={draft => void page.saveDraft(draft)}
      />
      <QualityNoteStudyModal
        open={page.studying != null}
        note={page.studying ? followUpAsStudyNote(page.studying, page.actions[followUpRowKey(page.studying)]) : null}
        followUp={page.studyingView ? { rejectedOver: page.studyingView.rejectedOver } : undefined}
        onClose={() => page.setStudying(null)}
        onSave={(_id, patch) => {
          if (!page.studying) return
          void page.saveStudy(page.studying, patch)
          page.setStudying(null)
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
