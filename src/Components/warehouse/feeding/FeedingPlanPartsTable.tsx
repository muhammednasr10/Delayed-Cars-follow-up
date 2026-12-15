import { useMemo, useState } from 'react'
import { useLang } from '../../../i18n/LanguageContext'
import { useFeedingScenarioSettings } from '../../../hooks/useFeedingScenarioSettings'
import { useKanbanCalculationBasis } from '../../../hooks/usePlanningWorkSchedule'
import type { IplPlanDraftRow } from '../feedingShared'
import { FeedingPlanPartCard } from './FeedingPlanPartCard'
import { feedingPlanTableColumns } from './feedingPlanColumns'
import { feedingLotFigures } from './feedingPlanLot'
import { feedingPlanTiming } from './feedingPlanTiming'

type Props = {
  rows: IplPlanDraftRow[]
  modelName: string
  lotSize: number
}

export function FeedingPlanPartsTable({ rows, modelName, lotSize }: Props) {
  const { t } = useLang()
  const { scenario } = useFeedingScenarioSettings()
  const { basis } = useKanbanCalculationBasis(scenario)
  const columns = useMemo(() => feedingPlanTableColumns(), [])
  const [selected, setSelected] = useState<IplPlanDraftRow | null>(null)

  return (
    <>
      <div className="max-h-[32rem] overflow-auto rounded-xl border border-slate-800">
        <table className="w-full min-w-[52rem] text-sm">
          <thead className="sticky top-0 z-10 bg-slate-950/95">
            <tr className="border-b border-slate-800">
              {columns.map(column => (
                <th key={column.id} className={column.headerClass}>
                  {t(column.labelKey)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const lot = feedingLotFigures(row, lotSize)
              const timing = feedingPlanTiming(row, basis, t)
              return (
                <tr key={row.bomItemId} className="border-t border-slate-800/80 hover:bg-slate-900/40">
                  {columns.map(column => (
                    <td key={column.id} className={column.cellClass} dir={column.dir} title={column.title?.(row)}>
                      {column.id === 'partNameAr' ? (
                        <button
                          type="button"
                          className="block max-w-[14rem] truncate text-start font-bold text-white underline-offset-2 hover:text-cyan-200 hover:underline"
                          onClick={() => setSelected(row)}
                        >
                          {column.value(row, { modelName, lot })}
                        </button>
                      ) : (
                        column.value(row, { modelName, lot, ...timing })
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <FeedingPlanPartCard row={selected} modelName={modelName} lotSize={lotSize} onClose={() => setSelected(null)} />
    </>
  )
}
