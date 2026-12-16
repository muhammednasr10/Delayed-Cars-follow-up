import { Microscope, Pencil, Trash2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { ExportableTable } from '../ExportableTable'
import type { FollowUpRejectedScope } from '../../Utils/qualityFollowUpSheet'
import type { FollowUpIndexedRow, FollowUpRowView } from '../../Utils/qualityFollowUpView'

const COL_COUNT = 16
const FIT_CELL = 'px-1.5 py-2 text-center align-middle break-words'
const ACTION_CELL = `${FIT_CELL} sticky end-0 z-20 shadow-[8px_0_12px_rgba(2,6,23,0.55)]`

type Props = {
  items: FollowUpIndexedRow[]
  loading: boolean
  rejectedScope: FollowUpRejectedScope
  pageTarget: number | null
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

export function QualityFollowUpTable({
  items,
  loading,
  rejectedScope,
  pageTarget,
  onStartStudy,
  onEdit,
  onStudy,
  onDelete
}: Props) {
  const { t } = useLang()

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
      <table className="w-full min-w-[84rem] table-fixed text-center text-xs">
        <colgroup>
          <col className="w-[5%]" />
          <col className="w-[6%]" />
          <col className="w-[9%]" />
          <col className="w-[6%]" />
          <col className="w-[7%]" />
          <col className="w-[7%]" />
          <col className="w-[7%]" />
          <col className="w-[7%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
          <col className="w-[5%]" />
          <col className="w-[5%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
          <col className="w-[6%]" />
        </colgroup>
        <thead className="bg-slate-950/90">
          <tr>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.case')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.model')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problem')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.problemClass')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.owner')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.vin')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rootCause')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.reportStations')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.stations')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.assemblyStation')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.progress')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.rejected')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.start')}</th>
            <th className={`${FIT_CELL} font-black text-slate-400`}>{t('qualityNotes.followUp.cols.closure')}</th>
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
              return (
                <tr
                  key={row.caseId || row.problem}
                  className={`group ${view.late ? 'bg-rose-950/40 hover:bg-rose-950/55' : 'bg-slate-900/30 hover:bg-slate-800/40'}`}
                >
                  <td className={`${FIT_CELL} font-mono text-cyan-100`} dir="ltr">
                    {cell(row.caseId)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-200`}>{cell(row.model)}</td>
                  <td className={`${FIT_CELL} text-slate-100`} title={[row.defectType, row.defectPart].filter(Boolean).join(' — ') || row.problem}>
                    <div>{cell(row.defectType || row.problem)}</div>
                    {row.defectPart?.trim() && <div className="text-[10px] text-cyan-200">{row.defectPart}</div>}
                    {row.photoUrl && <img src={row.photoUrl} alt="" className="mx-auto mt-1 h-10 w-10 rounded object-cover" />}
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
                  <td className={`${FIT_CELL} text-slate-200`}>{cell(row.ownerName)}</td>
                  <td className={`${FIT_CELL} font-mono text-slate-300`} dir="ltr" title={row.vins}>
                    {cell(row.vins)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} title={view.rootCause}>
                    {cell(view.rootCause)}
                  </td>
                  <td
                    className={`${FIT_CELL} ${rejectedScope === 'station' && rejectedHot ? 'font-black text-rose-300' : 'text-slate-300'}`}
                    title={view.reportTitle}
                  >
                    {cell(view.reportTitle)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} title={row.stations}>
                    {cell(row.stations)}
                  </td>
                  <td className={`${FIT_CELL} text-slate-300`} title={row.assemblyStation}>
                    {cell(row.assemblyStation)}
                  </td>
                  <td className={`${FIT_CELL} font-mono text-slate-200`} dir="ltr" title={t('qualityNotes.followUp.cols.inspectedHint')}>
                    <InspectedSoFar inspected={view.inspected} target={pageTarget ?? row.targetQty.trim()} />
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
                        title={
                          view.late
                            ? t('qualityNotes.followUp.closureLate')
                            : view.closure.projected
                              ? t('qualityNotes.followUp.closureExpected')
                              : t('qualityNotes.followUp.closureReached')
                        }
                      >
                        <span className={view.late ? 'font-black text-rose-300' : ''}>{cell(view.closure.text)}</span>
                  </td>
                  <td className={FIT_CELL}>
                    {view.status.kind === 'new' ? (
                      <button
                        type="button"
                        onClick={() => onStartStudy(item)}
                        className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(view.status)}`}
                      >
                        {columnStatusText(view.status)}
                      </button>
                    ) : (
                      <span className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-[11px] font-bold leading-tight ring-1 ${columnStatusClass(view.status)}`}>
                        {columnStatusText(view.status)}
                      </span>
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
                        title={t('qualityNotes.followUp.study')}
                        onClick={() => onStudy(item)}
                        className="rounded-lg p-1.5 text-violet-200 hover:bg-violet-500/20"
                      >
                        <Microscope className="h-4 w-4" />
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
    </ExportableTable>
  )
}
