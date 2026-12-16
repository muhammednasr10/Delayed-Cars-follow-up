import type { AppPagePermissionKey } from './pageAccess'

export type MatrixActionModule = {
  moduleKey: string
  actions?: string[]
}

export type MatrixTreeNode = {
  id: string
  labelKey: string
  descKey?: string
  /** صلاحية ظهور صفحة/تبويب — module_key = pages */
  pagePerm?: string
  actionModules?: MatrixActionModule[]
  children?: MatrixTreeNode[]
}

/** إجراءات خطة الإنتاج والتبويبات الفرعية للإنتاجية */
const PRODUCTION_TAB_ACTIONS = ['view', 'create', 'update', 'delete', 'approve', 'export', 'import'] as const

function productionTabActions(): MatrixActionModule[] {
  return [{ moduleKey: 'production', actions: [...PRODUCTION_TAB_ACTIONS] }]
}

/** إضافة / تعديل / حذف مستقلة لكل صفحة فرعية. */
function pageCrud(pagePerm: string): MatrixActionModule[] {
  return [
    {
      moduleKey: 'pages',
      actions: ['create', 'update', 'delete'].map(action => `${pagePerm}::${action}`)
    }
  ]
}

/** شجرة مصفوفة الصلاحيات — مطابقة للقائمة والتبويبات في التطبيق */
export const PERMISSIONS_MATRIX_TREE: MatrixTreeNode[] = [
  {
    id: 'dept_production',
    labelKey: 'permissions.matrix.depts.production',
    children: [
      {
        id: 'prod_home',
        labelKey: 'nav.home',
        descKey: 'permissions.matrix.pageDesc.production_home',
        pagePerm: 'production_home',
        children: [
          {
            id: 'home_plan',
            labelKey: 'productionOrders.title',
            descKey: 'permissions.matrix.pageDesc.home_card_plan',
            pagePerm: 'production_home__plan'
          },
          {
            id: 'home_orders',
            labelKey: 'productionOrders.ordersSection',
            descKey: 'permissions.matrix.pageDesc.home_card_orders',
            pagePerm: 'production_home__orders'
          },
          {
            id: 'home_entry',
            labelKey: 'productivity.entryTitle',
            descKey: 'permissions.matrix.pageDesc.home_card_entry',
            pagePerm: 'production_home__entry'
          },
          {
            id: 'home_exit',
            labelKey: 'productivity.exitTitle',
            descKey: 'permissions.matrix.pageDesc.home_card_exit',
            pagePerm: 'production_home__exit'
          },
          {
            id: 'home_stops',
            labelKey: 'productivity.tabs.stops',
            descKey: 'permissions.matrix.pageDesc.home_card_stops',
            pagePerm: 'production_home__stops'
          },
          {
            id: 'home_missing',
            labelKey: 'modules.missingParts',
            descKey: 'permissions.matrix.pageDesc.home_card_missing',
            pagePerm: 'production_home__missing'
          },
          {
            id: 'home_damaged',
            labelKey: 'modules.damagedParts',
            descKey: 'permissions.matrix.pageDesc.home_card_damaged',
            pagePerm: 'production_home__damaged'
          },
          {
            id: 'home_scratches',
            labelKey: 'modules.scratches',
            descKey: 'permissions.matrix.pageDesc.home_card_scratches',
            pagePerm: 'production_home__scratches'
          },
          {
            id: 'home_attendance',
            labelKey: 'home.attendanceTodayTitle',
            descKey: 'permissions.matrix.pageDesc.home_card_attendance',
            pagePerm: 'production_home__attendance'
          },
          {
            id: 'home_training',
            labelKey: 'modules.training',
            descKey: 'permissions.matrix.pageDesc.home_card_training',
            pagePerm: 'production_home__training'
          },
          {
            id: 'home_manpower',
            labelKey: 'training.tabs.manpower',
            descKey: 'permissions.matrix.pageDesc.home_card_manpower',
            pagePerm: 'production_home__manpower'
          },
          {
            id: 'home_equipment',
            labelKey: 'modules.equipment',
            descKey: 'permissions.matrix.pageDesc.home_card_equipment',
            pagePerm: 'production_home__equipment'
          },
          {
            id: 'home_ipl',
            labelKey: 'nav.ipl',
            descKey: 'permissions.matrix.pageDesc.home_card_ipl',
            pagePerm: 'production_home__ipl'
          },
          {
            id: 'home_line_balancing',
            labelKey: 'nav.lineBalancing',
            descKey: 'permissions.matrix.pageDesc.home_card_line_balancing',
            pagePerm: 'production_home__line_balancing'
          },
          {
            id: 'home_missions',
            labelKey: 'modules.missions',
            descKey: 'permissions.matrix.pageDesc.home_card_missions',
            pagePerm: 'production_home__missions'
          },
          {
            id: 'home_requests',
            labelKey: 'modules.requests',
            descKey: 'permissions.matrix.pageDesc.home_card_requests',
            pagePerm: 'production_home__requests'
          },
          {
            id: 'home_feedback',
            labelKey: 'modules.feedback',
            descKey: 'permissions.matrix.pageDesc.home_card_feedback',
            pagePerm: 'production_home__feedback'
          },
          {
            id: 'home_profile',
            labelKey: 'myProfile.title',
            descKey: 'permissions.matrix.pageDesc.home_card_profile',
            pagePerm: 'production_home__profile'
          },
          {
            id: 'home_settings',
            labelKey: 'modules.settings',
            descKey: 'permissions.matrix.pageDesc.home_card_settings',
            pagePerm: 'production_home__settings'
          },
          {
            id: 'home_stations',
            labelKey: 'nav.stations',
            descKey: 'permissions.matrix.pageDesc.home_card_stations',
            pagePerm: 'production_home__stations'
          },
          {
            id: 'home_stock',
            labelKey: 'warehouses.tabs.currentStock',
            descKey: 'permissions.matrix.pageDesc.home_card_stock',
            pagePerm: 'production_home__stock'
          },
          {
            id: 'home_feeding',
            labelKey: 'warehouses.tabs.feeding',
            descKey: 'permissions.matrix.pageDesc.home_card_feeding',
            pagePerm: 'production_home__feeding'
          },
          {
            id: 'home_feeding_plan',
            labelKey: 'warehouses.feeding.subTabs.plan',
            descKey: 'permissions.matrix.pageDesc.home_card_feeding_plan',
            pagePerm: 'production_home__feeding_plan'
          },
          {
            id: 'prod_worker_profile',
            labelKey: 'myProfile.title',
            descKey: 'permissions.matrix.pageDesc.production_worker_profile',
            pagePerm: 'production_worker_profile',
            children: [
              { id: 'prod_wp_data', labelKey: 'workerProfile.tabs.data', pagePerm: 'production_worker_profile__data' },
              {
                id: 'prod_wp_station',
                labelKey: 'workerProfile.tabs.station',
                pagePerm: 'production_worker_profile__station'
              },
              {
                id: 'prod_wp_equipment',
                labelKey: 'workerProfile.tabs.equipment',
                pagePerm: 'production_worker_profile__equipment'
              },
              {
                id: 'prod_wp_attendance',
                labelKey: 'workerProfile.tabs.attendance',
                pagePerm: 'production_worker_profile__attendance'
              },
              { id: 'prod_wp_errors', labelKey: 'workerProfile.tabs.errors', pagePerm: 'production_worker_profile__errors' }
            ]
          },
          {
            id: 'prod_missions',
            labelKey: 'nav.missions',
            descKey: 'permissions.matrix.pageDesc.production_missions',
            pagePerm: 'production_missions',
            actionModules: [{ moduleKey: 'missions', actions: ['assign', 'view_all'] }]
          },
          {
            id: 'prod_requests',
            labelKey: 'nav.requests',
            descKey: 'permissions.matrix.pageDesc.production_requests',
            pagePerm: 'production_requests'
          },
          {
            id: 'prod_internal_quality',
            labelKey: 'nav.internalQuality',
            descKey: 'permissions.matrix.pageDesc.production_internal_quality',
            pagePerm: 'production_internal_quality'
          },
          {
            id: 'prod_feedback',
            labelKey: 'nav.feedback',
            descKey: 'permissions.matrix.pageDesc.production_feedback',
            pagePerm: 'production_feedback'
          },
          {
            id: 'prod_settings',
            labelKey: 'nav.settings',
            descKey: 'permissions.matrix.pageDesc.production_settings',
            pagePerm: 'production_settings',
            actionModules: [{ moduleKey: 'settings' }],
            children: [
              {
                id: 'prod_set_admin',
                labelKey: 'settings.tabs.administrations',
                pagePerm: 'production_settings__administrations'
              },
              { id: 'prod_set_models', labelKey: 'settings.tabs.models', pagePerm: 'production_settings__models' },
              { id: 'prod_set_stations', labelKey: 'settings.tabs.stations', pagePerm: 'production_settings__stations' },
              { id: 'prod_set_colors', labelKey: 'settings.tabs.colors', pagePerm: 'production_settings__colors' },
              {
                id: 'prod_set_helper_lists',
                labelKey: 'settings.tabs.helperLists',
                pagePerm: 'production_settings__helperLists'
              },
              {
                id: 'prod_set_equipment',
                labelKey: 'settings.tabs.equipment',
                pagePerm: 'production_settings__equipment'
              },
              {
                id: 'prod_set_company_jobs',
                labelKey: 'settings.tabs.companyJobs',
                pagePerm: 'production_settings__companyJobs'
              },
              {
                id: 'prod_set_users',
                labelKey: 'settings.tabs.users',
                pagePerm: 'production_settings__users',
                actionModules: [{ moduleKey: 'users' }]
              }
            ]
          }
        ]
      },
      {
        id: 'prod_missing',
        labelKey: 'nav.missingParts',
        descKey: 'permissions.matrix.pageDesc.production_missing',
        pagePerm: 'production_missing',
        actionModules: [
          {
            moduleKey: 'missing_parts',
            actions: [
              'view',
              'create',
              'filter',
              'update_status',
              'notes',
              'update',
              'edit_entry_date',
              'delete',
              'complete',
              'bulk_install',
              'export'
            ]
          }
        ],
        children: [
          {
            id: 'mp_active',
            labelKey: 'mp.tabs.active',
            pagePerm: 'production_missing__active'
          },
          {
            id: 'mp_summary',
            labelKey: 'mp.tabs.summary',
            pagePerm: 'production_missing__summary'
          },
          {
            id: 'mp_report',
            labelKey: 'mp.tabs.report',
            pagePerm: 'production_missing__report'
          },
          {
            id: 'mp_history',
            labelKey: 'mp.tabs.history',
            pagePerm: 'production_missing__history'
          },
          {
            id: 'mp_hist_summary',
            labelKey: 'mp.tabs.historySummary',
            pagePerm: 'production_missing__historySummary'
          },
          {
            id: 'mp_hist_diary',
            labelKey: 'mp.tabs.historyDiary',
            pagePerm: 'production_missing__historyDiary'
          },
          {
            id: 'mp_approvals',
            labelKey: 'mp.tabs.approvals',
            pagePerm: 'production_missing__approvals'
          }
        ]
      },
      {
        id: 'prod_vehicles',
        labelKey: 'nav.productivity',
        descKey: 'permissions.matrix.pageDesc.production_productivity',
        pagePerm: 'production_productivity',
        children: [
          {
            id: 'prod_veh_entry',
            labelKey: 'productivity.tabs.entry',
            pagePerm: 'production_productivity__entry',
            actionModules: productionTabActions()
          },
          {
            id: 'prod_veh_exit',
            labelKey: 'productivity.tabs.exit',
            pagePerm: 'production_productivity__exit',
            actionModules: productionTabActions()
          },
          {
            id: 'prod_veh_stops',
            labelKey: 'productivity.tabs.stops',
            pagePerm: 'production_productivity__stops',
            actionModules: productionTabActions()
          },
          {
            id: 'prod_veh_summary',
            labelKey: 'productivity.tabs.productivity',
            pagePerm: 'production_productivity__summary',
            actionModules: productionTabActions()
          }
        ]
      },
      {
        id: 'prod_training',
        labelKey: 'nav.training',
        descKey: 'permissions.matrix.pageDesc.production_training',
        pagePerm: 'production_training',
        actionModules: [{ moduleKey: 'training_matrix' }],
        children: [
          {
            id: 'prod_tr_org',
            labelKey: 'training.tabs.org',
            pagePerm: 'production_training__org',
            actionModules: [{ moduleKey: 'employees' }]
          },
          {
            id: 'prod_tr_att',
            labelKey: 'training.tabs.attendance',
            pagePerm: 'production_training__attendance',
            actionModules: pageCrud('production_training__attendance')
          },
          {
            id: 'prod_tr_man',
            labelKey: 'training.tabs.manpower',
            pagePerm: 'production_training__manpower',
            actionModules: pageCrud('production_training__manpower')
          },
          {
            id: 'prod_tr_ops',
            labelKey: 'training.tabs.operations',
            pagePerm: 'production_training__operations',
            actionModules: pageCrud('production_training__operations')
          },
          {
            id: 'prod_tr_skills',
            labelKey: 'training.tabs.stationSkills',
            pagePerm: 'production_training__stationSkills',
            actionModules: pageCrud('production_training__stationSkills')
          },
          {
            id: 'prod_tr_matrix',
            labelKey: 'training.tabs.matrix',
            pagePerm: 'production_training__matrix',
            actionModules: pageCrud('production_training__matrix')
          },
          {
            id: 'prod_tr_qual',
            labelKey: 'training.tabs.qualification',
            pagePerm: 'production_training__qualification',
            actionModules: pageCrud('production_training__qualification')
          },
          {
            id: 'prod_tr_expiry',
            labelKey: 'training.tabs.expiry',
            pagePerm: 'production_training__expiry',
            actionModules: pageCrud('production_training__expiry')
          }
        ]
      },
      {
        id: 'prod_damaged',
        labelKey: 'nav.damagedParts',
        descKey: 'permissions.matrix.pageDesc.production_damaged_parts',
        pagePerm: 'production_damaged_parts',
        actionModules: [{ moduleKey: 'production' }]
      },
      {
        id: 'prod_scratches',
        labelKey: 'nav.scratches',
        descKey: 'permissions.matrix.pageDesc.production_scratches',
        pagePerm: 'production_scratches'
      },
      {
        id: 'prod_equipment',
        labelKey: 'nav.equipment',
        descKey: 'permissions.matrix.pageDesc.production_equipment',
        pagePerm: 'production_equipment'
      }
    ]
  },
  {
    id: 'dept_planning',
    labelKey: 'permissions.matrix.depts.planning',
    children: [
      {
        id: 'plan_plan',
        labelKey: 'productionOrders.title',
        descKey: 'permissions.matrix.pageDesc.planning_plan',
        pagePerm: 'planning_plan',
        actionModules: productionTabActions()
      },
      {
        id: 'plan_work_days',
        labelKey: 'productionOrders.tabs.workDays',
        descKey: 'permissions.matrix.pageDesc.planning_work_days',
        pagePerm: 'planning_work_days',
        actionModules: productionTabActions()
      },
      {
        id: 'plan_tracking',
        labelKey: 'planning.tracking.tab',
        descKey: 'permissions.matrix.pageDesc.planning_tracking',
        pagePerm: 'planning_tracking',
        actionModules: productionTabActions()
      },
      {
        id: 'plan_orders',
        labelKey: 'productionOrders.ordersSection',
        descKey: 'permissions.matrix.pageDesc.planning_orders',
        pagePerm: 'planning_orders',
        actionModules: productionTabActions()
      }
    ]
  },
  {
    id: 'dept_engineering',
    labelKey: 'permissions.matrix.depts.engineering',
    children: [
      {
        id: 'eng_home',
        labelKey: 'nav.home',
        descKey: 'permissions.matrix.pageDesc.engineering_home',
        pagePerm: 'engineering_home'
      },
      {
        id: 'eng_ipl',
        labelKey: 'nav.ipl',
        descKey: 'permissions.matrix.pageDesc.engineering_ipl',
        pagePerm: 'engineering_ipl',
        actionModules: [{ moduleKey: 'bom' }],
        children: [
          { id: 'eng_bom_models', labelKey: 'bom.tabs.iplModels', pagePerm: 'engineering_ipl__iplModels' },
          { id: 'eng_bom_cat', labelKey: 'bom.tabs.categories', pagePerm: 'engineering_ipl__categories' },
          { id: 'eng_bom_imp', labelKey: 'bom.tabs.import', pagePerm: 'engineering_ipl__import' },
          { id: 'eng_bom_dash', labelKey: 'bom.tabs.dashboard', pagePerm: 'engineering_ipl__dashboard' }
        ]
      },
      {
        id: 'eng_lb',
        labelKey: 'nav.lineBalancing',
        descKey: 'permissions.matrix.pageDesc.engineering_line_balancing',
        pagePerm: 'engineering_line_balancing',
        actionModules: [{ moduleKey: 'station_operations' }],
        children: [
          {
            id: 'eng_lb_ops',
            labelKey: 'lineBalancing.tabs.operations',
            pagePerm: 'engineering_line_balancing__operations'
          },
          {
            id: 'eng_lb_ts',
            labelKey: 'lineBalancing.tabs.timeStudy',
            pagePerm: 'engineering_line_balancing__timeStudy'
          },
          { id: 'eng_lb_rt', labelKey: 'lineBalancing.tabs.routing', pagePerm: 'engineering_line_balancing__routing' },
          {
            id: 'eng_lb_mp',
            labelKey: 'lineBalancing.tabs.manpower',
            pagePerm: 'engineering_line_balancing__manpower'
          },
          { id: 'eng_lb_imp', labelKey: 'lineBalancing.tabs.import', pagePerm: 'engineering_line_balancing__import' }
        ]
      },
      {
        id: 'eng_sop',
        labelKey: 'nav.sop',
        descKey: 'permissions.matrix.pageDesc.engineering_sop',
        pagePerm: 'engineering_sop'
      },
      {
        id: 'eng_stations',
        labelKey: 'nav.stations',
        descKey: 'permissions.matrix.pageDesc.engineering_stations',
        pagePerm: 'engineering_stations',
        actionModules: [{ moduleKey: 'stations' }]
      }
    ]
  },
  {
    id: 'dept_warehouses',
    labelKey: 'permissions.matrix.depts.warehouses',
    children: [
      {
        id: 'wh_home',
        labelKey: 'nav.home',
        descKey: 'permissions.matrix.pageDesc.warehouses_home',
        pagePerm: 'warehouses_home'
      },
      {
        id: 'wh_stock',
        labelKey: 'warehouses.tabs.currentStock',
        descKey: 'permissions.matrix.pageDesc.warehouses_stock',
        pagePerm: 'warehouses_stock',
        actionModules: [{ moduleKey: 'inventory' }]
      },
      {
        id: 'wh_feed',
        labelKey: 'warehouses.tabs.feeding',
        descKey: 'permissions.matrix.pageDesc.warehouses_feeding',
        pagePerm: 'warehouses_feeding',
        children: [
          { id: 'wh_feed_plan', labelKey: 'warehouses.feeding.subTabs.plan', pagePerm: 'warehouses_feeding__plan' },
          {
            id: 'wh_feed_actual',
            labelKey: 'warehouses.feeding.subTabs.actual',
            pagePerm: 'warehouses_feeding__actual'
          }
        ]
      },
      {
        id: 'wh_equipment',
        labelKey: 'warehouses.tabs.equipment',
        descKey: 'permissions.matrix.pageDesc.warehouses_equipment',
        pagePerm: 'warehouses_equipment',
        actionModules: [{ moduleKey: 'inventory' }],
        children: [
          {
            id: 'wh_eq_racks',
            labelKey: 'warehouses.equipment.subTabs.racks',
            pagePerm: 'warehouses_equipment__racks'
          },
          { id: 'wh_eq_carts', labelKey: 'warehouses.equipment.subTabs.carts', pagePerm: 'warehouses_equipment__carts' }
        ]
      }
    ]
  },
  {
    id: 'dept_quality',
    labelKey: 'permissions.matrix.depts.quality',
    children: [
      {
        id: 'quality_notes',
        labelKey: 'qualityNotes.title',
        pagePerm: 'quality_notes',
        actionModules: [{ moduleKey: 'qc' }],
        children: [
          { id: 'quality_follow_up', labelKey: 'qualityNotes.tabs.followUp', pagePerm: 'quality_notes__followUp' },
          { id: 'quality_record', labelKey: 'qualityNotes.tabs.record', pagePerm: 'quality_notes__record' },
          { id: 'quality_study', labelKey: 'qualityNotes.tabs.study', pagePerm: 'quality_notes__study' }
        ]
      }
    ]
  },
  {
    id: 'dept_hr',
    labelKey: 'permissions.matrix.depts.hr',
    children: [
      {
        id: 'hr_workforce',
        labelKey: 'permissions.matrix.hrWorkforce',
        descKey: 'permissions.matrix.moduleDesc.organizational_structure',
        actionModules: [{ moduleKey: 'employees' }, { moduleKey: 'organizational_structure' }]
      }
    ]
  },
  {
    id: 'dept_system',
    labelKey: 'permissions.matrix.depts.system',
    children: [
      {
        id: 'sys_dashboard',
        labelKey: 'permissions.modules.dashboard',
        descKey: 'permissions.matrix.moduleDesc.dashboard',
        actionModules: [{ moduleKey: 'dashboard' }]
      },
      {
        id: 'sys_reports',
        labelKey: 'permissions.modules.reports',
        descKey: 'permissions.matrix.moduleDesc.reports',
        actionModules: [{ moduleKey: 'reports' }]
      }
    ]
  }
]