import { DEFAULT_KANBAN_SCENARIO, type KanbanScenario } from '../../../Types/kanbanFeeding'

export type ScenarioFieldKey = keyof KanbanScenario

export type ScenarioFieldDef = {
  key: ScenarioFieldKey
  labelKey: string
  min: number
  max?: number
  step: number
  span?: boolean
  tone?: string
  /** الصفر قيمة محفوظة، مش رجوع للافتراضي. */
  allowZero?: boolean
}

export const PLANNING_SCENARIO_FIELDS: ScenarioFieldDef[] = [
  {
    key: 'safetyFactor',
    labelKey: 'warehouses.feeding.settings.safetyFactor',
    min: 1,
    step: 0.05,
    tone: 'text-violet-300'
  },
  { key: 'lotSize', labelKey: 'warehouses.feeding.settings.lotSize', min: 1, step: 1 },
  {
    key: 'warehouseLeadTimeMin',
    labelKey: 'warehouses.feeding.settings.leadTime',
    min: 1,
    step: 1,
    span: true
  }
]

export const CAPACITY_SCENARIO_FIELDS: ScenarioFieldDef[] = [
  { key: 'feedingEfficiencyPct', labelKey: 'warehouses.feeding.settings.efficiency', min: 1, max: 100, step: 1 },
  {
    key: 'cartonDropMinutes',
    labelKey: 'warehouses.feeding.settings.cartonDrop',
    min: 0,
    step: 0.1,
    allowZero: true
  },
  { key: 'cartCapacityCartons', labelKey: 'warehouses.feeding.settings.cartCapacity', min: 1, step: 1 },
  { key: 'cartsPerTrip', labelKey: 'warehouses.feeding.settings.cartsPerTrip', min: 1, step: 1 },
  { key: 'workMinutes', labelKey: 'warehouses.feeding.settings.workMinutes', min: 1, step: 1, span: true }
]

export function scenarioFieldValue(field: ScenarioFieldDef, raw: string): number {
  const parsed = Number(raw)
  if (field.allowZero) return Number.isFinite(parsed) ? parsed : 0
  return parsed || DEFAULT_KANBAN_SCENARIO[field.key]
}
