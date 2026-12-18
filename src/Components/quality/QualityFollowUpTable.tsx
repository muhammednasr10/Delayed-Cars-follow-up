import { useState } from 'react'
import { ClipboardList, Pencil, Trash2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { ExportableTable } from '../ExportableTable'
import { Modal } from '../Modal'
import { followUpVehicleCount, followUpVinSlots, parseReportStationRejects } from '../../Utils/qualityFollowUpSheet'
import type { FollowUpIndexedRow, FollowUpRowView } from '../../Utils/qualityFollowUpView'

const COL_COUNT = 14
const FIT_CELL = 'px-1.5 py-2 text-center align-middle break-words'
const ACTION_CELL = `${FIT_CELL} sticky end-0 z-20 shadow-[8px_0_12px_rgba(2,6,23,0.55)]`

type Props = {
  items: FollowUpIndexedRow[]
  loading: boolean
  onStartStudy: (item: FollowUpIndexedRow) => void
  onEdit: (item: FollowUpIndexedRow) => void
  onStudy: (item: FollowUpIndexedRow) => void
  onDelete: (item: FollowUpIndexedRow) => void
}

function columnStatusClass(status: FollowUpRowView['status']): string {
  if (status.kind === 'closed') return 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30'
  if (status.kind === 'study') return 'bg-violet-500/15 text-violet-100 ring-violet-400/30'
  return 'bg-amber-500/15 text-amber-100 ring-amber-400/30'
}

function problemClassTone(value: string): string {
  if (value === 'safety') return 'bg-rose-500/15 text-rose-100 ring-rose-400/40'
  if (value === 'function') return 'bg-violet-500/15 text-violet-100 ring-violet-400/40'
  if (value === 'appearance') return 'bg-sky-500/15 text-sky-100 ring-sky-400/40'
  return 'bg-amber-400/15 text-amber-100 ring-amber-300/40'
}

function cell(value: string | undefined) {
  return value?.trim() || '—'
}

function InspectedSoFar({ inspected, target }: { inspected: string; target: string | number }) {
  const inspectedText = inspected.trim() || '—'
  const inspectedNum = Number(inspected)
  const targetNum = Number(target)
  const over = Number.isFinite(inspectedNum) && Number.isFinite(targetNum) && targetNum > 0 && inspectedNum > targetNum
  return <span className={over ? 'font-black text-amber-300' : ''}>{inspectedText}</span>
}

function splitStations(value: string): string[] {
  return value.split(/[,،]/).map(part => part.trim()).filter(Boolean)
}

export function QualityFollowUpTable({
  items,
  loading,
  onStartStudy,
  onEdit,
  onStudy,
  onDelete
}: Props) {
  const { t } = useLang()
  const [stationsItem, setStationsItem] = useState<FollowUpIndexedRow | null>(null)
  const [vinsItem, setVinsItem] = useState<FollowUpIndexedRow | null>(null)
  const stationRow = stationsItem?.row
  const vinNumbers = vinsItem ? followUpVinSlots(vinsItem.row).map(vin => vin.trim()).filter(Boolean) : []
  const reportStations = stationRow ? parseReportStationRejects(stationRow) : []
  const inspectionStations = stationRow ? splitStations(stationRow.stations) : []

  function columnStatusText(status: FollowUpRowView['status']): string {
    if (status.kind === 'closed') return t('qualityNotes.followUp.statusClosed')
    if (status.kind === 'study' && status.step) return t('qualityNotes.followUp.statusStudyStep', { step: status.step })
    if (status.kind === 'study') return t('qualityNotes.followUp.statusStudy')
    return t('qualityNotes.followUp.statusProblem')
  }

  return (
    <ExportableTable
      filename="quality-follow-up"
      title={t('qualityNotes.title')}
      rowCount={loading ? 0 : items.length}
      className="card-industrial overflow-x-auto"
    >
      <table className="w-full min-w-[72rem] table-fixed text-center text-xs">
        <colgroup>
          <col className="w-[6%]" />
          <col className="w-[7%]" />
          <col className="w-[12%]" />
          <col className="w-[7%]" />
          <col className="w-[7%]" />
          <col className="w-[7%]" />
          <col className="w-[8%]" />
          <col className="w-[8%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
          <col className="w-[7%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
          <col className="w-[7%]" />
        </colgroup>
        <thead className="bg-slate-950/90">
          <tr>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.case')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.model')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problem')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problemClass')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.affectedCars')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rootCause')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.assemblyStation')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.progress')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rejected')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.start')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.closure')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.studyCount')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.status')}</th>
            <th className={`${ACTION_CELL} bg-slate-950 font-black text-slate-400`}>{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {loading ? (
            <tr>
              <td colSpan={COL_COUNT} className="px-4 py-12 text-slate-500">
                {t('common.loading')}
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={COL_COUNT} className="px-4 py-12 text-slate-500">
                {t('qualityNotes.followUp.empty')}
              </td>
            </tr>
          ) : (
            items.map(item => {
              const { row, view } = item
              const rejectedHot = view.rejectedOver
              const carCount = followUpVehicleCount(row)
              return (
                <tr
                  key={row.caseId || row.problem}
                  className={`group ${view.late ? 'bg-rose-950/40 hover:bg-rose-950/55' : 'bg-slate-900/30 hover:bg-slate-800/40'}`}
                >
                  <td className={`${FIT_CELL} font-mono text-cyan-100`} dir="ltr">
                    {cell(row.caseId)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-200`}>{cell(row.model)}</td>
                  <td className={FIT_CELL}>
                    <button
                      type="button"
                      onClick={() => setStationsItem(item)}
                      title={[row.defectType, row.defectDetail, row.defectPart].filter(Boolean).join(' — ') || row.problem}
                      className="w-full rounded-lg px-1 py-1 text-slate-100 hover:bg-cyan-500/10 hover:text-cyan-100"
                    >
                      <div className="font-bold">{cell(row.defectType || row.problem)}</div>
                      {row.defectDetail?.trim() && <div className="text-[10px] text-slate-300">{row.defectDetail}</div>}
                      {row.defectPart?.trim() && <div className="text-[10px] text-cyan-200">{row.defectPart}</div>}
                      {row.photoUrl && <img src={row.photoUrl} alt="" className="mx-auto mt-1 h-10 w-10 rounded object-cover" />}
                    </button>
                  </td>
                  <td className={FIT_CELL}>
                    {row.problemClass ? (
                      <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-black ring-1 ${problemClassTone(row.problemClass)}`}>
                        {t(`qualityNotes.followUp.cols.${row.problemClass}`)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={`${FIT_CELL} font-mono`} dir="ltr">
                    {carCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setVinsItem(item)}
                        className="font-bold text-cyan-100 hover:underline"
                      >
                        {carCount}
                      </button>
                    ) : (
                      <span className="text-slate-200">—</span>
                    )}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} title={view.rootCause}>
                    {cell(view.rootCause)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} title={row.assemblyStation}>
                    {cell(row.assemblyStation)}
                  </td>
                  <td className={`${FIT_CELL} font-mono text-slate-200`} dir="ltr" title={t('qualityNotes.followUp.cols.inspectedHint')}>
                    <InspectedSoFar inspected={view.inspected} target={view.target ?? ''} />
                  </td>
                  <td
                    className={`${FIT_CELL} ${rejectedHot ? 'font-black text-rose-300' : 'text-slate-300'}`}
                    dir="ltr"
                    title={rejectedHot ? t('qualityNotes.followUp.rejectedOver') : undefined}
                  >
                    {cell(view.rejectedTotal)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} dir="ltr">
                    <div>{cell(row.actionStart)}</div>
                    {(row.actionHistory ?? []).map(item => (
                      <div key={`${item.round}-${item.date}`} className="text-[10px] text-slate-500">
                        {t('qualityNotes.followUp.actionRound', { n: item.round, date: item.date })}
                      </div>
                    ))}
                  </td>
                  <td
                    className={`${FIT_CELL} text-slate-300`}
                    dir="ltr"
                        title={view.closure.text ? t('qualityNotes.followUp.lastAppearance') : undefined}
                      >
                        <span className={view.late ? 'font-black text-rose-300' : ''}>{cell(view.closure.text)}</span>
                  </td>
                  <td className={`${FIT_CELL} font-mono text-slate-200`} dir="ltr">
                    {view.studyCount}
                  </td>
                  <td className={FIT_CELL}>
                    {view.status.kind === 'closed' ? (
                      <span className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(view.status)}`}>
                        {columnStatusText(view.status)}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartStudy(item)}
                        className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(view.status)}`}
                      >
                        {columnStatusText(view.status)}
                      </button>
                    )}
                    {view.ageDays != null && (
                      <div className="mt-1 text-[10px] font-bold text-slate-400">
                        {view.ageDays === 0 ? t('qualityNotes.followUp.ageToday') : t('qualityNotes.followUp.ageDays', { n: view.ageDays })}
                      </div>
                    )}
                  </td>
                  <td className={`${ACTION_CELL} ${view.late ? 'bg-rose-950 group-hover:bg-rose-900' : 'bg-slate-950 group-hover:bg-slate-900'}`}>
                    <div className="flex items-center justify-center gap-0.5">
                      <button type="button" title={t('common.edit')} onClick={() => onEdit(item)} className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={t('qualityNotes.followUp.studyLog')}
                        aria-label={t('qualityNotes.followUp.studyLog')}
                        onClick={() => onStudy(item)}
                        className="rounded-lg p-1.5 text-violet-200 hover:bg-violet-500/20"
                      >
                        <ClipboardList className="h-4 w-4" />
                      </button>
                      <button type="button" title={t('common.delete')} onClick={() => onDelete(item)} className="rounded-lg p-1.5 text-red-300 hover:bg-red-500/20">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
      <Modal
        open={stationRow != null}
        title={cell(stationRow?.defectType || stationRow?.problem)}
        subtitle={stationRow?.caseId || undefined}
        onClose={() => setStationsItem(null)}
        maxWidthClass="max-w-lg"
      >
        {stationRow && (
          <div className="space-y-4 text-start">
            <section className="space-y-1.5">
              <h4 className="text-sm font-black text-slate-300">{t('qualityNotes.followUp.ownerQuality')}</h4>
              <p className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm font-bold text-slate-100">
                {cell(stationRow.ownerName)}
              </p>
            </section>
            <section className="space-y-1.5">
              <h4 className="text-sm font-black text-slate-300">{t('qualityNotes.followUp.cols.reportStations')}</h4>
              {reportStations.length === 0 ? (
                <p className="text-sm text-slate-500">—</p>
              ) : (
                <ul className="space-y-1">
                  {reportStations.map(item => (
                    <li
                      key={item.station}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2"
                    >
                      <span className="text-sm font-bold text-slate-100">{item.station}</span>
                      <span className="text-end">
                        <span className="block text-[10px] font-bold text-slate-400">{t('qualityNotes.followUp.cols.rejectedAtStation')}</span>
                        <span className="font-mono text-sm font-black text-cyan-200" dir="ltr">
                          {item.qty.trim() || '—'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="space-y-1.5">
              <h4 className="text-sm font-black text-slate-300">{t('qualityNotes.followUp.cols.stations')}</h4>
              {inspectionStations.length === 0 ? (
                <p className="text-sm text-slate-500">—</p>
              ) : (
                <ul className="space-y-1">
                  {inspectionStations.map(station => (
                    <li key={station} className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm font-bold text-slate-100">
                      {station}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
        </Modal>
      <Modal
        open={vinsItem != null}
        title={t('qualityNotes.followUp.vinOpen')}
        subtitle={vinsItem?.row.caseId || undefined}
        onClose={() => setVinsItem(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[140]"
      >
        {vinNumbers.length === 0 ? (
          <p className="text-sm text-slate-500">—</p>
        ) : (
          <ul className="space-y-1">
            {vinNumbers.map((vin, index) => (
              <li
                key={`${vin}-${index}`}
                className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono text-sm font-bold text-slate-100"
                dir="ltr"
              >
                {vin}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </ExportableTable>
  )
}
