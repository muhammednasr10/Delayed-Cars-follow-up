import { useCallback, useEffect, useMemo, useState } from 'react'
import { Microscope, Pencil, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { ConfirmDialog } from '../ConfirmDialog'
import { parseReportStationRejects, reportRejectsPayload, type QualityFollowUpRow } from '../../Utils/qualityFollowUpSheet'
import {
  countAssemblyExitInspected,
  formatFollowUpDay,
  inspectedTargetClosure,
  parseFollowUpDate
} from '../../Utils/qualityFollowUpInspected'
import { localTodayIso } from '../../Utils/planningDailyTracking'
import { getExitProductivityBetween } from '../../services/exitProductivityService'
import { getStations, getVehicleModels } from '../../services/settingsService'
import { formatStationReferenceCode } from '../../Utils/stationHierarchy'
import { normalizeStationType } from '../../Utils/stationDisplay'
import type { EntryProductivityDay } from '../../Types/entryProductivity'
import type { Station, VehicleModel } from '../../Types/settings'
import {
  applyFollowUpActions,
  followUpColumnStatus,
  followUpRowKey,
  followUpStudyChanges,
  loadFollowUpActions,
  loadFollowUpCases,
  nextFollowUpCaseId,
  saveFollowUpActions,
  saveFollowUpCases,
  studyDraftFor,
  type FollowUpActionRecord,
  type FollowUpColumnStatus
} from '../../Utils/qualityFollowUpActions'
import type { QualityNoteRecord, QualityNoteStudyPatch } from '../../Types/qualityNote'
import { QualityFollowUpEditModal, type FollowUpDraft } from './QualityFollowUpEditModal'
import { QualityFollowUpTargetModal } from './QualityFollowUpTargetModal'
import { QualityNoteStudyModal } from './QualityNoteStudyModal'

const COL_COUNT = 14

function stationChoice(station: Station): string {
  const code = formatStationReferenceCode(station.station_number)
  const name = station.station_name?.trim()
  return name ? `${code} · ${name}` : code
}

function choicesFor(stations: Station[], accept: (station: Station) => boolean): string[] {
  const active = stations.filter(station => station.is_active)
  const matched = active.filter(accept)
  const source = matched.length > 0 ? matched : active
  return [...new Set(source.map(stationChoice))].sort((a, b) => a.localeCompare(b, 'en'))
}
const FIT_CELL = 'px-1.5 py-2 text-center align-middle break-words'
const TARGET_KEY = 'afa-quality-follow-up-target'
const REJECTED_KEY = 'afa-quality-follow-up-rejected-limit'
const DEFECT_TYPES_KEY = 'afa-quality-follow-up-defect-types'

function loadStoredNumber(key: string): number | null {
  try {
    const parsed = Math.floor(Number(localStorage.getItem(key)))
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function loadDefectTypes(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEFECT_TYPES_KEY) ?? '[]') as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.map(item => String(item).trim()).filter(Boolean))]
  } catch {
    return []
  }
}

function columnStatusClass(status: FollowUpColumnStatus): string {
  if (status.kind === 'closed') return 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30'
  if (status.kind === 'study') return 'bg-violet-500/15 text-violet-100 ring-violet-400/30'
  return 'bg-amber-500/15 text-amber-100 ring-amber-400/30'
}

function columnStatusText(status: FollowUpColumnStatus, t: (key: string, vars?: Record<string, string | number>) => string): string {
  if (status.kind === 'closed') return t('qualityNotes.followUp.statusClosed')
  if (status.kind === 'study' && status.step) return t('qualityNotes.followUp.statusStudyStep', { step: status.step })
  if (status.kind === 'study') return t('qualityNotes.followUp.statusStudy')
  return t('qualityNotes.followUp.statusProblem')
}

function asNumber(value: string): number | null {
  const parsed = Number(value.trim())
  return Number.isFinite(parsed) ? parsed : null
}

function InspectedSoFar({ inspected, target }: { inspected: string; target: string | number }) {
  const inspectedText = inspected.trim() || '—'
  const inspectedNum = Number(inspected)
  const targetNum = Number(target)
  const over = Number.isFinite(inspectedNum) && Number.isFinite(targetNum) && targetNum > 0 && inspectedNum > targetNum
  return <span className={over ? 'font-black text-amber-300' : ''}>{inspectedText}</span>
}

export function QualityFollowUpTab() {
  const { t } = useLang()
  const [cases, setCases] = useState<QualityFollowUpRow[]>(loadFollowUpCases)
  const [exitDays, setExitDays] = useState<EntryProductivityDay[]>([])
  const [vehicleModels, setVehicleModels] = useState<VehicleModel[]>([])
  const [stations, setStations] = useState<Station[]>([])
  const [exitReady, setExitReady] = useState(false)
  const [actions, setActions] = useState<Record<string, FollowUpActionRecord>>(loadFollowUpActions)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<QualityFollowUpRow | null>(null)
  const [studying, setStudying] = useState<QualityFollowUpRow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<QualityFollowUpRow | null>(null)
  const [pageTarget, setPageTarget] = useState<number | null>(() => loadStoredNumber(TARGET_KEY))
  const [rejectedLimit, setRejectedLimit] = useState<number | null>(() => loadStoredNumber(REJECTED_KEY))
  const [defectTypes, setDefectTypes] = useState<string[]>(loadDefectTypes)
  const [targetOpen, setTargetOpen] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    const nextRows = loadFollowUpCases()
    setCases(nextRows)
    const starts = nextRows.map(row => parseFollowUpDate(row.actionStart)).filter((day): day is string => Boolean(day))
    try {
      const [days, models, stationRows] = await Promise.all([
        starts.length > 0
          ? getExitProductivityBetween([...starts].sort()[0] ?? localTodayIso(), localTodayIso(), 'assembly')
          : Promise.resolve([]),
        getVehicleModels(),
        getStations()
      ])
      setExitDays(days)
      setVehicleModels(models)
      setStations(stationRows)
      setExitReady(starts.length > 0)
    } catch {
      setExitReady(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(() => applyFollowUpActions(cases, actions), [actions, cases])

  const inspectionStationOptions = useMemo(
    () => choicesFor(stations, station => normalizeStationType(station.station_type) === 'quality'),
    [stations]
  )
  const assemblyStationOptions = useMemo(
    () =>
      choicesFor(stations, station => {
        const type = normalizeStationType(station.station_type)
        return type === 'main_line' || type === 'side_assembly'
      }),
    [stations]
  )

  const modelNames = useMemo(
    () =>
      vehicleModels
        .filter(model => model.is_active)
        .map(model => model.name)
        .sort((a, b) => a.localeCompare(b, 'en')),
    [vehicleModels]
  )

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

  function forgetAction(row: QualityFollowUpRow) {
    const next = { ...actions }
    delete next[followUpRowKey(row)]
    writeActions(next)
  }

  function replaceCase(row: QualityFollowUpRow, patch: Partial<QualityFollowUpRow>) {
    writeCases(cases.map(item => (item.caseId === row.caseId ? { ...item, ...patch } : item)))
  }

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return rows
    return rows.filter(row =>
      [row.caseId, row.model, row.problem, row.defectType, row.defectPart, row.rootCause, row.reportStations, row.stations, row.assemblyStation]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [query, rows])

  function cell(value: string | undefined) {
    return value?.trim() || '—'
  }

  function inspectedValue(row: QualityFollowUpRow): string {
    if (!exitReady) return row.inspectedQty.trim()
    const counted = countAssemblyExitInspected(
      row,
      exitDays,
      vehicleModels.map(model => ({ id: model.id, name: model.name, parentId: model.parent_model_id })),
      localTodayIso()
    )
    return counted == null ? row.inspectedQty.trim() : String(counted)
  }

  function targetValue(row: QualityFollowUpRow): number | null {
    if (pageTarget != null) return pageTarget
    const parsed = Number(row.targetQty)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  }

  function closureValue(row: QualityFollowUpRow): { text: string; projected: boolean } {
    const target = targetValue(row)
    if (!exitReady || target == null) return { text: row.targetClosure.trim(), projected: false }
    const closure = inspectedTargetClosure(
      row,
      exitDays,
      vehicleModels.map(model => ({ id: model.id, name: model.name, parentId: model.parent_model_id })),
      target,
      localTodayIso()
    )
    if (!closure) return { text: '', projected: false }
    return { text: formatFollowUpDay(closure.date), projected: closure.projected }
  }

  function rejectedTotal(row: QualityFollowUpRow): string {
    return reportRejectsPayload(parseReportStationRejects(row), row.rejectedQty).rejectedQty
  }

  function rejectedOver(row: QualityFollowUpRow): boolean {
    if (rejectedLimit == null) return false
    const rejected = Number(rejectedTotal(row))
    return Number.isFinite(rejected) && rejected >= rejectedLimit
  }

  return (
    <div className="space-y-4">
      <div className="card-industrial flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-slate-400">{t('qualityNotes.followUp.hint')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={t('qualityNotes.followUp.search')}
            className="min-w-[14rem] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
          />
          <button
            type="button"
            title={t('qualityNotes.followUp.targetTitle')}
            onClick={() => setTargetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800"
          >
            <Settings2 className="h-4 w-4" />
            {pageTarget ?? t('qualityNotes.followUp.cols.target')}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {t('qualityNotes.followUp.refresh')}
          </button>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-sm font-black text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            {t('qualityNotes.followUp.addProblem')}
          </button>
        </div>
      </div>

      <div className="card-industrial overflow-hidden">
        <table className="w-full table-fixed text-center text-xs">
          <colgroup>
            <col className="w-[6%]" />
            <col className="w-[6%]" />
            <col className="w-[10%]" />
            <col className="w-[6%]" />
            <col className="w-[8%]" />
            <col className="w-[8%]" />
            <col className="w-[8%]" />
            <col className="w-[8%]" />
            <col className="w-[7%]" />
            <col className="w-[5%]" />
            <col className="w-[6%]" />
            <col className="w-[6%]" />
            <col className="w-[9%]" />
            <col className="w-[7%]" />
          </colgroup>
          <thead className="bg-slate-950/90">
            <tr>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.case')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.model')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problem')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problemClass')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rootCause')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.reportStations')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.stations')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.assemblyStation')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.progress')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rejected')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.start')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.closure')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.status')}</th>
              <th className={`${FIT_CELL} font-black text-slate-400`}>{t('common.actions')}</th>
            </tr>
          </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={COL_COUNT} className="px-4 py-12 text-slate-500">
                    {t('common.loading')}
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={COL_COUNT} className="px-4 py-12 text-slate-500">
                    {t('qualityNotes.followUp.empty')}
                  </td>
                </tr>
              ) : (
                visible.map(row => {
                  const status = columnStatus(row)
                  const closure = closureValue(row)
                  const rejectedHot = rejectedOver(row)
                  return (
                    <tr key={row.caseId || row.problem} className="bg-slate-900/30 hover:bg-slate-800/40">
                      <td className={`${FIT_CELL} font-mono text-cyan-100`} dir="ltr">
                        {cell(row.caseId)}
                      </td>
                      <td className={`${FIT_CELL} text-slate-200`}>{cell(row.model)}</td>
                      <td className={`${FIT_CELL} text-slate-100`} title={[row.defectType, row.defectPart].filter(Boolean).join(' — ') || row.problem}>
                        <div>{cell(row.defectType || row.problem)}</div>
                        {row.defectPart?.trim() && <div className="text-[10px] text-cyan-200">{row.defectPart}</div>}
                      </td>
                      <td className={FIT_CELL}>
                        {row.problemClass ? (
                          <span
                            className={`inline-flex rounded-full px-2 py-1 text-[11px] font-black ring-1 ${
                              row.problemClass === 'safety'
                                ? 'bg-rose-500/15 text-rose-100 ring-rose-400/40'
                                : row.problemClass === 'function'
                                  ? 'bg-violet-500/15 text-violet-100 ring-violet-400/40'
                                  : row.problemClass === 'appearance'
                                    ? 'bg-sky-500/15 text-sky-100 ring-sky-400/40'
                                    : 'bg-amber-400/15 text-amber-100 ring-amber-300/40'
                            }`}
                          >
                            {t(`qualityNotes.followUp.cols.${row.problemClass}`)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={`${FIT_CELL} text-slate-300`} title={row.rootCause}>
                        {cell(row.rootCause)}
                      </td>
                      <td className={`${FIT_CELL} text-slate-300`} title={reportStationTitle(row)}>
                        {cell(reportStationTitle(row))}
                      </td>
                      <td className={`${FIT_CELL} text-slate-300`} title={row.stations}>
                        {cell(row.stations)}
                      </td>
                      <td className={`${FIT_CELL} text-slate-300`} title={row.assemblyStation}>
                        {cell(row.assemblyStation)}
                      </td>
                      <td
                        className={`${FIT_CELL} font-mono text-slate-200`}
                        dir="ltr"
                        title={t('qualityNotes.followUp.cols.inspectedHint')}
                      >
                        <InspectedSoFar inspected={inspectedValue(row)} target={pageTarget ?? row.targetQty.trim()} />
                      </td>
                      <td
                        className={`${FIT_CELL} ${rejectedHot ? 'font-black text-rose-300' : 'text-slate-300'}`}
                        dir="ltr"
                        title={rejectedHot ? t('qualityNotes.followUp.rejectedOver') : undefined}
                      >
                        {cell(rejectedTotal(row))}
                      </td>
                      <td className={`${FIT_CELL} text-slate-300`} dir="ltr">
                        {cell(row.actionStart)}
                      </td>
                      <td
                        className={`${FIT_CELL} text-slate-300`}
                        dir="ltr"
                        title={closure.projected ? t('qualityNotes.followUp.closureExpected') : t('qualityNotes.followUp.closureReached')}
                      >
                        {cell(closure.text)}
                      </td>
                      <td className={FIT_CELL}>
                        {status.kind === 'new' ? (
                          <button
                            type="button"
                            onClick={() => startStudy(row)}
                            className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(status)}`}
                          >
                            {columnStatusText(status, t)}
                          </button>
                        ) : (
                          <span
                            className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(status)}`}
                          >
                            {columnStatusText(status, t)}
                          </span>
                        )}
                      </td>
                      <td className={FIT_CELL}>
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            type="button"
                            title={t('common.edit')}
                            onClick={() => setEditing(row)}
                            className="rounded-lg p-1 text-slate-300 hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={t('qualityNotes.followUp.study')}
                            onClick={() => setStudying(row)}
                            className="rounded-lg p-1 text-violet-200 hover:bg-violet-500/20"
                          >
                            <Microscope className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title={t('common.delete')}
                            onClick={() => setDeleteTarget(row)}
                            className="rounded-lg p-1 text-red-300 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
      </div>

      <QualityFollowUpTargetModal
        open={targetOpen}
        target={pageTarget}
        rejectedLimit={rejectedLimit}
        defectTypes={defectTypes}
        onClose={() => setTargetOpen(false)}
        onSave={(nextTarget, nextRejected, nextTypes) => {
          setPageTarget(nextTarget)
          setRejectedLimit(nextRejected)
          setDefectTypes(nextTypes)
          if (nextTarget == null) localStorage.removeItem(TARGET_KEY)
          else localStorage.setItem(TARGET_KEY, String(nextTarget))
          if (nextRejected == null) localStorage.removeItem(REJECTED_KEY)
          else localStorage.setItem(REJECTED_KEY, String(nextRejected))
          localStorage.setItem(DEFECT_TYPES_KEY, JSON.stringify(nextTypes))
        }}
      />
      <QualityFollowUpEditModal
        open={adding || editing != null}
        mode={adding ? 'add' : 'edit'}
        caseId={adding ? nextFollowUpCaseId(cases) : editing?.caseId ?? ''}
        row={editing}
        models={modelNames}
        defectTypes={defectTypes}
        reportStations={inspectionStationOptions}
        inspectionStations={inspectionStationOptions}
        assemblyStations={assemblyStationOptions}
        onClose={() => {
          setAdding(false)
          setEditing(null)
        }}
        onSave={draft => saveDraft(draft)}
      />
      <QualityNoteStudyModal
        open={studying != null}
        note={studying ? toStudyNote(studying, actions[followUpRowKey(studying)]) : null}
        followUp={studying ? { rejectedOver: rejectedOver(studying) } : undefined}
        onClose={() => setStudying(null)}
        onSave={(_id, patch) => {
          if (!studying) return
          saveStudy(studying, patch)
          setStudying(null)
        }}
      />
      <ConfirmDialog
        open={deleteTarget != null}
        title={t('qualityNotes.followUp.deleteTitle')}
        message={t('qualityNotes.followUp.deleteMsg', { name: deleteTarget?.caseId || deleteTarget?.problem || '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return
          const current = deleteTarget
          forgetAction(current)
          writeCases(cases.filter(item => item.caseId !== current.caseId))
          setDeleteTarget(null)
        }}
      />
    </div>
  )

  function columnStatus(row: QualityFollowUpRow): FollowUpColumnStatus {
    const action = actions[followUpRowKey(row)]
    return followUpColumnStatus({
      study8d: action?.study8d,
      studyStarted: Boolean(action?.studyStarted || action?.studyStatus || action?.study8d),
      problem: row.problem,
      rootCause: row.rootCause,
      inspected: asNumber(inspectedValue(row)),
      target: targetValue(row),
      rejected: asNumber(rejectedTotal(row)) ?? 0,
      rejectedLimit
    })
  }

  function startStudy(row: QualityFollowUpRow) {
    updateAction(row, { studyStarted: true })
  }

  function reportStationTitle(row: QualityFollowUpRow): string {
    return parseReportStationRejects(row)
      .map(item => (item.qty ? `${item.station} (${item.qty})` : item.station))
      .join('، ')
  }

  function saveDraft(draft: FollowUpDraft) {
    const rejects = reportRejectsPayload(draft.reportRejects, editing?.rejectedQty ?? '')
    const fields = {
      model: draft.model.trim() || t('qualityNotes.followUp.modelAll'),
      defectType: draft.defectType.trim(),
      defectPart: draft.defectPart.trim(),
      problem: [draft.defectType.trim(), draft.defectPart.trim()].filter(Boolean).join(' — '),
      problemClass: draft.problemClass,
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
        caseId: nextFollowUpCaseId(cases),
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
      setAdding(false)
      return
    }
    if (!editing) return
    replaceCase(editing, fields)
    setEditing(null)
  }

  function saveStudy(row: QualityFollowUpRow, patch: QualityNoteStudyPatch) {
    replaceCase(row, followUpStudyChanges(row, patch, localTodayIso()))
    updateAction(row, {
      studyNotes: patch.studyNotes,
      study8d: patch.study8d,
      studyStatus: patch.status,
      studyStarted: true
    })
    void load(true)
  }
}

function toStudyNote(row: QualityFollowUpRow, action?: FollowUpActionRecord): QualityNoteRecord {
  return {
    id: followUpRowKey(row),
    vehicleModelIds: [],
    modelNames: row.model ? [row.model] : [],
    stationId: null,
    stationCode: row.stations || null,
    stationName: row.stations || null,
    workerLineStationId: null,
    workerLineCode: null,
    category: '',
    severity: 'recurring',
    repairTime: 'little',
    status: action?.studyStatus === 'closed' ? 'closed' : 'under_study',
    description: row.problem,
    studyNotes: action?.studyNotes ?? null,
    study8d: studyDraftFor(row, action),
    vins: [],
    notedAt: row.actionStart,
    createdAt: '',
    updatedAt: ''
  }
}
