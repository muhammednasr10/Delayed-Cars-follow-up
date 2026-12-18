import { useEffect, lazy, Suspense, type ReactNode } from 'react'
import { Database, Languages, LogOut, PanelRightOpen, Settings, UserCircle } from 'lucide-react'
import { ThemeProvider } from './theme/ThemeContext'
import { ThemeToggle } from './theme/ThemeToggle'
import { AppLogo } from './Components/AppLogo'
import { AuthProvider, profileIsAdmin, useAuth } from './Context/AuthContext'
import { PermissionsProvider, usePermissions } from './Context/PermissionsContext'
import { AppPeriodProvider } from './Context/AppPeriodContext'
import { NavigationProvider, useNavigation } from './Context/NavigationContext'
import { VehiclesProvider } from './Context/VehiclesContext'
import { LanguageProvider, useLang } from './i18n/LanguageContext'
import { AppSidebar } from './Components/AppSidebar'
import { DepartmentTopBar } from './Components/layout/DepartmentTopBar'
import { HeaderPeriodControl } from './Components/layout/HeaderPeriodControl'
import { HeaderShopShortcuts } from './Components/layout/HeaderShopShortcuts'
import { HeaderNotificationsBell } from './Components/layout/HeaderNotificationsBell'
import { NotificationInboxProvider } from './Context/NotificationInboxProvider'
import { PushOpenListener } from './Components/layout/notifications/PushOpenListener'
import { LoginPage } from './Pages/shared/LoginPage'
import { MyProfilePage } from './Pages/shared/MyProfilePage'
import { DepartmentPlaceholderPage } from './Pages/shared/DepartmentPlaceholderPage'
import { GlobalHomePage } from './Pages/shared/GlobalHomePage'
import { ProductionAreaPlaceholderPage } from './Pages/production/ProductionAreaPlaceholderPage'
import { useCanAccessSettings } from './hooks/useCanAccessSettings'
import { useCanViewPage } from './hooks/useCanViewPage'
import { productivityNavVisible } from './config/pageTabAccess'
import { isProductivityRecorder } from './Utils/assemblyAreas'
import { isHeaderShopShortcut } from './Types/navigation'
import {
  pagePermForEngineering,
  pagePermForPlanning,
  pagePermForProduction,
  pagePermForQuality,
  canViewAnyWarehousesPage
} from './config/pageAccess'
import { formatRoleBadge } from './Utils/roleBadge'
import { PwaInstallPrompt } from './Components/PwaInstallPrompt'
import { PwaInstallButton } from './Components/PwaInstallButton'
import { usePresenceHeartbeat } from './hooks/usePresenceHeartbeat'

export type { AppPage as Page, DepartmentId, ProductionPage, EngineeringPage } from './Types/navigation'

const HomePage = lazy(() => import('./Pages/production/HomePage').then(m => ({ default: m.HomePage })))
const ProductionOverviewPage = lazy(() =>
  import('./Pages/production/ProductionOverviewPage').then(m => ({ default: m.ProductionOverviewPage }))
)
const LineShopRoutes = lazy(() =>
  import('./Pages/production/LineShopRoutes').then(m => ({ default: m.LineShopRoutes }))
)
const MissingPartsPage = lazy(() =>
  import('./Pages/production/MissingPartsPage').then(m => ({ default: m.MissingPartsPage }))
)
const TrainingMatrixPage = lazy(() =>
  import('./Pages/production/TrainingMatrixPage').then(m => ({ default: m.TrainingMatrixPage }))
)
const SettingsPage = lazy(() => import('./Pages/production/SettingsPage').then(m => ({ default: m.SettingsPage })))
const BomPage = lazy(() => import('./Pages/engineering/BomPage').then(m => ({ default: m.BomPage })))
const LineBalancingPage = lazy(() =>
  import('./Pages/engineering/LineBalancingPage').then(m => ({ default: m.LineBalancingPage }))
)
const SopPage = lazy(() => import('./Pages/engineering/SopPage').then(m => ({ default: m.SopPage })))
const ProductivityPage = lazy(() =>
  import('./Pages/production/ProductivityPage').then(m => ({ default: m.ProductivityPage }))
)
const MissionsPage = lazy(() => import('./Pages/production/MissionsPage').then(m => ({ default: m.MissionsPage })))
const RequestsPage = lazy(() => import('./Pages/production/RequestsPage').then(m => ({ default: m.RequestsPage })))
const ScratchesPage = lazy(() => import('./Pages/production/ScratchesPage').then(m => ({ default: m.ScratchesPage })))
const EquipmentPage = lazy(() => import('./Pages/production/EquipmentPage').then(m => ({ default: m.EquipmentPage })))
const AssemblyOeePage = lazy(() => import('./Pages/production/AssemblyOeePage').then(m => ({ default: m.AssemblyOeePage })))
const InternalQualityPage = lazy(() =>
  import('./Pages/production/InternalQualityPage').then(m => ({ default: m.InternalQualityPage }))
)
const FeedbackPage = lazy(() => import('./Pages/production/FeedbackPage').then(m => ({ default: m.FeedbackPage })))
const ExternalRepairPage = lazy(() =>
  import('./Pages/production/ExternalRepairPage').then(m => ({ default: m.ExternalRepairPage }))
)
const DmAreaPage = lazy(() => import('./Pages/production/DmAreaPage').then(m => ({ default: m.DmAreaPage })))
const PlanningPage = lazy(() => import('./Pages/planning/PlanningPage').then(m => ({ default: m.PlanningPage })))
const QualityPage = lazy(() => import('./Pages/quality/QualityPage').then(m => ({ default: m.QualityPage })))
const HrPage = lazy(() => import('./Pages/hr/HrPage').then(m => ({ default: m.HrPage })))
const EngineeringHomePage = lazy(() =>
  import('./Pages/engineering/EngineeringHomePage').then(m => ({ default: m.EngineeringHomePage }))
)
const WarehousesPage = lazy(() =>
  import('./Pages/warehouses/WarehousesPage').then(m => ({ default: m.WarehousesPage }))
)

function LazyPage({ children }: { children: ReactNode }) {
  const { t } = useLang()
  return (
    <Suspense fallback={<p className="p-8 text-center text-slate-400">{t('common.loading')}</p>}>{children}</Suspense>
  )
}

function Shell() {
  const { configured, loading, session, profile, signOut, displayRole } = useAuth()
  const { canAccess: canAccessSettings } = useCanAccessSettings()
  const { loading: permsLoading, canViewModule, loadError: permsLoadError, reload: reloadPermissions } = usePermissions()
  const { canViewPage, canViewTab, loading: pagesLoading } = useCanViewPage()
  const { t, lang, toggle } = useLang()
  const nav = useNavigation()

  usePresenceHeartbeat(Boolean(session))

  let badgeRole = formatRoleBadge(profile, displayRole, t)
  if (profileIsAdmin(profile) && badgeRole === t('permissions.roleCodes.viewer')) {
    badgeRole = t('permissions.roleCodes.admin')
  }

  useEffect(() => {
    if (!canAccessSettings && nav.productionPage === 'settings') {
      nav.setProductionPage('home')
    }
  }, [canAccessSettings, nav.productionPage, nav.setProductionPage])

  useEffect(() => {
    if (nav.productionPage === 'damagedParts' && nav.productionArea !== 'dm') {
      nav.navigate({ productionArea: 'dm', productionPage: 'damagedParts' })
    }
    if (nav.productionPage === 'internalQuality' && nav.productionArea !== 'internalQuality') {
      nav.navigate({ productionArea: 'internalQuality', productionPage: 'internalQuality' })
    }
    if (nav.productionPage === 'oee' && nav.productionArea !== 'assembly') {
      nav.setProductionPage('home')
    }
  }, [nav.productionArea, nav.productionPage, nav.navigate, nav.setProductionPage])

  useEffect(() => {
    if (nav.department === 'engineering' && nav.engineeringPage === 'stations') {
      nav.navigate({
        department: 'production',
        productionArea: 'assembly',
        productionPage: 'settings',
        settingsTab: 'stations',
        showGlobalHome: false
      })
    }
  }, [nav.department, nav.engineeringPage, nav.navigate])

  if (!configured) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-4 text-slate-100">
        <div className="max-w-md card-industrial p-8 text-center">
          <Database className="mx-auto mb-3 h-8 w-8 text-cyan-300" />
          <h1 className="text-lg font-black text-white">Supabase</h1>
          <p className="mt-2 text-sm text-slate-400">
            Add <code className="text-cyan-300">VITE_SUPABASE_URL</code> and
            <code className="text-cyan-300"> VITE_SUPABASE_ANON_KEY</code> to your .env file, then restart.
          </p>
        </div>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 px-4 text-center">
        <p className="max-w-md text-lg font-black leading-relaxed text-cyan-200 sm:text-xl">
          {t('developer.bootLoading')}
        </p>
      </main>
    )
  }

  if (!session) return <LoginPage />

  const navLoading = permsLoading || pagesLoading
  const canShowEngineeringIpl = canAccessSettings || canViewPage(pagePermForEngineering('ipl'))
  const canViewQuality = navLoading || canViewPage(pagePermForQuality())
  const canViewWarehouses = navLoading || canViewAnyWarehousesPage(canViewPage)
  const canViewHr = navLoading || canViewModule('employees')
  const canViewEngineeringHome = navLoading || canViewPage(pagePermForEngineering('home'))

  return (
    <NotificationInboxProvider>
    <PushOpenListener />
    <VehiclesProvider>
      <AppSidebar />
      <main className="app-canvas flex h-dvh min-h-0 flex-col overflow-hidden px-2 pt-2 text-slate-100 sm:px-6 sm:pt-3 lg:px-8">
        <div className="mx-auto flex min-h-0 w-full max-w-[96rem] flex-1 flex-col">
          <div className="relative z-40 shrink-0 space-y-1.5 pb-2">
          <header className="relative z-50 flex flex-col gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-950/95 p-1.5 shadow-2xl shadow-black/20 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-3">
            <div className="flex min-w-0 items-center gap-1.5 sm:flex-1 sm:gap-3">
              <button
                type="button"
                onClick={() => nav.setSidebarOpen(true)}
                className="shrink-0 rounded-xl bg-violet-600 p-2.5 text-white shadow-lg shadow-violet-900/30 hover:bg-violet-500 sm:px-3"
                aria-label={t('sidebar.openMenu')}
              >
                <PanelRightOpen className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => nav.openGlobalHome()}
                className="flex min-w-0 items-center gap-2 rounded-xl text-start transition hover:opacity-90 sm:gap-3"
                title={t('nav.globalHome')}
              >
                <AppLogo className="p-1 sm:p-1.5" imgClassName="h-7 w-7 sm:h-8 sm:w-8" />
                <div className="min-w-0">
                  <p className="hidden text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300 sm:block">
                    {t('brand')}
                  </p>
                  <h1 className="truncate text-sm font-black text-white sm:text-xl">{t('app.title')}</h1>
                </div>
              </button>
              <button
                type="button"
                onClick={() => nav.openProfile()}
                className={`touch-target flex shrink-0 items-center gap-2 rounded-xl border px-1.5 py-1 text-xs transition sm:px-2 sm:py-1.5 ${
                  nav.showProfile
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-100'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:bg-slate-800'
                }`}
                title={t('myProfile.title')}
              >
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
                ) : (
                  <UserCircle className="h-8 w-8 shrink-0 text-slate-500" />
                )}
                <span className="hidden max-w-[12rem] truncate font-black text-cyan-300 sm:inline">{badgeRole}</span>
              </button>
            </div>

            <div className="flex w-full min-w-0 items-center gap-1 overflow-x-auto [&>*]:shrink-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto sm:gap-2 sm:overflow-visible">
              <HeaderShopShortcuts />
              <HeaderPeriodControl />
              {canAccessSettings && (
                <button
                  type="button"
                  onClick={() =>
                    nav.navigate({
                      department: 'production',
                      productionArea: 'assembly',
                      productionPage: 'settings',
                      settingsTab: 'administrations',
                      showGlobalHome: false,
                      showProfile: false
                    })
                  }
                  className={`touch-target rounded-xl p-2.5 transition ${
                    !nav.showProfile && nav.productionPage === 'settings'
                      ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                  title={t('nav.settings')}
                  aria-label={t('nav.settings')}
                >
                  <Settings className="h-5 w-5" />
                </button>
              )}
              <PwaInstallButton />
              <HeaderNotificationsBell />
              <ThemeToggle />
              <button
                type="button"
                onClick={toggle}
                className="touch-target rounded-xl bg-slate-800 p-2.5 text-slate-200 hover:bg-slate-700"
                title={lang === 'ar' ? 'EN' : 'عربي'}
                aria-label={lang === 'ar' ? 'EN' : 'عربي'}
              >
                <Languages className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={signOut}
                className="touch-target rounded-xl bg-slate-800 p-2.5 text-slate-200 hover:bg-slate-700"
                title={t('common.logout')}
                aria-label={t('common.logout')}
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </header>

          <DepartmentTopBar />
          </div>

          <div className="relative z-0 min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-y-contain pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:space-y-5">
          {permsLoadError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              <p className="font-bold">{t('permissions.loadFailed')}</p>
              <button
                type="button"
                onClick={() => void reloadPermissions({ force: true })}
                className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300"
              >
                {t('permissions.retryLoad')}
              </button>
            </div>
          )}

          {nav.showProfile && <MyProfilePage onBack={() => nav.closeProfile()} />}

          {!nav.showProfile && nav.showGlobalHome && <GlobalHomePage />}

          {!nav.showProfile &&
            !nav.showGlobalHome &&
            nav.department !== 'production' &&
            nav.department !== 'engineering' &&
            nav.department !== 'planning' &&
            nav.department !== 'warehouses' &&
            nav.department !== 'quality' &&
            nav.department !== 'hr' && (
              <DepartmentPlaceholderPage
                department={nav.department}
                onOpenProduction={() => nav.selectDepartment('production')}
              />
            )}

          {!nav.showProfile &&
            !nav.showGlobalHome &&
            nav.department === 'planning' &&
            (navLoading ||
              canViewPage(pagePermForPlanning('plan')) ||
              canViewPage(pagePermForPlanning('workDays')) ||
              canViewPage(pagePermForPlanning('tracking')) ||
              canViewPage(pagePermForPlanning('orders'))) && (
              <LazyPage>
                <PlanningPage />
              </LazyPage>
            )}

          {!nav.showProfile && !nav.showGlobalHome && nav.department === 'warehouses' && canViewWarehouses && (
            <LazyPage>
              <WarehousesPage />
            </LazyPage>
          )}

          {!nav.showProfile && !nav.showGlobalHome && nav.department === 'quality' && canViewQuality && (
            <LazyPage>
              <QualityPage />
            </LazyPage>
          )}

          {!nav.showProfile && !nav.showGlobalHome && nav.department === 'hr' && canViewHr && (
            <LazyPage>
              <HrPage />
            </LazyPage>
          )}

          {!nav.showProfile && !nav.showGlobalHome && nav.department === 'production' && (
            <>
              {nav.productionPage === 'settings' && canViewPage(pagePermForProduction('settings')) && (
                <LazyPage>
                  <SettingsPage />
                </LazyPage>
              )}
              {nav.productionPage === 'overview' && (navLoading || canViewPage(pagePermForProduction('home'))) && (
                <LazyPage>
                  <ProductionOverviewPage />
                </LazyPage>
              )}
              {isHeaderShopShortcut(nav.productionPage) && (
                <>
                  {nav.productionPage === 'missions' &&
                    (navLoading || canViewPage(pagePermForProduction('missions'))) && (
                      <LazyPage>
                        <MissionsPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'requests' &&
                    (navLoading || canViewPage(pagePermForProduction('requests'))) && (
                      <LazyPage>
                        <RequestsPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'feedback' &&
                    (navLoading || canViewPage(pagePermForProduction('feedback'))) && (
                      <LazyPage>
                        <FeedbackPage />
                      </LazyPage>
                    )}
                </>
              )}
              {!isHeaderShopShortcut(nav.productionPage) && nav.productionArea === 'body' && (
                <LazyPage>
                  <LineShopRoutes area="body" />
                </LazyPage>
              )}
              {!isHeaderShopShortcut(nav.productionPage) && nav.productionArea === 'paint' && (
                <LazyPage>
                  <LineShopRoutes area="paint" />
                </LazyPage>
              )}
              {!isHeaderShopShortcut(nav.productionPage) && nav.productionArea === 'externalRepair' && nav.productionPage !== 'overview' && nav.productionPage !== 'settings' && (
                <LazyPage>
                  <ExternalRepairPage />
                </LazyPage>
              )}
              {!isHeaderShopShortcut(nav.productionPage) && nav.productionArea === 'dm' && nav.productionPage !== 'overview' && nav.productionPage !== 'settings' && (
                <LazyPage>
                  <DmAreaPage />
                </LazyPage>
              )}
              {!isHeaderShopShortcut(nav.productionPage) &&
                nav.productionArea === 'internalQuality' &&
                nav.productionPage !== 'overview' &&
                nav.productionPage !== 'settings' &&
                (navLoading || canViewPage(pagePermForProduction('internalQuality'))) && (
                  <LazyPage>
                    <InternalQualityPage />
                  </LazyPage>
                )}
              {!isHeaderShopShortcut(nav.productionPage) &&
                nav.productionPage !== 'overview' &&
                nav.productionArea !== 'assembly' &&
                nav.productionArea !== 'body' &&
                nav.productionArea !== 'paint' &&
                nav.productionArea !== 'externalRepair' &&
                nav.productionArea !== 'dm' &&
                nav.productionArea !== 'internalQuality' &&
                nav.productionPage !== 'settings' && <ProductionAreaPlaceholderPage area={nav.productionArea} />}
              {!isHeaderShopShortcut(nav.productionPage) && nav.productionPage !== 'overview' && nav.productionArea === 'assembly' && (
                <>
                  {nav.productionPage === 'home' && (navLoading || canViewPage(pagePermForProduction('home'))) && (
                    <LazyPage>
                      <HomePage />
                    </LazyPage>
                  )}
                  {nav.productionPage === 'oee' && (navLoading || canViewPage(pagePermForProduction('home'))) && (
                    <LazyPage>
                      <AssemblyOeePage />
                    </LazyPage>
                  )}
                  {nav.productionPage === 'missing' &&
                    (navLoading || canViewPage(pagePermForProduction('missing'))) && (
                      <LazyPage>
                        <MissingPartsPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'vehicles' &&
                    (navLoading ||
                      productivityNavVisible(
                        canViewPage,
                        canViewTab,
                        isProductivityRecorder(profile?.system_role_code, profile?.system_role_name_ar)
                      )) && (
                      <LazyPage>
                        <ProductivityPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'training' &&
                    (navLoading || canViewPage(pagePermForProduction('training'))) && (
                      <LazyPage>
                        <TrainingMatrixPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'scratches' &&
                    (navLoading || canViewPage(pagePermForProduction('scratches'))) && (
                      <LazyPage>
                        <ScratchesPage />
                      </LazyPage>
                    )}
                  {nav.productionPage === 'equipment' &&
                    (navLoading || canViewPage(pagePermForProduction('equipment'))) && (
                      <LazyPage>
                        <EquipmentPage />
                      </LazyPage>
                    )}
                </>
              )}
            </>
          )}

          {!nav.showProfile && !nav.showGlobalHome && nav.department === 'engineering' && (
            <>
              {nav.engineeringPage === 'home' && canViewEngineeringHome && (
                <LazyPage>
                  <EngineeringHomePage />
                </LazyPage>
              )}
              {nav.engineeringPage === 'ipl' && canShowEngineeringIpl && (
                <LazyPage>
                  <BomPage />
                </LazyPage>
              )}
              {nav.engineeringPage === 'lineBalancing' &&
                (navLoading || canViewPage(pagePermForEngineering('lineBalancing'))) && (
                  <LazyPage>
                    <LineBalancingPage />
                  </LazyPage>
                )}
              {nav.engineeringPage === 'sop' && (navLoading || canViewPage(pagePermForEngineering('sop'))) && (
                <LazyPage>
                  <SopPage />
                </LazyPage>
              )}
              {nav.engineeringPage === 'ipl' && !canShowEngineeringIpl && (
                <DepartmentPlaceholderPage
                  department="engineering"
                  onOpenProduction={() => nav.selectDepartment('production')}
                />
              )}
            </>
          )}
          </div>
        </div>
      </main>
    </VehiclesProvider>
    </NotificationInboxProvider>
  )
}

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <PermissionsProvider>
            <NavigationProvider>
              <AppPeriodProvider>
                <Shell />
              </AppPeriodProvider>
            </NavigationProvider>
          </PermissionsProvider>
        </AuthProvider>
        <PwaInstallPrompt />
      </LanguageProvider>
    </ThemeProvider>
  )
}

export default App
