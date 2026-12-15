import { useMemo } from 'react'
import { useLang } from '../i18n/LanguageContext'
import { JOB_ROLES } from '../Types/enums'
import type { JobRole } from '../Types/enums'
import type { Employee } from '../Types/employee'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { countEmployeesByOrgUnit, employeeMatchesOrgFilter } from '../Utils/employeeOrgPicker'
import { FilterCountSelect, FilterMultiSelect } from './FilterMultiSelect'
import { OrgUnitCascadeField } from './OrgUnitCascadeField'

export type EmployeeFilterState = {
  search: string
  roles: JobRole[]
  factoryOrgUnitId: string
  status: '' | 'active' | 'inactive'
}

export const emptyEmployeeFilters: EmployeeFilterState = {
  search: '',
  roles: [],
  factoryOrgUnitId: '',
  status: ''
}

function matchesRoles(employee: Employee, roles: JobRole[]): boolean {
  return roles.length === 0 || roles.includes(employee.jobRole)
}

type Props = {
  value: EmployeeFilterState
  onChange: (next: EmployeeFilterState) => void
  orgUnits: FactoryOrgUnit[]
  /** Employees of the open roster tab, before these filters. */
  employees: Employee[]
}

function matchesSearch(employee: Employee, term: string): boolean {
  if (!term) return true
  return employee.fullName.toLowerCase().includes(term) || employee.employeeCode.toLowerCase().includes(term)
}

export function EmployeeFilters({ value, onChange, orgUnits, employees }: Props) {
  const { t } = useLang()
  const roles = value.roles ?? []
  const set = (patch: Partial<EmployeeFilterState>) => onChange({ ...value, roles, ...patch })
  const activeUnits = useMemo(() => orgUnits.filter(u => u.isActive), [orgUnits])
  const term = value.search.trim().toLowerCase()

  const orgCounts = useMemo(() => {
    const pool = employees.filter(employee => {
      if (!matchesSearch(employee, term)) return false
      if (!matchesRoles(employee, roles)) return false
      if (value.status === 'active' && !employee.isActive) return false
      if (value.status === 'inactive' && employee.isActive) return false
      return true
    })
    return countEmployeesByOrgUnit(pool, activeUnits)
  }, [employees, term, roles, value.status, activeUnits])

  const roleOptions = useMemo(
    () =>
      JOB_ROLES.map(role => ({
        value: role,
        label: t(`jobRole.${role}`),
        count: employees.filter(employee => {
          if (employee.jobRole !== role) return false
          if (!matchesSearch(employee, term)) return false
          if (!employeeMatchesOrgFilter(employee.factoryOrgUnitId, value.factoryOrgUnitId, orgUnits)) return false
          if (value.status === 'active' && !employee.isActive) return false
          if (value.status === 'inactive' && employee.isActive) return false
          return true
        }).length
      })),
    [employees, term, value.factoryOrgUnitId, value.status, orgUnits, t]
  )

  const statusOptions = useMemo(() => {
    const pool = employees.filter(employee => {
      if (!matchesSearch(employee, term)) return false
      if (!matchesRoles(employee, roles)) return false
      return employeeMatchesOrgFilter(employee.factoryOrgUnitId, value.factoryOrgUnitId, orgUnits)
    })
    return [
      { value: 'active', label: t('org.f.active'), count: pool.filter(employee => employee.isActive).length },
      { value: 'inactive', label: t('org.f.inactive'), count: pool.filter(employee => !employee.isActive).length }
    ]
  }, [employees, term, roles, value.factoryOrgUnitId, orgUnits, t])

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-[14rem] flex-1">
        <input
          className="input-dark"
          placeholder={t('org.filters.search')}
          value={value.search}
          onChange={e => set({ search: e.target.value })}
        />
      </div>
      <div className="min-w-[12rem] flex-1">
        <FilterMultiSelect
          options={roleOptions}
          value={roles}
          onChange={next => set({ roles: next as JobRole[] })}
          allLabel={t('org.filters.role')}
          selectedCountLabel={n => t('org.filters.rolesSelected', { n })}
          clearLabel={t('org.filters.clear')}
          checkboxBesideCount
        />
      </div>
      <OrgUnitCascadeField
        className="flex min-w-[16rem] flex-[2] flex-wrap items-end gap-3"
        units={activeUnits}
        value={value.factoryOrgUnitId}
        onChange={id => set({ factoryOrgUnitId: id })}
        emptyLabel={t('org.filters.orgUnit')}
        showPathPreview={false}
        optionCounts={orgCounts}
        inline
      />
      <div className="min-w-[11rem] flex-1">
        <FilterCountSelect
          options={statusOptions}
          value={value.status}
          onChange={status => set({ status: status as EmployeeFilterState['status'] })}
          allLabel={t('org.filters.status')}
          ariaLabel={t('org.filters.status')}
        />
      </div>
    </div>
  )
}
