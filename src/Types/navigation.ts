export type DepartmentId = 'production' | 'warehouses' | 'planning' | 'engineering' | 'maintenance' | 'quality' | 'hr'

export type ProductionPage =
  | 'overview'
  | 'home'
  | 'oee'
  | 'missing'
  | 'vehicles'
  | 'training'
  | 'damagedParts'
  | 'missions'
  | 'requests'
  | 'scratches'
  | 'equipment'
  | 'internalQuality'
  | 'feedback'
  | 'workerProfile'
  | 'settings'

/** المهمات والطلبات والمقترحات: أيقونات ثابتة في الهيدر، مش تبويبات فرعية. */
export const HEADER_SHOP_SHORTCUTS = ['missions', 'requests', 'feedback'] as const

export type HeaderShopShortcut = (typeof HEADER_SHOP_SHORTCUTS)[number]

export function isHeaderShopShortcut(page: string): page is HeaderShopShortcut {
  return (HEADER_SHOP_SHORTCUTS as readonly string[]).includes(page)
}

/** وحدات مش ظاهرة تحت تبويب DM. */
export const DM_HIDDEN_PRODUCTION_PAGES = ['missing', 'vehicles', 'scratches', 'internalQuality'] as const

export function isDmHiddenProductionPage(page: ProductionPage): boolean {
  return (DM_HIDDEN_PRODUCTION_PAGES as readonly string[]).includes(page)
}

export const WORKER_PROFILE_TAB_ORDER = ['data', 'station', 'equipment', 'attendance', 'errors'] as const

export type WorkerProfileTab = (typeof WORKER_PROFILE_TAB_ORDER)[number]

export const PRODUCTION_AREA_ORDER = ['body', 'paint', 'assembly', 'externalRepair', 'dm', 'internalQuality'] as const

export type ProductionArea = (typeof PRODUCTION_AREA_ORDER)[number]

/** أقسام الخط اللي ليها حضور ونواقص. الجودة الداخلية صفحة جنب DM، مش قسم خط. */
export const LINE_SHOP_AREAS = ['body', 'paint', 'assembly', 'externalRepair', 'dm'] as const

export type LineScope = ProductionArea | 'all'

export type EngineeringPage = 'home' | 'ipl' | 'stations' | 'lineBalancing' | 'sop'

export type BomTab = 'consolidated' | 'partList' | 'iplModels' | 'categories' | 'import' | 'dashboard'

export const BOM_TAB_ORDER = [
  'iplModels',
  'categories',
  'import',
  'dashboard'
] as const satisfies readonly BomTab[]

/** ترحيل المفاتيح القديمة (مجمع / قائمة أجزاء / parts) → IPL */
export function normalizeBomTab(tab: string | undefined): BomTab {
  if (
    tab === 'parts' ||
    tab === 'consolidated' ||
    tab === 'partsGd' ||
    tab === 'compare' ||
    tab === 'partList'
  ) {
    return 'iplModels'
  }
  if (BOM_TAB_ORDER.includes(tab as (typeof BOM_TAB_ORDER)[number])) return tab as BomTab
  return 'iplModels'
}

/** مفتاح صلاحية التبويب الفرعي (القديم parts = مجمع) */
export function bomTabPermissionKey(tab: BomTab): string {
  if (tab === 'consolidated' || tab === 'partList') return 'iplModels'
  return tab
}

export const LINE_BALANCING_TAB_ORDER = ['operations', 'timeStudy', 'routing', 'manpower', 'import'] as const

export type LineBalancingTab = (typeof LINE_BALANCING_TAB_ORDER)[number]

export type TrainingTab =
  'org' | 'attendance' | 'manpower' | 'operations' | 'stationSkills' | 'matrix' | 'qualification' | 'expiry'

export const TRAINING_TAB_ORDER = [
  'org',
  'attendance',
  'manpower',
  'operations',
  'stationSkills',
  'matrix',
  'qualification',
  'expiry'
] as const satisfies readonly TrainingTab[]

export const SETTINGS_TAB_ORDER = ['companyJobs', 'administrations', 'models', 'stations', 'colors', 'helperLists', 'equipment', 'users'] as const

export type SettingsTab = (typeof SETTINGS_TAB_ORDER)[number]

export const SETTINGS_STATIONS_SUB_TAB_ORDER = ['assemblyLine'] as const

export type SettingsStationsSubTab = (typeof SETTINGS_STATIONS_SUB_TAB_ORDER)[number]

export type ProductivityTab = 'productivity' | 'stops'

export type ProductivitySubTab = 'daily' | 'monthly'

export type AttendanceSubTab = 'monthly' | 'yearly' | 'today' | 'report'

export const ATTENDANCE_SUB_TABS: AttendanceSubTab[] = ['monthly', 'yearly', 'today', 'report']

/** تبويبات قسم الموارد البشرية */
export const HR_TAB_ORDER = ['current', 'former', 'headcount'] as const

export type HrTab = (typeof HR_TAB_ORDER)[number]

/** تبويبات قسم التخطيط */
export const PLANNING_TAB_ORDER = ['plan', 'workDays', 'tracking', 'orders'] as const

export type PlanningTab = (typeof PLANNING_TAB_ORDER)[number]

/** مستوى عرض خطة الإنتاج داخل تبويب plan */
export const PLAN_SCOPE_ORDER = ['hub', 'monthly', 'annual'] as const

export type PlanScope = (typeof PLAN_SCOPE_ORDER)[number]

export type WarehousesTab = 'home' | 'currentStock' | 'feeding' | 'equipment'

export type WarehousesFeedingSubTab = 'plan' | 'actual' | 'kanban'

export type WarehousesFeedingPlanSubTab = 'ipl' | 'trips'

export type WarehousesEquipmentSubTab = 'racks' | 'carts'

export type QualityTab = 'home' | 'followUp' | 'record' | 'study'

export type AppPage = ProductionPage | EngineeringPage | 'profile'
