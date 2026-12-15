import { useNavigation } from '../../Context/NavigationContext'
import { DepartmentHeadcountTab } from '../../Components/hr/DepartmentHeadcountTab'
import { OrgStructurePage } from '../shared/OrgStructurePage'

/** الموارد البشرية — التبويبات في الشريط العلوي تحت اسم القسم. */
export function HrPage() {
  const { hrTab } = useNavigation()

  if (hrTab === 'headcount') return <DepartmentHeadcountTab />
  return <OrgStructurePage embedded workforceScope="all" rosterMode={hrTab} />
}
