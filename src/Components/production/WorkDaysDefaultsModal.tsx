import { useEffect, useState } from 'react'
import { Settings2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import type { ProductionPlanWorkDayRow } from '../../Types/productionPlanWorkDayDaily'
import {
  inferMonthPlannedHours,
  inferWeekendOffMode,
  type WeekendOffMode
} from '../../Utils/productionPlanWorkDayDaily'
import { DEFAULT_PLANNED_WORK_HOURS } from '../../Utils/workScheduleDefaults'
import { Field, inputCls } from '../FormField'
import { Modal } from '../Modal'

type Props = {
  open: boolean
  saving: boolean
  rows: Pick<ProductionPlanWorkDayRow, 'workDate' | 'dayType' | 'plannedHours'>[]
  onClose: () => void
  onApply: (plannedHours: number, weekend: WeekendOffMode) => Promise<boolean>
}

const WEEKEND_OPTIONS: WeekendOffMode[] = ['friday_saturday', 'friday']

export function WorkDaysDefaultsModal({ open, saving, rows, onClose, onApply }: Props) {
  const { t } = useLang()
  const [hours, setHours] = useState(DEFAULT_PLANNED_WORK_HOURS)
  const [weekend, setWeekend] = useState<WeekendOffMode>('friday_saturday')

  useEffect(() => {
    if (!open) return
    setHours(inferMonthPlannedHours(rows))
    setWeekend(inferWeekendOffMode(rows))
  }, [open, rows])

  return (
    <Modal
      open={open}
      title={t('productionOrders.workDaysTab.defaults.title')}
      subtitle={t('productionOrders.workDaysTab.defaults.hint')}
      icon={<Settings2 className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-200"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={saving || hours <= 0}
            onClick={() => void onApply(hours, weekend).then(ok => { if (ok) onClose() })}
            className="rounded-xl bg-violet-500 px-6 py-2.5 text-sm font-black text-slate-950 disabled:opacity-50"
          >
            {saving ? t('common.saving') : t('productionOrders.workDaysTab.defaults.apply')}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label={t('productionOrders.workDaysTab.defaults.plannedHours')}>
          <input
            type="number"
            min={0.5}
            step={0.5}
            className={inputCls()}
            value={hours || ''}
            onChange={e => setHours(Math.max(0, Number(e.target.value) || 0))}
          />
        </Field>
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-slate-300">{t('productionOrders.workDaysTab.defaults.weekend')}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {WEEKEND_OPTIONS.map(option => {
              const selected = weekend === option
              return (
                <label
                  key={option}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold ${
                    selected
                      ? 'border-violet-400/70 bg-violet-500/15 text-violet-100'
                      : 'border-slate-700 bg-slate-950/40 text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="weekend-off"
                    className="h-4 w-4 accent-violet-500"
                    checked={selected}
                    onChange={() => setWeekend(option)}
                  />
                  {t(`productionOrders.workDaysTab.defaults.${option === 'friday' ? 'fridayOnly' : 'fridaySaturday'}`)}
                </label>
              )
            })}
          </div>
        </fieldset>
      </div>
    </Modal>
  )
}
