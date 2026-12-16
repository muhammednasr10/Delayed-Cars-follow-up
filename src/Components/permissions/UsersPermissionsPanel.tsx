import { useEffect, useMemo, useState } from 'react'
import { GripVertical, KeyRound, Pencil, Plus, Shield, Trash2, Users } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { useAuth } from '../../Context/AuthContext'
import { usePermissions } from '../../Context/PermissionsContext'
import {
  applyRoleOrder,
  deleteSystemRole,
  getAllSystemRoles,
  getRoleAdministrationPermissions,
  getRolePermissions,
  getSystemPermissions,
  getUserEffectivePermissions,
  permissionKey,
  saveSystemRolesOrder,
  setRoleAdministrationPermission,
  setUserPermissionOverride
} from '../../services/permissionsService'
import {
  blockUser,
  deleteUserAccount,
  getUserAccounts,
  removeUserPermissionOverride,
  unblockUser
} from '../../services/userAccountsService'
import { countOpenUserSupportRequests } from '../../services/userRequestsService'
import { getEmployees } from '../../services/employeesService'
import { getFactoryOrgUnits } from '../../services/factoryOrgService'
import { administrationOf } from '../../Utils/factoryOrgHierarchy'
import type { FactoryOrgUnit } from '../../Types/factoryOrg'
import type { UserAccountDetail } from '../../Types/permissions'
import type { SystemRole } from '../../Types/permissions'
import type { Employee } from '../../Types/employee'
import { FilterMultiSelect } from '../FilterMultiSelect'
import { Modal } from '../Modal'
import { ConfirmDialog } from '../ConfirmDialog'
import { Field, inputCls } from '../FormField'
import { UserAccountFormModal } from './UserAccountFormModal'
import { ExportableTable } from '../ExportableTable'
import { UserRequestsTab } from './UserRequestsTab'
import { UserPasswordModal } from './UserPasswordModal'
import { SystemRoleFormModal } from './SystemRoleFormModal'
import { PermissionsMatrixTab } from './PermissionsMatrixTab'
import { PermissionsAuditTab } from './PermissionsAuditTab'
import { ActiveUsersTab } from './ActiveUsersTab'
import { formatLastAppearance } from '../../services/presenceService'

type SubTab = 'users' | 'roles' | 'matrix' | 'audit' | 'activeUsers' | 'blocked' | 'requests'

export function UsersPermissionsPanel({ notify }: { notify: (m: string, err?: boolean) => void }) {
  const { t, lang } = useLang()
  const { profile } = useAuth()
  const { hasPermission, reload: reloadPerms } = usePermissions()
  const canManage = hasPermission('users', 'manage')

  const [subTab, setSubTab] = useState<SubTab>('users')
  const [users, setUsers] = useState<UserAccountDetail[]>([])
  const [roles, setRoles] = useState<SystemRole[]>([])
  const [dragRoleId, setDragRoleId] = useState<string | null>(null)
  const [dragOverRoleId, setDragOverRoleId] = useState<string | null>(null)
  const [permissions, setPermissions] = useState<Awaited<ReturnType<typeof getSystemPermissions>>>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [orgUnits, setOrgUnits] = useState<FactoryOrgUnit[]>([])
  const [selectedAdministrationId, setSelectedAdministrationId] = useState('')
  const [roleScopeSaved, setRoleScopeSaved] = useState(false)
  const [matrixMode, setMatrixMode] = useState<'role' | 'user' | 'control'>('role')
  const [selectedMatrixUserId, setSelectedMatrixUserId] = useState('')
  const [rolePerms, setRolePerms] = useState<Map<string, boolean>>(new Map())
  const [userMatrixPerms, setUserMatrixPerms] = useState<Map<string, boolean>>(new Map())
  const [userRoleBasePerms, setUserRoleBasePerms] = useState<Map<string, boolean>>(new Map())
  const [userOverrideKeys, setUserOverrideKeys] = useState<Set<string>>(new Set())
  const [userForm, setUserForm] = useState<{ mode: 'create' | 'edit'; user: UserAccountDetail | null } | null>(null)
  const [roleForm, setRoleForm] = useState<SystemRole | null | 'new'>(null)
  const [permissionsRole, setPermissionsRole] = useState<SystemRole | null>(null)
  const [userQuery, setUserQuery] = useState('')
  const [jobFilter, setJobFilter] = useState<string[]>([])
  const [roleFilter, setRoleFilter] = useState<string[]>([])
  const [deleteUser, setDeleteUser] = useState<UserAccountDetail | null>(null)
  const [deleteRole, setDeleteRole] = useState<SystemRole | null>(null)
  const [passwordUser, setPasswordUser] = useState<UserAccountDetail | null>(null)
  const [blockModal, setBlockModal] = useState<UserAccountDetail | null>(null)
  const [blockReason, setBlockReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [openRequestCount, setOpenRequestCount] = useState(0)

  function permissionError(error: unknown): string {
    const message = error instanceof Error ? error.message : t('common.error')
    if (message === 'ROLE_ADMIN_SCOPE_MISSING') return t('permissions.matrix.scopeMissing')
    return message
  }

  function administrationForUser(user: UserAccountDetail): string | null {
    const employee = employees.find(row => row.id === user.employee_id)
    return administrationOf(employee?.factoryOrgUnitId, orgUnits)?.id ?? null
  }

  async function refreshRolePerms() {
    if (!selectedRoleId) return
    if (!selectedAdministrationId) {
      setRolePerms(await getRolePermissions(selectedRoleId))
      setRoleScopeSaved(false)
      return
    }
    const next = await getRoleAdministrationPermissions(selectedRoleId, selectedAdministrationId)
    setRolePerms(next.perms)
    setRoleScopeSaved(next.scoped)
  }

  async function refreshUserMatrixPerms() {
    if (!selectedMatrixUserId) {
      setUserMatrixPerms(new Map())
      setUserRoleBasePerms(new Map())
      setUserOverrideKeys(new Set())
      return
    }
    const user = users.find(u => u.id === selectedMatrixUserId)
    const state = await getUserEffectivePermissions(
      permissions,
      selectedMatrixUserId,
      user?.system_role_id ?? null,
      user ? administrationForUser(user) : null
    )
    setUserMatrixPerms(state.effective)
    setUserRoleBasePerms(state.roleBase)
    setUserOverrideKeys(state.overrideKeys)
  }

  async function handleSetPermission(permissionId: string, allowed: boolean) {
    if (matrixMode === 'user' || matrixMode === 'control') {
      await handleSetUserMatrixPermission(permissionId, allowed)
      return
    }
    const perm = permissions.find(p => p.id === permissionId)
    if (perm) {
      const key = permissionKey(perm.module_key, perm.permission_key)
      setRolePerms(prev => new Map(prev).set(key, allowed))
    }
    if (!selectedAdministrationId) {
      notify(t('permissions.matrix.pickAdministration'), true)
      return
    }
    try {
      await setRoleAdministrationPermission(selectedRoleId, selectedAdministrationId, permissionId, allowed)
      await refreshRolePerms()
    } catch (e) {
      await refreshRolePerms()
      notify(permissionError(e), true)
      throw e
    }
  }

  async function handleSetUserMatrixPermission(permissionId: string, allowed: boolean) {
    if (!selectedMatrixUserId) return
    const perm = permissions.find(p => p.id === permissionId)
    if (!perm) return
    const key = permissionKey(perm.module_key, perm.permission_key)
    const roleDefault = userRoleBasePerms.get(key) ?? false

    setUserMatrixPerms(prev => new Map(prev).set(key, allowed))
    setUserOverrideKeys(prev => {
      const next = new Set(prev)
      if (allowed === roleDefault) next.delete(key)
      else next.add(key)
      return next
    })

    try {
      if (allowed === roleDefault) {
        await removeUserPermissionOverride(selectedMatrixUserId, permissionId)
      } else {
        await setUserPermissionOverride(selectedMatrixUserId, permissionId, allowed)
      }
      await refreshUserMatrixPerms()
      await reloadPerms()
    } catch (e) {
      await refreshUserMatrixPerms()
      notify(e instanceof Error ? e.message : t('common.error'), true)
      throw e
    }
  }

  async function handleSetPermissions(permissionIds: string[], allowed: boolean) {
    if (!permissionIds.length) return
    if (matrixMode === 'user' || matrixMode === 'control') {
      if (!selectedMatrixUserId) return
      setUserMatrixPerms(prev => {
        const next = new Map(prev)
        for (const id of permissionIds) {
          const perm = permissions.find(p => p.id === id)
          if (!perm) continue
          next.set(permissionKey(perm.module_key, perm.permission_key), allowed)
        }
        return next
      })
      try {
        for (const id of permissionIds) {
          const perm = permissions.find(p => p.id === id)
          if (!perm) continue
          const key = permissionKey(perm.module_key, perm.permission_key)
          const roleDefault = userRoleBasePerms.get(key) ?? false
          if (allowed === roleDefault) await removeUserPermissionOverride(selectedMatrixUserId, id)
          else await setUserPermissionOverride(selectedMatrixUserId, id, allowed)
        }
        await refreshUserMatrixPerms()
        await reloadPerms()
      } catch (e) {
        await refreshUserMatrixPerms()
        notify(e instanceof Error ? e.message : t('common.error'), true)
        throw e
      }
      return
    }
    setRolePerms(prev => {
      const next = new Map(prev)
      for (const id of permissionIds) {
        const perm = permissions.find(p => p.id === id)
        if (!perm) continue
        next.set(permissionKey(perm.module_key, perm.permission_key), allowed)
      }
      return next
    })
    if (!selectedAdministrationId) {
      notify(t('permissions.matrix.pickAdministration'), true)
      return
    }
    try {
      await Promise.all(
        permissionIds.map(id =>
          setRoleAdministrationPermission(selectedRoleId, selectedAdministrationId, id, allowed)
        )
      )
      await refreshRolePerms()
    } catch (e) {
      await refreshRolePerms()
      notify(permissionError(e), true)
      throw e
    }
  }

  async function handleSetModulePermissions(moduleKey: string, allowed: boolean) {
    if (matrixMode === 'user' || matrixMode === 'control') {
      if (!selectedMatrixUserId) return
      const modPerms = permissions.filter(p => p.module_key === moduleKey)
      setUserMatrixPerms(prev => {
        const next = new Map(prev)
        for (const p of modPerms) {
          next.set(permissionKey(p.module_key, p.permission_key), allowed)
        }
        return next
      })
      try {
        for (const p of modPerms) {
          const key = permissionKey(p.module_key, p.permission_key)
          const roleDefault = userRoleBasePerms.get(key) ?? false
          if (allowed === roleDefault) {
            await removeUserPermissionOverride(selectedMatrixUserId, p.id)
          } else {
            await setUserPermissionOverride(selectedMatrixUserId, p.id, allowed)
          }
        }
        await refreshUserMatrixPerms()
        await reloadPerms()
      } catch (e) {
        await refreshUserMatrixPerms()
        notify(e instanceof Error ? e.message : t('common.error'), true)
        throw e
      }
      return
    }
    const modPerms = permissions.filter(p => p.module_key === moduleKey)
    setRolePerms(prev => {
      const next = new Map(prev)
      for (const p of modPerms) {
        next.set(permissionKey(p.module_key, p.permission_key), allowed)
      }
      return next
    })
    try {
      if (!selectedAdministrationId) {
        notify(t('permissions.matrix.pickAdministration'), true)
        return
      }
      await Promise.all(
        modPerms.map(p =>
          setRoleAdministrationPermission(selectedRoleId, selectedAdministrationId, p.id, allowed)
        )
      )
      await refreshRolePerms()
    } catch (e) {
      await refreshRolePerms()
      notify(e instanceof Error ? e.message : t('common.error'), true)
      throw e
    }
  }

  async function reloadOpenRequestCount() {
    try {
      const n = await countOpenUserSupportRequests()
      setOpenRequestCount(n)
    } catch {
      setOpenRequestCount(0)
    }
  }

  async function reload() {
    setLoading(true)
    try {
      const [u, r, p, e, units] = await Promise.all([
        getUserAccounts(),
        getAllSystemRoles(true),
        getSystemPermissions(),
        getEmployees(),
        getFactoryOrgUnits()
      ])
      setUsers(u)
      setRoles(applyRoleOrder(r))
      setPermissions(p)
      setEmployees(e)
      setOrgUnits(units)
      if (!selectedRoleId && r[0]) setSelectedRoleId(r[0].id)
      await reloadOpenRequestCount()
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.error'), true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  useEffect(() => {
    if (!selectedRoleId) return
    let cancelled = false
    const task = selectedAdministrationId
      ? getRoleAdministrationPermissions(selectedRoleId, selectedAdministrationId)
      : getRolePermissions(selectedRoleId).then(perms => ({ scoped: false, perms }))
    void task
      .then(result => {
        if (cancelled) return
        setRolePerms(result.perms)
        setRoleScopeSaved(result.scoped)
      })
      .catch(err => {
        if (cancelled) return
        setRolePerms(new Map())
        setRoleScopeSaved(false)
        const message = err instanceof Error ? err.message : ''
        if (message === 'ROLE_ADMIN_SCOPE_MISSING') notify(t('permissions.matrix.scopeMissing'), true)
      })
    return () => {
      cancelled = true
    }
  }, [selectedRoleId, selectedAdministrationId])

  useEffect(() => {
    if ((matrixMode !== 'user' && matrixMode !== 'control') || !selectedMatrixUserId || permissions.length === 0) return
    void refreshUserMatrixPerms().catch(() => {
      setUserMatrixPerms(new Map())
      setUserRoleBasePerms(new Map())
      setUserOverrideKeys(new Set())
    })
  }, [matrixMode, selectedMatrixUserId, permissions, users, employees, orgUnits])

  function userStatus(u: UserAccountDetail): { label: string; cls: string } {
    if (u.is_blocked) return { label: t('permissions.statusBlocked'), cls: 'text-red-300' }
    if (!u.is_active) return { label: t('permissions.statusInactive'), cls: 'text-slate-400' }
    if (!u.employee_id) return { label: t('permissions.statusUnlinked'), cls: 'text-amber-300' }
    if (u.employment_status && u.employment_status !== 'active')
      return { label: t('permissions.statusEmployeeStopped'), cls: 'text-orange-300' }
    return { label: t('permissions.statusActive'), cls: 'text-emerald-300' }
  }

  async function confirmBlock() {
    if (!blockModal || !blockReason.trim()) return
    setBusy(true)
    try {
      await blockUser(blockModal.id, blockReason.trim())
      await reload()
      setBlockModal(null)
      setBlockReason('')
      notify(t('permissions.userBlocked'))
    } catch (e) {
      notify(e instanceof Error ? e.message : t('common.error'), true)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDeleteUser() {
    if (!deleteUser) return
    setBusy(true)
    try {
      await deleteUserAccount(deleteUser.id)
      await reload()
      setDeleteUser(null)
      notify(t('permissions.userDeleted'))
    } catch (e) {
      notify(e instanceof Error ? e.message : t('common.error'), true)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDeleteRole() {
    if (!deleteRole) return
    setBusy(true)
    try {
      await deleteSystemRole(deleteRole.id)
      await reload()
      setDeleteRole(null)
      notify(t('settings.deleted'))
    } catch (e) {
      notify(e instanceof Error ? e.message : t('common.error'), true)
    } finally {
      setBusy(false)
    }
  }

  const subTabs: { key: SubTab; label: string; badge?: number }[] = [
    { key: 'users', label: t('permissions.tabs.users') },
    { key: 'requests', label: t('permissions.tabs.requests'), badge: openRequestCount },
    { key: 'roles', label: t('permissions.tabs.roles') },
    { key: 'matrix', label: t('permissions.tabs.matrix') },
    { key: 'audit', label: t('permissions.tabs.audit') },
    { key: 'activeUsers', label: t('permissions.tabs.activeUsers') },
    { key: 'blocked', label: t('permissions.tabs.blocked') }
  ]
  const activeTab: SubTab = subTab

  const userTerm = userQuery.trim().toLowerCase()
  const jobLabel = (job: string) => {
    if (!job) return t('permissions.noJobRole')
    const key = `jobRole.${job}`
    const label = t(key)
    return label === key ? job : label
  }
  const userBlob = (user: UserAccountDetail) =>
    [user.email, user.full_name, user.employee_full_name, user.employee_code, jobLabel(user.job_role ?? ''), user.system_role_name_ar]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
  const matchesTerm = (user: UserAccountDetail) => !userTerm || userBlob(user).includes(userTerm)
  const matchesJobs = (user: UserAccountDetail) => jobFilter.length === 0 || jobFilter.includes(user.job_role ?? '')
  const matchesRoles = (user: UserAccountDetail) => roleFilter.length === 0 || roleFilter.includes(user.system_role_id ?? '')

  const visibleUsers = useMemo(
    () => users.filter(user => matchesTerm(user) && matchesJobs(user) && matchesRoles(user)),
    // jobLabel/matches* close over the latest filters and translations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [users, userTerm, jobFilter, roleFilter, lang]
  )

  const jobOptions = useMemo(() => {
    const pool = users.filter(user => matchesTerm(user) && matchesRoles(user))
    const counts = new Map<string, number>()
    for (const user of pool) {
      const key = user.job_role ?? ''
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([value, count]) => ({ value, label: jobLabel(value), count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, userTerm, roleFilter, lang])

  const roleOptions = useMemo(() => {
    const pool = users.filter(user => matchesTerm(user) && matchesJobs(user))
    const counts = new Map<string, { label: string; count: number }>()
    for (const user of pool) {
      const value = user.system_role_id ?? ''
      const current = counts.get(value)
      counts.set(value, {
        label: user.system_role_name_ar?.trim() || t('permissions.noRole'),
        count: (current?.count ?? 0) + 1
      })
    }
    return [...counts.entries()]
      .map(([value, row]) => ({ value, label: row.label, count: row.count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, userTerm, jobFilter, lang])

  const administrationOptions = useMemo(
    () =>
      orgUnits
        .filter(unit => unit.unitKind === 'administration' && unit.isActive)
        .map(unit => ({ id: unit.id, name: unit.name })),
    [orgUnits]
  )

  function dropRole(fromId: string, targetId: string) {
    setDragRoleId(null)
    setDragOverRoleId(null)
    if (!fromId || fromId === targetId) return
    const from = roles.findIndex(role => role.id === fromId)
    const to = roles.findIndex(role => role.id === targetId)
    if (from < 0 || to < 0) return
    const next = [...roles]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setRoles(next)
    void saveSystemRolesOrder(next.map(role => role.id)).catch(error => {
      notify(error instanceof Error ? error.message : t('common.error'), true)
    })
  }

  if (!canManage) {
    return <div className="card-industrial p-6 text-amber-300">{t('training.noPerm')}</div>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
          {subTabs.map(st => (
            <button
              key={st.key}
              type="button"
              onClick={() => setSubTab(st.key)}
              className={`rounded-xl px-3 py-2 text-xs font-black ${subTab === st.key ? 'bg-violet-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
            >
              {st.label}
              {st.badge ? (
                <span className="ms-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">{st.badge}</span>
              ) : null}
            </button>
          ))}
      </div>

      {loading ? (
        <p className="text-slate-400">{t('common.loading')}</p>
      ) : activeTab === 'users' ? (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <input
                className="input-dark min-w-[14rem] flex-1"
                value={userQuery}
                placeholder={t('permissions.userSearch')}
                onChange={event => setUserQuery(event.target.value)}
              />
              <div className="min-w-[12rem] flex-1">
                <FilterMultiSelect
                  options={jobOptions}
                  value={jobFilter}
                  onChange={setJobFilter}
                  allLabel={t('permissions.jobRole')}
                  selectedCountLabel={n => t('permissions.jobsSelected', { n })}
                  clearLabel={t('org.filters.clear')}
                  searchPlaceholder={t('permissions.filterListSearch')}
                  checkboxBesideCount
                />
              </div>
              <div className="min-w-[12rem] flex-1">
                <FilterMultiSelect
                  options={roleOptions}
                  value={roleFilter}
                  onChange={setRoleFilter}
                  allLabel={t('permissions.systemRole')}
                  selectedCountLabel={n => t('permissions.rolesSelected', { n })}
                  clearLabel={t('org.filters.clear')}
                  searchPlaceholder={t('permissions.filterListSearch')}
                  checkboxBesideCount
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUserForm({ mode: 'create', user: null })}
              className="inline-flex items-center gap-2 self-start rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950"
            >
              <Plus className="h-4 w-4" />
              {t('permissions.addUser')}
            </button>
          </div>
          <div className="card-industrial overflow-hidden">
            <ExportableTable filename="users" title={t('permissions.tabs.users')} rowCount={visibleUsers.length}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-center text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] font-black uppercase text-slate-500">
                      <th className="table-cell text-center">{t('permissions.linkedEmployee')}</th>
                      <th className="table-cell text-center">{t('permissions.userEmail')}</th>
                      <th className="table-cell text-center">{t('permissions.jobRole')}</th>
                      <th className="table-cell text-center">{t('permissions.systemRole')}</th>
                      <th className="table-cell text-center">{t('permissions.status')}</th>
                      <th className="table-cell text-center">{t('permissions.lastSeen')}</th>
                      <th data-export-skip className="table-cell text-center">
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="table-cell text-center text-slate-500">
                          {t('common.noResults')}
                        </td>
                      </tr>
                    ) : (
                      visibleUsers.map(u => {
                      const st = userStatus(u)
                      return (
                        <tr key={u.id} className="border-b border-slate-800/80">
                          <td className="table-cell text-center">
                            {u.employee_full_name ? `${u.employee_code} — ${u.employee_full_name}` : '—'}
                          </td>
                          <td className="table-cell text-center">{u.email}</td>
                          <td className="table-cell text-center">{u.job_role ? t(`jobRole.${u.job_role}`) : '—'}</td>
                          <td className="table-cell text-center">{u.system_role_name_ar || '—'}</td>
                          <td className={`table-cell text-center font-bold ${st.cls}`}>{st.label}</td>
                          <td className="table-cell text-center text-slate-300" title={u.last_seen_path || undefined}>
                            {formatLastAppearance(u.last_seen_at, lang)}
                          </td>
                          <td data-export-skip className="table-cell text-center">
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                title={t('common.edit')}
                                className="rounded-lg p-1.5 text-cyan-400 hover:bg-slate-800"
                                onClick={() => setUserForm({ mode: 'edit', user: u })}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title={t('permissions.managePassword')}
                                className="rounded-lg p-1.5 text-amber-300 hover:bg-slate-800"
                                onClick={() => setPasswordUser(u)}
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>
                              {u.id !== profile?.id && (
                                <button
                                  type="button"
                                  title={t('permissions.deleteUserPermanently')}
                                  className="rounded-lg p-1.5 text-red-400 hover:bg-slate-800"
                                  onClick={() => setDeleteUser(u)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              {!u.is_blocked ? (
                                <button type="button" className="text-xs text-red-400" onClick={() => setBlockModal(u)}>
                                  {t('permissions.blockUser')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="text-xs text-emerald-400"
                                  onClick={() =>
                                    void unblockUser(u.id).then(() =>
                                      reload().then(() => notify(t('permissions.userUnblocked')))
                                    )
                                  }
                                >
                                  {t('permissions.unblockUser')}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                    )}
                  </tbody>
                </table>
              </div>
            </ExportableTable>
          </div>
        </>
      ) : activeTab === 'requests' ? (
        <UserRequestsTab users={users} notify={notify} onChanged={() => void reloadOpenRequestCount()} />
      ) : activeTab === 'roles' && permissionsRole ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPermissionsRole(null)}
              className="rounded-xl bg-slate-800 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-700"
            >
              {t('permissions.backToRoles')}
            </button>
            <p className="text-sm font-black text-white">{permissionsRole.role_name_ar}</p>
          </div>
          <PermissionsMatrixTab
            mode={matrixMode}
            onModeChange={setMatrixMode}
            roles={roles.filter(role => role.is_active)}
            users={users}
            permissions={permissions}
            selectedRoleId={permissionsRole.id}
            selectedUserId={selectedMatrixUserId}
            onSelectRole={id => {
              const next = roles.find(role => role.id === id) ?? null
              setPermissionsRole(next)
              setSelectedRoleId(id)
            }}
            onSelectUser={setSelectedMatrixUserId}
            administrations={administrationOptions}
            selectedAdministrationId={selectedAdministrationId}
            onSelectAdministration={setSelectedAdministrationId}
            administrationScopeSaved={roleScopeSaved}
            administrationForUser={administrationForUser}
            rolePerms={matrixMode === 'user' || matrixMode === 'control' ? userMatrixPerms : rolePerms}
            overrideKeys={matrixMode === 'user' || matrixMode === 'control' ? userOverrideKeys : undefined}
            roleBasePerms={matrixMode === 'user' || matrixMode === 'control' ? userRoleBasePerms : undefined}
            onSetPermission={handleSetPermission}
            onSetPermissions={handleSetPermissions}
            onPermissionsChanged={async () => {
              if (matrixMode === 'user' || matrixMode === 'control') await refreshUserMatrixPerms()
              else await refreshRolePerms()
              await reloadPerms()
            }}
            onNotify={notify}
            onError={msg => notify(msg, true)}
          />
        </div>
      ) : activeTab === 'roles' ? (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-cyan-300/80">{t('permissions.dragRoles')}</p>
            <button
              type="button"
              onClick={() => setRoleForm('new')}
              className="inline-flex items-center gap-2 self-start rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950"
            >
              <Plus className="h-4 w-4" />
              {t('permissions.addRole')}
            </button>
          </div>
          <div className="card-industrial overflow-hidden">
            <ExportableTable filename="company-jobs" title={t('settings.tabs.companyJobs')} rowCount={roles.length}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-center text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] font-black uppercase text-slate-500">
                      <th data-export-skip className="table-cell w-10" />
                      <th className="table-cell text-center">{t('permissions.roleNameAr')}</th>
                      <th className="table-cell text-center">{t('permissions.roleCode')}</th>
                      <th className="table-cell text-center">{t('permissions.status')}</th>
                      <th data-export-skip className="table-cell text-center">
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {roles.map(role => (
                      <tr
                        key={role.id}
                        className={`border-b border-slate-800/80 ${dragRoleId === role.id ? 'opacity-40' : ''} ${
                          dragOverRoleId === role.id && dragRoleId !== role.id ? 'outline outline-1 outline-cyan-400/70' : ''
                        }`}
                        onDragOver={event => {
                          if (!dragRoleId) return
                          event.preventDefault()
                          if (dragOverRoleId !== role.id) setDragOverRoleId(role.id)
                        }}
                        onDrop={event => {
                          event.preventDefault()
                          dropRole(event.dataTransfer.getData('text/plain'), role.id)
                        }}
                      >
                        <td data-export-skip className="table-cell w-10 text-center">
                          <button
                            type="button"
                            draggable
                            title={t('permissions.dragRoles')}
                            className="cursor-grab rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-cyan-200 active:cursor-grabbing"
                            onDragStart={event => {
                              setDragRoleId(role.id)
                              event.dataTransfer.effectAllowed = 'move'
                              event.dataTransfer.setData('text/plain', role.id)
                            }}
                            onDragEnd={() => {
                              setDragRoleId(null)
                              setDragOverRoleId(null)
                            }}
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                        </td>
                        <td className="table-cell text-center font-bold text-white">
                          {role.role_name_ar}
                          {role.role_name_en ? (
                            <span className="ms-2 text-xs font-normal text-slate-500">{role.role_name_en}</span>
                          ) : null}
                        </td>
                        <td className="table-cell text-center font-mono text-xs text-slate-400" dir="ltr">
                          {role.role_code}
                        </td>
                        <td className={`table-cell text-center font-bold ${role.is_active ? 'text-emerald-300' : 'text-slate-500'}`}>
                          {role.is_active ? t('permissions.statusActive') : t('permissions.inactive')}
                        </td>
                        <td data-export-skip className="table-cell text-center">
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <button
                              type="button"
                              title={t('permissions.viewPermissions')}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-violet-200 hover:bg-violet-500/20"
                              onClick={() => {
                                setMatrixMode('role')
                                setSelectedRoleId(role.id)
                                setPermissionsRole(role)
                              }}
                            >
                              <Shield className="h-4 w-4" />
                              {t('permissions.viewPermissions')}
                            </button>
                            <button
                              type="button"
                              title={t('common.edit')}
                              className="rounded-lg p-1.5 text-cyan-400 hover:bg-slate-800"
                              onClick={() => setRoleForm(role)}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title={role.is_system ? t('permissions.builtInNoDelete') : t('common.delete')}
                              disabled={role.is_system}
                              className="rounded-lg p-1.5 text-red-400 hover:bg-slate-800 disabled:cursor-not-allowed disabled:text-slate-600"
                              onClick={() => setDeleteRole(role)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ExportableTable>
          </div>
        </>
      ) : activeTab === 'matrix' ? (
        <PermissionsMatrixTab
          mode={matrixMode}
          onModeChange={setMatrixMode}
          roles={roles}
          users={users}
          permissions={permissions}
          selectedRoleId={selectedRoleId}
          selectedUserId={selectedMatrixUserId}
          onSelectRole={setSelectedRoleId}
          onSelectUser={setSelectedMatrixUserId}
          administrations={administrationOptions}
          selectedAdministrationId={selectedAdministrationId}
          onSelectAdministration={setSelectedAdministrationId}
          administrationScopeSaved={roleScopeSaved}
          administrationForUser={administrationForUser}
          rolePerms={matrixMode === 'user' || matrixMode === 'control' ? userMatrixPerms : rolePerms}
          overrideKeys={matrixMode === 'user' || matrixMode === 'control' ? userOverrideKeys : undefined}
          roleBasePerms={matrixMode === 'user' || matrixMode === 'control' ? userRoleBasePerms : undefined}
          onSetPermission={handleSetPermission}
          onSetPermissions={handleSetPermissions}
          onPermissionsChanged={async () => {
            if (matrixMode === 'user' || matrixMode === 'control') await refreshUserMatrixPerms()
            else await refreshRolePerms()
            await reloadPerms()
          }}
          onNotify={notify}
          onError={msg => notify(msg, true)}
        />
      ) : activeTab === 'audit' ? (
        <PermissionsAuditTab users={users} roles={roles} notify={notify} />
      ) : activeTab === 'activeUsers' ? (
        <ActiveUsersTab notify={notify} />
      ) : (
        <div className="card-industrial p-4">
          <ul className="space-y-2">
            {users
              .filter(u => u.is_blocked)
              .map(u => (
                <li key={u.id} className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm">
                  <p className="font-bold text-white">{u.email}</p>
                  <p className="text-red-200">{u.blocked_reason}</p>
                  <button
                    type="button"
                    className="mt-2 text-xs text-emerald-400"
                    onClick={() =>
                      void unblockUser(u.id).then(() => reload().then(() => notify(t('permissions.userUnblocked'))))
                    }
                  >
                    {t('permissions.unblockUser')}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      )}

      <UserAccountFormModal
        open={Boolean(userForm)}
        mode={userForm?.mode ?? 'create'}
        user={userForm?.user ?? null}
        roles={roles.filter(r => r.is_active)}
        employees={employees}
        onClose={() => setUserForm(null)}
        onSaved={() => {
          notify(t('settings.updated'))
          void reload()
        }}
      />

      <UserPasswordModal
        open={Boolean(passwordUser)}
        user={passwordUser}
        onClose={() => setPasswordUser(null)}
        onSaved={() => notify(t('permissions.passwordResetSuccess'))}
      />

      <SystemRoleFormModal
        open={roleForm !== null}
        role={roleForm === 'new' || roleForm === null ? null : roleForm}
        onClose={() => setRoleForm(null)}
        onSaved={() => {
          notify(t('settings.updated'))
          void reload()
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteUser)}
        title={t('permissions.deleteUserTitle')}
        message={t('permissions.deleteUserMsg', { email: deleteUser?.email ?? '' })}
        confirmLabel={t('common.delete')}
        busy={busy}
        onCancel={() => setDeleteUser(null)}
        onConfirm={() => void confirmDeleteUser()}
      />

      <ConfirmDialog
        open={Boolean(deleteRole)}
        title={t('permissions.deleteRoleTitle')}
        message={t('permissions.deleteRoleMsg', { name: deleteRole?.role_name_ar ?? '' })}
        confirmLabel={t('common.delete')}
        busy={busy}
        onCancel={() => setDeleteRole(null)}
        onConfirm={() => void confirmDeleteRole()}
      />

      <Modal
        open={Boolean(blockModal)}
        title={t('permissions.blockUser')}
        icon={<Shield className="h-5 w-5" />}
        onClose={() => setBlockModal(null)}
        footer={
          <>
            <button onClick={() => setBlockModal(null)} className="rounded-xl bg-slate-800 px-4 py-2 font-bold">
              {t('common.cancel')}
            </button>
            <button
              disabled={busy || !blockReason.trim()}
              onClick={() => void confirmBlock()}
              className="rounded-xl bg-red-500 px-4 py-2 font-black text-white disabled:opacity-50"
            >
              {t('common.confirm')}
            </button>
          </>
        }
      >
        <Field label={t('permissions.blockReason')} required>
          <textarea
            className={inputCls()}
            rows={3}
            value={blockReason}
            onChange={e => setBlockReason(e.target.value)}
          />
        </Field>
      </Modal>
    </div>
  )
}
