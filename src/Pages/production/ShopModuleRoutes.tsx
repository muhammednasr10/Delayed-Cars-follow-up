import { useAuth } from '../../Context/AuthContext'
import { useNavigation } from '../../Context/NavigationContext'
import { useCanViewPage } from '../../hooks/useCanViewPage'
import { pagePermForProduction } from '../../config/pageAccess'
import { productivityNavVisible } from '../../config/pageTabAccess'
import { isProductivityRecorder } from '../../Utils/assemblyAreas'
import { HomePage } from './HomePage'
import { ScopedShopHomePage } from './ScopedShopHomePage'
import { MissingPartsPage } from './MissingPartsPage'
import { ProductivityPage } from './ProductivityPage'
import { TrainingMatrixPage } from './TrainingMatrixPage'
import { DamagedPartsPage } from './DamagedPartsPage'
import { MissionsPage } from './MissionsPage'
import { RequestsPage } from './RequestsPage'
import { ScratchesPage } from './ScratchesPage'
import { EquipmentPage } from './EquipmentPage'
import { InternalQualityPage } from './InternalQualityPage'
import { FeedbackPage } from './FeedbackPage'

type Props = {
  /** وحدة العمالة: العامل الجديد يتحط عليها، والقائمة تتعرض منها ومن أبنائها. */
  workforceOrgUnitId?: string | null
  workforceLabel?: string
}

/** وحدات القسم المفتوح. لو فيه وحدة تنظيمية، الأرقام تخصها ومش أرقام التجميع. */
export function ShopModuleRoutes({ workforceOrgUnitId = null, workforceLabel }: Props) {
  const nav = useNavigation()
  const { profile } = useAuth()
  const { canViewPage, canViewTab, loading: navLoading } = useCanViewPage()
  const recorder = isProductivityRecorder(profile?.system_role_code, profile?.system_role_name_ar)
  const page = nav.productionPage

  if (page === 'home' && (navLoading || canViewPage(pagePermForProduction('home')))) {
    if (workforceOrgUnitId) {
      return <ScopedShopHomePage orgUnitId={workforceOrgUnitId} title={workforceLabel || ''} />
    }
    return <HomePage />
  }
  if (page === 'missing' && (navLoading || canViewPage(pagePermForProduction('missing')))) {
    return <MissingPartsPage />
  }
  if (page === 'vehicles' && (navLoading || productivityNavVisible(canViewPage, canViewTab, recorder))) {
    return <ProductivityPage />
  }
  if (page === 'training' && (navLoading || canViewPage(pagePermForProduction('training')))) {
    return <TrainingMatrixPage workforceOrgUnitId={workforceOrgUnitId} workforceLabel={workforceLabel} />
  }
  if (page === 'damagedParts' && (navLoading || canViewPage(pagePermForProduction('damagedParts')))) {
    return <DamagedPartsPage />
  }
  if (page === 'missions' && (navLoading || canViewPage(pagePermForProduction('missions')))) {
    return <MissionsPage />
  }
  if (page === 'requests' && (navLoading || canViewPage(pagePermForProduction('requests')))) {
    return <RequestsPage />
  }
  if (page === 'scratches' && (navLoading || canViewPage(pagePermForProduction('scratches')))) {
    return <ScratchesPage />
  }
  if (page === 'equipment' && (navLoading || canViewPage(pagePermForProduction('equipment')))) {
    return <EquipmentPage />
  }
  if (page === 'internalQuality' && (navLoading || canViewPage(pagePermForProduction('internalQuality')))) {
    return <InternalQualityPage />
  }
  if (page === 'feedback' && (navLoading || canViewPage(pagePermForProduction('feedback')))) {
    return <FeedbackPage />
  }

  return <TrainingMatrixPage workforceOrgUnitId={workforceOrgUnitId} workforceLabel={workforceLabel} />
}
