import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLang } from '../i18n/LanguageContext'
import { reportRejectsPayload, type FollowUpRejectedScope, type QualityFollowUpRow } from '../Utils/qualityFollowUpSheet'
import { parseFollowUpDate } from '../Utils/qualityFollowUpInspected'
import { localTodayIso } from '../Utils/planningDailyTracking'
import { getExitProductivityBetween } from '../services/exitProductivityService'
import { getStations, getVehicleModels } from '../services/settingsService'
import { getEmployees } from '../services/employeesService'
import type { EntryProductivityDay } from '../Types/entryProductivity'
import type { Station, VehicleModel } from '../Types/settings'
import type { Employee } from '../Types/employee'
import {
  applyFollowUpActions,
  followUpRowKey,
  followUpStudyChanges,
  loadFollowUpActions,
  loadFollowUpCases,
  nextFollowUpCaseId,
  saveFollowUpActions,
  saveFollowUpCases,
  type FollowUpActionRecord
} from '../Utils/qualityFollowUpActions'
import type { QualityNoteStudyPatch } from '../Types/qualityNote'
import {
  deleteSharedFollowUpCase,
  loadSharedFollowUp,
  loadSharedFollowUpSettings,
  notifyQualityFollowUpOwner,
  saveSharedFollowUpSettings,
  uploadQualityFollowUpPhoto,
  upsertSharedFollowUpCase,
  type SharedFollowUpSettings
} from '../services/qualityFollowUpService'
import {
  followUpFilterOptions,
  followUpRanks,
  followUpStationChoices,
  followUpStats,
  indexFollowUpRows,
  visibleFollowUpRows,
  type FollowUpListFilters,
  type FollowUpStatKey,
  type FollowUpViewContext
} from '../Utils/qualityFollowUpView'
import type { FollowUpDraft } from '../Components/quality/QualityFollowUpEditModal'
import { readFollowUpSettings, writeFollowUpSettings } from '../Components/quality/followUpSettingsStore'

const initialSettings = readFollowUpSettings()

export function useQualityFollowUp() {
  const { t } = useLang()
  const [cases, setCases] = useState<QualityFollowUpRow[]>(loadFollowUpCases)
  const [exitDays, setExitDays] = useState<EntryProductivityDay[]>([])
  const [vehicleModels, setVehicleModels] = useState<VehicleModel[]>([])
  const [stations, setStations] = useState<Station[]>([])
  const [exitReady, setExitReady] = useState(false)
  const [actions, setActions] = useState<Record<string, FollowUpActionRecord>>(loadFollowUpActions)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statFilter, setStatFilter] = useState<FollowUpStatKey | null>(null)
  const [modelFilter, setModelFilter] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [classFilter, setClassFilter] = useState<string[]>([])
  const [stationFilter, setStationFilter] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<QualityFollowUpRow | null>(null)
  const [studying, setStudying] = useState<QualityFollowUpRow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<QualityFollowUpRow | null>(null)
  const [pageTarget, setPageTarget] = useState<number | null>(initialSettings.target)
  const [rejectedLimit, setRejectedLimit] = useState<number | null>(initialSettings.rejectedLimit)
  const [rejectedScope, setRejectedScope] = useState<FollowUpRejectedScope>(initialSettings.rejectedScope)
  const [defectTypes, setDefectTypes] = useState<string[]>(initialSettings.defectTypes)
  const [modelTargets, setModelTargets] = useState<Record<string, number>>(initialSettings.modelTargets)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [targetOpen, setTargetOpen] = useState(false)
  const [shareError, setShareError] = useState('')
  const alerted = useRef(new Set<string>())

  const applySettings = useCallback((settings: SharedFollowUpSettings) => {
    setPageTarget(settings.target)
    setRejectedLimit(settings.rejectedLimit)
    setRejectedScope(settings.rejectedScope)
    setDefectTypes(settings.defectTypes)
    setModelTargets(settings.modelTargets)
    writeFollowUpSettings(settings)
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const settings = await loadSharedFollowUpSettings()
      if (settings) applySettings(settings)
      else {
        const local = readFollowUpSettings()
        if (local.target != null || local.rejectedLimit != null || local.defectTypes.length > 0 || Object.keys(local.modelTargets).length > 0) {
          await saveSharedFollowUpSettings(local)
        }
      }
    } catch {
      /* settings stay on this browser until the settings table exists */
    }
    const shared = await loadSharedFollowUp()
    const nextRows = shared?.rows ?? loadFollowUpCases()
    setCases(nextRows)
    if (shared) setActions(shared.actions)
    const starts = nextRows.map(row => parseFollowUpDate(row.actionStart)).filter((day): day is string => Boolean(day))
    try {
      const [days, models, stationRows, people] = await Promise.all([
        starts.length > 0
          ? getExitProductivityBetween([...starts].sort()[0] ?? localTodayIso(), localTodayIso(), 'assembly')
          : Promise.resolve([]),
        getVehicleModels(),
        getStations(),
        getEmployees().catch(() => [] as Employee[])
      ])
      setExitDays(days)
      setVehicleModels(models)
      setStations(stationRows)
      setEmployees(people.filter(person => person.isActive && person.employmentStatus !== 'resigned' && person.employmentStatus !== 'terminated'))
      setExitReady(starts.length > 0)
    } catch {
      setExitReady(false)
    } finally {
      setLoading(false)
    }
  }, [applySettings])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(() => applyFollowUpActions(cases, actions), [actions, cases])
  const stationChoices = useMemo(() => followUpStationChoices(stations), [stations])
  const modelNames = useMemo(
    () => vehicleModels.filter(model => model.is_active).map(model => model.name).sort((a, b) => a.localeCompare(b, 'en')),
    [vehicleModels]
  )
  const viewContext = useMemo<FollowUpViewContext>(
    () => ({
      actions,
      exitDays,
      exitReady,
      models: vehicleModels.map(model => ({ id: model.id, name: model.name, parentId: model.parent_model_id })),
      pageTarget,
      modelTargets,
      rejectedLimit,
      rejectedScope,
      today: localTodayIso()
    }),
    [actions, exitDays, exitReady, modelTargets, pageTarget, rejectedLimit, rejectedScope, vehicleModels]
  )
  const indexed = useMemo(() => indexFollowUpRows(rows, viewContext), [rows, viewContext])
  const filters = useMemo<FollowUpListFilters>(
    () => ({ query, stat: statFilter, models: modelFilter, statuses: statusFilter, classes: classFilter, stations: stationFilter }),
    [classFilter, modelFilter, query, statFilter, stationFilter, statusFilter]
  )
  const stats = useMemo(() => followUpStats(indexed), [indexed])
  const ranks = useMemo(() => followUpRanks(indexed), [indexed])
  const visible = useMemo(() => visibleFollowUpRows(indexed, filters), [filters, indexed])
  const studyingView = studying ? indexed.find(item => followUpRowKey(item.row) === followUpRowKey(studying))?.view : undefined
  const options = useMemo(
    () =>
      followUpFilterOptions(indexed, filters, {
        status: kind =>
          t(
            kind === 'closed'
              ? 'qualityNotes.followUp.statusClosed'
              : kind === 'study'
                ? 'qualityNotes.followUp.statusStudy'
                : 'qualityNotes.followUp.statusProblem'
          ),
        problemClass: value => t(`qualityNotes.followUp.cols.${value}`)
      }),
    [filters, indexed, t]
  )

  useEffect(() => {
    for (const item of indexed) {
      if (!item.row.ownerId || item.view.status.kind === 'closed') continue
      const event = item.view.rejectedOver ? 'quality_follow_up_rejected' : item.view.late ? 'quality_follow_up_late' : null
      if (!event) continue
      const key = `${item.row.caseId}:${event}`
      if (alerted.current.has(key)) continue
      alerted.current.add(key)
      void notifyQualityFollowUpOwner({
        employeeId: item.row.ownerId,
        event,
        caseId: item.row.caseId,
        title: item.row.defectType || item.row.problem,
        model: item.row.model
      }).catch(() => undefined)
    }
  }, [indexed])

  function pushCase(row: QualityFollowUpRow, study?: FollowUpActionRecord) {
    void upsertSharedFollowUpCase(row, study)
      .then(() => setShareError(''))
      .catch(() => setShareError(t('qualityNotes.followUp.shareError')))
  }

  function writeCases(next: QualityFollowUpRow[]) {
    setCases(next)
    saveFollowUpCases(next)
  }

  function writeActions(next: Record<string, FollowUpActionRecord>) {
    setActions(next)
    saveFollowUpActions(next)
  }

  function updateAction(row: QualityFollowUpRow, patch: FollowUpActionRecord) {
    const key = followUpRowKey(row)
    writeActions({ ...actions, [key]: { ...actions[key], ...patch, patch: { ...actions[key]?.patch, ...patch.patch } } })
  }

  function startStudy(row: QualityFollowUpRow) {
    const current = actions[followUpRowKey(row)]
    updateAction(row, { studyStarted: true })
    pushCase(row, { ...current, studyStarted: true })
  }

  async function saveDraft(draft: FollowUpDraft) {
    const rejects = reportRejectsPayload(draft.reportRejects, editing?.rejectedQty ?? '')
    const caseId = adding ? nextFollowUpCaseId(cases) : editing?.caseId ?? ''
    let photoUrl = draft.photoUrl
    if (draft.photoFile && caseId) {
      try {
        photoUrl = await uploadQualityFollowUpPhoto(caseId, draft.photoFile)
      } catch {
        setShareError(t('qualityNotes.followUp.photoError'))
      }
    }
    const fields = {
      model: draft.model.trim() || t('qualityNotes.followUp.modelAll'),
      defectType: draft.defectType.trim(),
      defectPart: draft.defectPart.trim(),
      problem: [draft.defectType.trim(), draft.defectPart.trim()].filter(Boolean).join(' — '),
      problemClass: draft.problemClass,
      ownerId: draft.ownerId,
      ownerName: draft.ownerId ? employees.find(person => person.id === draft.ownerId)?.fullName ?? editing?.ownerName ?? '' : '',
      vins: draft.vins.trim(),
      photoUrl,
      rootCause: draft.rootCause.trim(),
      reportStations: rejects.reportStations,
      reportRejects: rejects.reportRejects,
      stations: draft.stations.trim(),
      assemblyStation: draft.assemblyStation.trim(),
      rejectedQty: rejects.rejectedQty
    }
    if (!fields.defectType || !fields.defectPart || !fields.problemClass) return
    if (adding) {
      const created: QualityFollowUpRow = {
        canNo: '',
        ...fields,
        targetQty: '',
        actionStart: '',
        caseId,
        targetClosure: '',
        inspectedQty: '',
        actionCount: '',
        previousAction: '',
        lastRecurrence: '',
        status: '',
        actualClosure: '',
        statusOverride: ''
      }
      writeCases([created, ...cases])
      pushCase(created)
      setAdding(false)
      return
    }
    if (!editing) return
    writeCases(cases.map(item => (item.caseId === editing.caseId ? { ...item, ...fields } : item)))
    pushCase({ ...editing, ...fields }, actions[followUpRowKey(editing)])
    setEditing(null)
  }

  async function saveStudy(row: QualityFollowUpRow, patch: QualityNoteStudyPatch) {
    const changes = followUpStudyChanges(row, patch, localTodayIso())
    const current = actions[followUpRowKey(row)]
    const nextStudy: FollowUpActionRecord = {
      ...current,
      studyNotes: patch.studyNotes,
      study8d: patch.study8d,
      studyStatus: patch.status,
      studyStarted: true
    }
    writeCases(cases.map(item => (item.caseId === row.caseId ? { ...item, ...changes } : item)))
    updateAction(row, nextStudy)
    try {
      await upsertSharedFollowUpCase({ ...row, ...changes }, nextStudy)
      setShareError('')
    } catch {
      setShareError(t('qualityNotes.followUp.shareError'))
    }
    void load(true)
  }

  function rememberSettings(
    nextTarget: number | null,
    nextRejected: number | null,
    nextTypes: string[],
    nextScope: FollowUpRejectedScope,
    nextTargets: Record<string, number>
  ) {
    const settings = {
      target: nextTarget,
      rejectedLimit: nextRejected,
      rejectedScope: nextScope,
      defectTypes: nextTypes,
      modelTargets: nextTargets
    }
    applySettings(settings)
    void saveSharedFollowUpSettings(settings).catch(() => setShareError(t('qualityNotes.followUp.settingsShareError')))
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const next = { ...actions }
    delete next[followUpRowKey(deleteTarget)]
    writeActions(next)
    writeCases(cases.filter(item => item.caseId !== deleteTarget.caseId))
    if (deleteTarget.caseId) {
      void deleteSharedFollowUpCase(deleteTarget.caseId).catch(() => setShareError(t('qualityNotes.followUp.shareError')))
    }
    setDeleteTarget(null)
  }

  return {
    t,
    loading,
    shareError,
    pageTarget,
    rejectedLimit,
    rejectedScope,
    defectTypes,
    modelTargets,
    modelNames,
    stationChoices,
    employees,
    cases,
    actions,
    stats,
    ranks,
    visible,
    options,
    query,
    setQuery,
    statFilter,
    setStatFilter,
    modelFilter,
    setModelFilter,
    statusFilter,
    setStatusFilter,
    classFilter,
    setClassFilter,
    stationFilter,
    setStationFilter,
    adding,
    setAdding,
    editing,
    setEditing,
    studying,
    setStudying,
    studyingView,
    deleteTarget,
    setDeleteTarget,
    targetOpen,
    setTargetOpen,
    load,
    startStudy,
    saveDraft,
    saveStudy,
    rememberSettings,
    confirmDelete,
    nextCaseId: nextFollowUpCaseId(cases)
  }
}
