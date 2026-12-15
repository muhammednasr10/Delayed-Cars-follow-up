import { useMemo } from 'react'
import { Package } from 'lucide-react'
import { useLang } from '../../../i18n/LanguageContext'
import { Modal } from '../../Modal'
import type { IplPlanDraftRow } from '../feedingShared'
import { feedingPlanCardFields } from './feedingPlanColumns'
import { feedingLotFigures } from './feedingPlanLot'

type Props = {
  row: IplPlanDraftRow | null
  modelName: string
  lotSize: number
  onClose: () => void
}

export function FeedingPlanPartCard({ row, modelName, lotSize, onClose }: Props) {
  const { t } = useLang()
  const fields = useMemo(() => feedingPlanCardFields(), [])
  const lot = row ? feedingLotFigures(row, lotSize) : null

  return (
    <Modal
      open={row != null}
      title={row?.partNameAr || t('warehouses.feeding.cols.partNameAr')}
      subtitle={row ? [row.partNumber, modelName].filter(Boolean).join(' · ') : undefined}
      icon={<Package className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      {row && lot ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {fields.map(field => (
            <div
              key={field.id}
              className={`rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 ${field.wide ? 'sm:col-span-2' : ''}`}
            >
              <dt className="text-[10px] font-bold text-slate-500">{t(field.labelKey)}</dt>
              <dd className="mt-1 text-sm font-bold text-slate-100" dir={field.dir}>
                {field.value(row, { modelName, lot })}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </Modal>
  )
}
