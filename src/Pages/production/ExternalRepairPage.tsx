import { useEffect, useMemo, useState } from 'react'
import { Factory } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { useNavigation } from '../../Context/NavigationContext'
import { getFactoryOrgUnits } from '../../services/factoryOrgService'
import { ShopModuleRoutes } from './ShopModuleRoutes'
import {
  externalRepairDepartments,
  externalRepairSiteForSelection,
  externalRepairSites,
  resolveExternalRepairWorkforceUnitId
} from '../../Utils/productionAreaCounts'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'

/** الإصلاح الخارجي: مواقع → أقسام، وأرقامها منفصلة عن التجميع. */
export function ExternalRepairPage() {
  const { t } = useLang()
  const nav = useNavigation()
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
  const [loading, setLoading] = useState(true)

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

  const sites = useMemo(() => externalRepairSites(orgUnits), [orgUnits])
  const activeSite = externalRepairSiteForSelection(orgUnits, nav.externalRepairSectionId) ?? sites[0] ?? null
  const departments = useMemo(
    () => (activeSite ? externalRepairDepartments(orgUnits, activeSite.id) : []),
    [orgUnits, activeSite]
  )
  const activeDepartment =
    departments.find(dept => dept.id === nav.externalRepairSectionId) ?? departments[0] ?? null
  const workforceUnitId =
    activeDepartment?.id ?? resolveExternalRepairWorkforceUnitId(orgUnits, nav.externalRepairSectionId)

  const { externalRepairSectionId, productionPage, navigate } = nav

  useEffect(() => {
    if (loading) return
    if (sites.length === 0) {
      if (externalRepairSectionId != null) {
        navigate({ externalRepairSectionId: null, productionPage: 'home' })
      }
      return
    }
    const site = externalRepairSiteForSelection(orgUnits, externalRepairSectionId) ?? sites[0]!
    const siteDepartments = externalRepairDepartments(orgUnits, site.id)
    const preferredDeptId =
      (externalRepairSectionId && siteDepartments.some(dept => dept.id === externalRepairSectionId)
        ? externalRepairSectionId
        : null) ??
      siteDepartments[0]?.id ??
      site.id
    if (preferredDeptId !== externalRepairSectionId) {
      navigate({
        productionArea: 'externalRepair',
        productionPage: productionPage === 'overview' ? 'home' : productionPage || 'home',
        externalRepairSectionId: preferredDeptId
      })
    }
  }, [loading, sites, orgUnits, externalRepairSectionId, productionPage, navigate])

  if (loading) {
    return (
      <section className="card-industrial p-8 text-center text-sm text-slate-400">{t('common.loading')}</section>
    )
  }

  if (sites.length === 0) {
    return (
      <section className="card-industrial flex min-h-[min(50vh,28rem)] flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="rounded-3xl bg-slate-800/80 p-5 text-cyan-300">
          <Factory className="h-12 w-12" />
        </div>
        <div>
          <h2 className="text-xl font-black text-white">{t('departments.productionArea.externalRepair')}</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-400">{t('externalRepair.noSections')}</p>
        </div>
      </section>
    )
  }

  if (!activeSite || !workforceUnitId) return null

  const scopeLabel =
    activeDepartment != null ? `${activeSite.name} · ${activeDepartment.name}` : activeSite.name

  return <ShopModuleRoutes workforceOrgUnitId={workforceUnitId} workforceLabel={scopeLabel} />
}
