import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLang } from '../i18n/LanguageContext'
import { followUpAppearanceDate, followUpRejectedCount, followUpTargetQty, reportRejectsPayload, type FollowUpRejectedScope, type QualityFollowUpRow } from '../Utils/qualityFollowUpSheet'
import { formatFollowUpDay, parseFollowUpDate } from '../Utils/qualityFollowUpInspected'
import { localTodayIso } from '../Utils/planningDailyTracking'
import { getExitProductivityBetween } from '../services/exitProductivityService'
import { getStations, getVehicleModels } from '../services/settingsService'
import { getEmployees } from '../services/employeesService'
import { getFactoryOrgUnits } from '../services/factoryOrgService'
import { belongsToQualityAdministration, followUpTeamEmployeeIds } from '../Utils/factoryOrgHierarchy'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import type { EntryProductivityDay } from '../Types/entryProductivity'
import type { Station, VehicleModel } from '../Types/settings'
import type { Employee } from '../Types/employee'
import {
  applyFollowUpActions,
  followUpRowKey,
  carryFollowUpStudy,
  followUpLastStudyTeamText,
  followUpStudies,
  nextFollowUpActionRound,
  followUpStudyChanges,
  missingCorrectiveStart,
  stampChangedStudySteps,
  followUpVerificationOpensNewStudy,
  nextFollowUpStep,
  writtenStudyStep,
  loadFollowUpActions,
  loadFollowUpCases,
  nextFollowUpCaseId,
  saveFollowUpActions,
  saveFollowUpCases,
  type FollowUpActionRecord
} from '../Utils/qualityFollowUpActions'
import { EMPTY_QUALITY_NOTE_8D, type QualityNote8D, type QualityNoteStudyPatch } from '../Types/qualityNote'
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
  const [studyingId, setStudyingId] = useState<string | null>(null)
  const [studyLog, setStudyLog] = useState<QualityFollowUpRow | null>(null)
  const [teamTarget, setTeamTarget] = useState<QualityFollowUpRow | null>(null)
  const [teamIsNew, setTeamIsNew] = useState(false)
  const [pendingVerification, setPendingVerification] = useState<{
    studyId: string | null
    study8d: QualityNote8D
    carried: QualityNote8D
  } | null>(null)
  const [stepTarget, setStepTarget] = useState<{
    row: QualityFollowUpRow
    studyId: string | null
    stepKey: keyof QualityNote8D
    code: string
    study8d: QualityNote8D
    carried?: QualityNote8D
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<QualityFollowUpRow | null>(null)
  const [pageTarget, setPageTarget] = useState<number | null>(initialSettings.target)
  const [rejectedLimit, setRejectedLimit] = useState<number | null>(initialSettings.rejectedLimit)
  const [rejectedScope, setRejectedScope] = useState<FollowUpRejectedScope>(initialSettings.rejectedScope)
  const [defectTypes, setDefectTypes] = useState<string[]>(initialSettings.defectTypes)
  const [modelTargets, setModelTargets] = useState<Record<string, number>>(initialSettings.modelTargets)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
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
      const [days, models, stationRows, people, units] = await Promise.all([
        starts.length > 0
          ? getExitProductivityBetween([...starts].sort()[0] ?? localTodayIso(), localTodayIso(), 'assembly')
          : Promise.resolve([]),
        getVehicleModels(),
        getStations(),
        getEmployees().catch(() => [] as Employee[]),
        getFactoryOrgUnits().catch(() => [] as FactoryOrgUnit[])
      ])
      setExitDays(days)
      setVehicleModels(models)
      setStations(stationRows)
      setOrgUnits(units)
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

  useEffect(() => {
    if (loading) return
    const today = localTodayIso()
    const updates: QualityFollowUpRow[] = []
    const next = cases.map(row => {
      let updated = row
      let changed = false
      const start = missingCorrectiveStart(row, actions[followUpRowKey(row)], today)
      if (start) {
        updated = { ...updated, actionStart: start, actionCount: updated.actionCount.trim() || '1' }
        changed = true
      }
      if (followUpRejectedCount(updated) >= 1 && !updated.lastRecurrence.trim()) {
        updated = { ...updated, lastRecurrence: formatFollowUpDay(today) }
        changed = true
      }
      if (!changed) return row
      updates.push(updated)
      return updated
    })
    if (updates.length === 0) return
    writeCases(next)
    for (const row of updates) {
      void upsertSharedFollowUpCase(row, actions[followUpRowKey(row)]).catch(() => setShareError(t('qualityNotes.followUp.shareError')))
    }
  }, [actions, cases, loading])

  const rows = useMemo(() => applyFollowUpActions(cases, actions), [actions, cases])
  const stationChoices = useMemo(() => followUpStationChoices(stations), [stations])
  const qualityEmployees = useMemo(
    () => employees.filter(person => belongsToQualityAdministration(person.factoryOrgUnitId, orgUnits)),
    [employees, orgUnits]
  )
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
      today: localTodayIso()
    }),
    [actions, exitDays, exitReady, modelTargets, pageTarget, vehicleModels]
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
      if (item.view.status.kind === 'closed' || !item.view.rejectedOver) continue
      const memberIds = followUpTeamEmployeeIds(
        followUpLastStudyTeamText(actions[followUpRowKey(item.row)]),
        employees
      )
      if (memberIds.length === 0) continue
      const key = `${item.row.caseId}:quality_follow_up_rejected:${[...memberIds].sort().join(',')}`
      if (alerted.current.has(key)) continue
      alerted.current.add(key)
      for (const employeeId of memberIds) {
        void notifyQualityFollowUpOwner({
          employeeId,
          event: 'quality_follow_up_rejected',
          caseId: item.row.caseId,
          title: item.row.defectType || item.row.problem,
          model: item.row.model
        }).catch(() => undefined)
      }
    }
  }, [actions, employees, indexed])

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

  function closeTeamModal() {
    setTeamTarget(null)
    setTeamIsNew(false)
    setPendingVerification(null)
  }

  function confirmStudyTeam(row: QualityFollowUpRow, team: string) {
    const name = team.trim()
    if (!name) return
    const current = actions[followUpRowKey(row)]
    if (teamIsNew) {
      const today = localTodayIso()
      const now = new Date().toISOString()
      const existing = followUpStudies(current)
      const verified = pendingVerification
      const updated = verified
        ? existing.map((item, index) => {
            const match = verified.studyId ? item.id === verified.studyId : index === existing.length - 1
            if (!match) return item
            return {
              ...item,
              savedAt: today,
              study8d: verified.study8d,
              stepSavedAt: stampChangedStudySteps(item.study8d, verified.study8d, item.stepSavedAt, now)
            }
          })
        : existing
      const carried = verified?.carried ?? carryFollowUpStudy(EMPTY_QUALITY_NOTE_8D)
      const createdStudy = { ...EMPTY_QUALITY_NOTE_8D, d1Team: name }
      const created = {
        id: crypto.randomUUID(),
        savedAt: today,
        study8d: createdStudy,
        carried,
        stepSavedAt: stampChangedStudySteps(undefined, createdStudy, undefined, now),
        studyNotes: null,
        status: 'under_study' as const
      }
      const studies = [...updated, created]
      const nextStudy: FollowUpActionRecord = {
        ...current,
        studyStarted: true,
        study8d: created.study8d,
        studyStatus: 'under_study',
        studies
      }
      updateAction(row, nextStudy)
      pushCase(row, nextStudy)
      closeTeamModal()
      const next = nextFollowUpStep(created.study8d, row)
      if (next) {
        setStepTarget({
          row,
          studyId: created.id,
          stepKey: next.key,
          code: next.code,
          study8d: created.study8d,
          carried
        })
      }
      return
    }
    const now = new Date().toISOString()
    const study8d = {
      ...EMPTY_QUALITY_NOTE_8D,
      ...current?.study8d,
      d1Team: name
    }
    const existing = followUpStudies(current)
    const studies =
      existing.length > 0
        ? existing.map((item, index) =>
            index === 0
              ? {
                  ...item,
                  study8d: { ...item.study8d, d1Team: name },
                  stepSavedAt: stampChangedStudySteps(item.study8d, { ...item.study8d, d1Team: name }, item.stepSavedAt, now)
                }
              : item
          )
        : [
            {
              id: crypto.randomUUID(),
              savedAt: localTodayIso(),
              study8d,
              stepSavedAt: stampChangedStudySteps(undefined, study8d, undefined, now),
              studyNotes: current?.studyNotes ?? null,
              status: 'under_study' as const
            }
          ]
    const nextStudy: FollowUpActionRecord = {
      ...current,
      studyStarted: true,
      study8d: studies[studies.length - 1]?.study8d ?? study8d,
      studies
    }
    updateAction(row, nextStudy)
    pushCase(row, nextStudy)
    closeTeamModal()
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
      defectDetail: draft.defectDetail.trim(),
      defectPart: draft.defectPart.trim(),
      problem: [draft.defectType.trim(), draft.defectDetail.trim(), draft.defectPart.trim()].filter(Boolean).join(' — '),
      problemClass: draft.problemClass,
      ownerId: draft.ownerId,
      ownerName: draft.ownerId ? employees.find(person => person.id === draft.ownerId)?.fullName ?? editing?.ownerName ?? '' : '',
      vins: draft.vins.map(vin => vin.trim()).filter(Boolean).join('، '),
      vinList: draft.vins.map(vin => vin.trim()),
      vehicleCount: draft.vins.length,
      photoUrl,
      rootCause: draft.rootCause.trim(),
      reportStations: rejects.reportStations,
      reportRejects: rejects.reportRejects,
      stations: draft.stations.trim(),
      assemblyStation: draft.assemblyStation.trim(),
      rejectedQty: rejects.rejectedQty,
      targetQty: followUpTargetQty(draft.targetQty),
      lastRecurrence: followUpAppearanceDate(
        Number(rejects.rejectedQty) > 0 ? Number(rejects.rejectedQty) : 0,
        editing ? followUpRejectedCount(editing) : 0,
        editing?.lastRecurrence ?? '',
        localTodayIso()
      )
    }
    if (!fields.defectType || !fields.defectPart || !fields.problemClass) return
    if (adding) {
      const created: QualityFollowUpRow = {
        canNo: '',
        ...fields,
        actionStart: '',
        caseId,
        targetClosure: '',
        inspectedQty: '',
        actionCount: '',
        previousAction: '',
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

  function openNextStudyStep(row: QualityFollowUpRow) {
    const current = actions[followUpRowKey(row)]
    const studies = followUpStudies(current)
    const active = [...studies].reverse().find(item => writtenStudyStep(item.study8d, row)) ?? studies[studies.length - 1]
    const study8d = active?.study8d ?? current?.study8d ?? { ...EMPTY_QUALITY_NOTE_8D }
    const next = nextFollowUpStep(study8d, row)
    if (followUpVerificationOpensNewStudy(study8d, row, followUpRejectedCount(row))) {
      setStepTarget({ row, studyId: active?.id ?? null, stepKey: 'd6Implement', code: 'D6', study8d, carried: active?.carried })
      return
    }
    if (!next) return
    if (next.key === 'd1Team') {
      setTeamIsNew(false)
      setPendingVerification(null)
      setTeamTarget(row)
      return
    }
    setStepTarget({ row, studyId: active?.id ?? null, stepKey: next.key, code: next.code, study8d, carried: active?.carried })
  }

  function saveStepStudy(study8d: QualityNote8D, extra?: { targetQty: string; restartAction: true }) {
    if (!stepTarget) return
    const row = stepTarget.row
    const current = actions[followUpRowKey(row)]
    const notes = followUpStudies(current).find(item => item.id === stepTarget.studyId)?.studyNotes ?? current?.studyNotes ?? null
    const followUpAction = extra?.restartAction
      ? { kind: 'round' as const, round: nextFollowUpActionRound(row), date: localTodayIso() }
      : undefined
    void saveStudy(
      row,
      {
        status: 'under_study',
        study8d,
        studyNotes: notes,
        ...(followUpAction ? { followUpAction } : {}),
        ...(extra?.targetQty ? { targetQty: extra.targetQty } : {})
      },
      stepTarget.studyId
    )
    setStepTarget(null)
  }

  function startVerifiedStudy(study8d: QualityNote8D) {
    if (!stepTarget) return
    const note = study8d.d6Implement.trim() || t('qualityNotes.followUp.d6NewStudyNote')
    setPendingVerification({
      studyId: stepTarget.studyId,
      study8d: { ...stepTarget.study8d, d6Implement: note },
      carried: carryFollowUpStudy(stepTarget.study8d)
    })
    setTeamIsNew(true)
    setTeamTarget(stepTarget.row)
    setStepTarget(null)
  }

  function openLoggedStudy(row: QualityFollowUpRow, studyId: string) {
    setStudying(row)
    setStudyingId(studyId)
  }

  function beginFollowUpStudy(row: QualityFollowUpRow) {
    setStudying(row)
    setStudyingId(`new:${crypto.randomUUID()}`)
  }

  async function saveStudy(row: QualityFollowUpRow, patch: QualityNoteStudyPatch, studyId?: string | null) {
    const current = actions[followUpRowKey(row)]
    const study8d = patch.study8d ?? { ...EMPTY_QUALITY_NOTE_8D }
    const entryId = studyId && !studyId.startsWith('new:') ? studyId : null
    const previousEntry = entryId ? followUpStudies(current).find(item => item.id === entryId) : undefined
    const previous8d = previousEntry?.study8d
    const changes = {
      ...followUpStudyChanges(row, patch, localTodayIso()),
      ...(patch.targetQty ? { targetQty: followUpTargetQty(patch.targetQty) } : {})
    }
    const now = new Date().toISOString()
    const entry = {
      id: studyId && !studyId.startsWith('new:') ? studyId : crypto.randomUUID(),
      savedAt: localTodayIso(),
      study8d,
      carried: previousEntry?.carried,
      stepSavedAt: stampChangedStudySteps(previous8d, study8d, previousEntry?.stepSavedAt, now),
      studyNotes: patch.studyNotes ?? null,
      status: patch.status
    }
    const existing = followUpStudies(current)
    const nextStudies = existing.some(item => item.id === entry.id)
      ? existing.map(item => (item.id === entry.id ? entry : item))
      : [...existing, entry]
    const active = [...nextStudies].reverse().find(item => writtenStudyStep(item.study8d, row)) ?? nextStudies[nextStudies.length - 1]
    const nextStudy: FollowUpActionRecord = {
      ...current,
      studies: nextStudies,
      studyNotes: active?.studyNotes ?? null,
      study8d: active?.study8d,
      stepSavedAt: active?.stepSavedAt,
      studySavedAt: active?.savedAt,
      studyStatus: active?.status,
      studyStarted: Boolean(active?.study8d?.d1Team.trim())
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

  function addDefectType(name: string) {
    const next = name.trim()
    if (!next || defectTypes.some(type => type.trim().toLowerCase() === next.toLowerCase())) return
    const settings = {
      target: pageTarget,
      rejectedLimit,
      rejectedScope,
      defectTypes: [...defectTypes, next],
      modelTargets
    }
    applySettings(settings)
    void saveSharedFollowUpSettings(settings).catch(() => setShareError(t('qualityNotes.followUp.settingsShareError')))
  }

  function removeDefectType(name: string) {
    const key = name.trim().toLowerCase()
    if (!key) return
    const settings = {
      target: pageTarget,
      rejectedLimit,
      rejectedScope,
      defectTypes: defectTypes.filter(type => type.trim().toLowerCase() !== key),
      modelTargets
    }
    applySettings(settings)
    void saveSharedFollowUpSettings(settings).catch(() => setShareError(t('qualityNotes.followUp.settingsShareError')))
  }

  function rememberSettings(nextTarget: number | null, nextTypes: string[], nextTargets: Record<string, number>) {
    const settings = {
      target: nextTarget,
      rejectedLimit,
      rejectedScope,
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
    defectTypes,
    modelTargets,
    modelNames,
    vehicleModels,
    stationChoices,
    employees,
    orgUnits,
    qualityEmployees,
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
    studyingId,
    setStudyingId,
    studyLog,
    setStudyLog,
    openLoggedStudy,
    beginFollowUpStudy,
    teamTarget,
    teamSeed: teamIsNew ? pendingVerification?.carried.d1Team ?? '' : '',
    setTeamTarget,
    confirmStudyTeam,
    closeTeamModal,
    startVerifiedStudy,
    stepTarget,
    setStepTarget,
    openNextStudyStep,
    saveStepStudy,
    studyingView,
    deleteTarget,
    setDeleteTarget,
    load,
    saveDraft,
    saveStudy,
    addDefectType,
    removeDefectType,
    rememberSettings,
    confirmDelete,
    nextCaseId: nextFollowUpCaseId(cases)
  }
}
