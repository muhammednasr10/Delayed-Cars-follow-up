import { useLang } from '../../i18n/LanguageContext'
import { inputCls } from '../FormField'
import type { KanbanScenario } from '../../Types/kanbanFeeding'
import { formatShiftRange } from '../../Utils/workScheduleDefaults'
import { usePlanningWorkSchedule } from '../../hooks/usePlanningWorkSchedule'
import {
  CAPACITY_SCENARIO_FIELDS,
  PLANNING_SCENARIO_FIELDS,
  scenarioFieldValue,
  type ScenarioFieldDef
} from './feeding/scenarioFieldDefs'

type Props = {
  scenario: KanbanScenario
  onChange: <K extends keyof KanbanScenario>(key: K, value: KanbanScenario[K]) => void
}

export function FeedingScenarioFields({ scenario, onChange }: Props) {
  const { t } = useLang()
  const { jph, shiftStart, shiftEnd, shiftHours, loading } = usePlanningWorkSchedule()

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-700/60 bg-slate-900/50 p-3">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          {t('warehouses.feeding.settings.fromPlanning')}
        </p>
        <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
          <Readout label={t('warehouses.feeding.settings.jph')} value={loading ? '…' : String(jph)} emphasize />
          <Readout
            label={t('warehouses.feeding.settings.shiftTimes')}
            value={formatShiftRange(shiftStart, shiftEnd)}
            ltr
          />
          <Readout
            label={t('warehouses.feeding.settings.shiftHours')}
            value={`${shiftHours} ${t('warehouses.kanban.hours')}`}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">{t('warehouses.feeding.settings.fromPlanningHint')}</p>
      </div>

      <ScenarioFieldGrid fields={PLANNING_SCENARIO_FIELDS} scenario={scenario} onChange={onChange} />
      <ScenarioFieldGrid fields={CAPACITY_SCENARIO_FIELDS} scenario={scenario} onChange={onChange} />
    </div>
  )
}

function Readout({
  label,
  value,
  emphasize,
  ltr
}: {
  label: string
  value: string
  emphasize?: boolean
  ltr?: boolean
}) {
  return (
    <div>
      <span className="text-xs text-slate-500">{label}</span>
      <p
        className={emphasize ? 'font-black text-violet-200' : 'font-bold text-slate-200'}
        dir={ltr ? 'ltr' : undefined}
      >
        {value}
      </p>
    </div>
  )
}

function ScenarioFieldGrid({
  fields,
  scenario,
  onChange
}: {
  fields: ScenarioFieldDef[]
  scenario: KanbanScenario
  onChange: Props['onChange']
}) {
  const { t } = useLang()
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fields.map(field => (
        <label key={field.key} className={`block space-y-1 ${field.span ? 'sm:col-span-2' : ''}`}>
          <span className={`text-xs font-bold ${field.tone ?? 'text-slate-400'}`}>{t(field.labelKey)}</span>
          <input
            type="number"
            min={field.min}
            max={field.max}
            step={field.step}
            className={inputCls()}
            value={scenario[field.key]}
            onChange={event =>
              onChange(field.key, scenarioFieldValue(field, event.target.value) as KanbanScenario[typeof field.key])
            }
          />
        </label>
      ))}
    </div>
  )
}
