import { useEffect, useMemo, useState } from 'react'
import { Factory } from 'lucide-react'
import { useNavigation } from '../../Context/NavigationContext'
import { useLang } from '../../i18n/LanguageContext'
import { getFactoryOrgUnits } from '../../services/factoryOrgService'
import { isDmHiddenProductionPage } from '../../Types/navigation'
import { dmOrgUnit } from '../../Utils/productionAreaCounts'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import { ShopModuleRoutes } from './ShopModuleRoutes'

/** تبويب DM: نفس وحدات الإنتاج، والعمالة مربوطة بوحدة DM في الإدارات. */
export function DmAreaPage() {
  const { t } = useLang()
  const nav = useNavigation()
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (isDmHiddenProductionPage(nav.productionPage)) {
      nav.navigate({ productionPage: 'home' })
    }
  }, [nav.productionPage, nav.navigate])

  useEffect(() => {
    let cancelled = false
    void getFactoryOrgUnits()
      .then(units => {
        if (!cancelled) setOrgUnits(units)
      })
      .catch(() => {
        if (!cancelled) setOrgUnits([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const unit = useMemo(() => dmOrgUnit(orgUnits), [orgUnits])

  if (loading) {
    return <section className="card-industrial p-8 text-center text-sm text-slate-400">{t('common.loading')}</section>
  }

  if (!unit) {
    return (
      <section className="card-industrial flex min-h-[min(50vh,28rem)] flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="rounded-3xl bg-slate-800/80 p-5 text-cyan-300">
          <Factory className="h-12 w-12" />
        </div>
        <div>
          <h2 className="text-xl font-black text-white">{t('departments.productionArea.dm')}</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-400">{t('departments.dmMissing')}</p>
        </div>
      </section>
    )
  }

  return <ShopModuleRoutes workforceOrgUnitId={unit.id} workforceLabel={unit.name} />
}
