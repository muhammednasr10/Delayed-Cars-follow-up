import { useNavigation } from '../Context/NavigationContext'
import type { ProductionArea } from '../Types/navigation'

export function useLineSection(): ProductionArea {
  const { productionArea } = useNavigation()
  if (
    productionArea === 'body' ||
    productionArea === 'paint' ||
    productionArea === 'assembly' ||
    productionArea === 'externalRepair' ||
    productionArea === 'dm'
  ) {
    return productionArea
  }
  return 'assembly'
}
