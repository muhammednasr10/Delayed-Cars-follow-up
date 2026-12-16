import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserRound,
  X
} from 'lucide-react'
import { PermissionsPreviewView } from './PermissionsPreviewView'
import { useLang } from '../../i18n/LanguageContext'
import { inputCls } from '../FormField'
import { ConfirmDialog } from '../ConfirmDialog'
import {
  clearUserPermissionOverrides,
  copyRolePermissions,
  copyUserPermissions,
  permissionKey
} from '../../services/permissionsService'
import type { SystemPermission, SystemRole, UserAccountDetail } from '../../Types/permissions'
import {
  buildPagePermissionTree,
  buildPermissionControlItems,
  itemHasActions,
  type PermissionControlItem,
  type PermissionPageTreeNode,
  type PrimaryControlAction
} from '../../Utils/permissionsControlItems'
import { formatPermissionLabel } from '../../Utils/permissionLabels'
import { controlActionName } from '../../Utils/permissionsControlItems'

export type ItemsPanelMode = 'role' | 'user'

type Props = {
  mode: ItemsPanelMode
  roles: SystemRole[]
  users: UserAccountDetail[]
  permissions: SystemPermission[]
  selectedRoleId: string
  selectedUserId: string
  onSelectRole: (id: string) => void
  onSelectUser: (id: string) => void
  administrations?: { id: string; name: string }[]
  selectedAdministrationId?: string
  onSelectAdministration?: (id: string) => void
  administrationScopeSaved?: boolean
  administrationForUser?: (user: UserAccountDetail) => string | null
  effectivePerms: Map<string, boolean>
  overrideKeys?: Set<string>
  onSetPermission: (permissionId: string, allowed: boolean) => Promise<void>
  onPermissionsChanged?: () => Promise<void>
  onNotify?: (message: string, isError?: boolean) => void
  onError: (message: string) => void
}

function SwitchBtn({
  label,
  icon: Icon,
  allowed,
  isOverride,
  disabled,
  busy,
  onClick
}: {
  label: string
  icon?: typeof Eye
  allowed: boolean
  isOverride: boolean
  disabled: boolean
  busy: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      onClick={event => {
        event.stopPropagation()
        onClick()
      }}
      className={`inline-flex min-h-[2.5rem] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition disabled:opacity-50 ${
        allowed
          ? isOverride
            ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-50'
            : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-50'
          : isOverride
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
            : 'border-slate-700 bg-slate-950/70 text-slate-400'
      }`}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      <span>{label}</span>
      <span
        className={`ms-auto flex h-5 w-5 items-center justify-center rounded-md ${
          allowed ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-500'
        }`}
      >
        {allowed ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      </span>
    </button>
  )
}

const PRIMARY_META: Record<PrimaryControlAction, { icon: typeof Plus; labelKey: string }> = {
  create: { icon: Plus, labelKey: 'permissions.control.btnCreate' },
  update: { icon: Pencil, labelKey: 'permissions.control.btnUpdate' },
  delete: { icon: Trash2, labelKey: 'permissions.control.btnDelete' }
}

function permState(
  perm: SystemPermission | null | undefined,
  effectivePerms: Map<string, boolean>,
  overrideKeys?: Set<string>
) {
  if (!perm) return null
  const key = permissionKey(perm.module_key, perm.permission_key)
  return {
    perm,
    allowed: effectivePerms.get(key) ?? false,
    isOverride: overrideKeys?.has(key) ?? false
  }
}

function scopeCounts(node: PermissionPageTreeNode, effectivePerms: Map<string, boolean>) {
  let pagesOn = 0
  let pagesTotal = 0
  let actionsOn = 0
  let actionsTotal = 0

  function walk(current: PermissionPageTreeNode) {
    const page = current.item.pagePerm
    if (page) {
      pagesTotal += 1
      if (effectivePerms.get(permissionKey(page.module_key, page.permission_key))) pagesOn += 1
    }
    const actions = [
      current.item.primaryActions.create,
      current.item.primaryActions.update,
      current.item.primaryActions.delete,
      ...current.item.otherActions
    ].filter((perm): perm is SystemPermission => Boolean(perm))
    for (const action of actions) {
      actionsTotal += 1
      if (effectivePerms.get(permissionKey(action.module_key, action.permission_key))) actionsOn += 1
    }
    for (const child of current.children) walk(child)
  }

  walk(node)
  return { pagesOn, pagesTotal, actionsOn, actionsTotal }
}

function tabIsVisible(node: PermissionPageTreeNode, effectivePerms: Map<string, boolean>): boolean {
  const page = node.item.pagePerm
  if (page && effectivePerms.get(permissionKey(page.module_key, page.permission_key))) return true
  return node.children.some(child => tabIsVisible(child, effectivePerms))
}

function collectPagePerms(node: PermissionPageTreeNode): SystemPermission[] {
  const found: SystemPermission[] = []
  function walk(current: PermissionPageTreeNode) {
    if (current.item.pagePerm) found.push(current.item.pagePerm)
    for (const child of current.children) walk(child)
  }
  walk(node)
  return found
}

function countedTabs(node: PermissionPageTreeNode): PermissionPageTreeNode[] {
  const rest = node.children.filter(child => child.item.labelKey !== 'nav.home')
  if (rest.length > 0 && rest.length !== node.children.length) return rest
  return node.children
}

function PermissionDetailCard({
  node,
  showParent,
  effectivePerms,
  overrideKeys,
  disabled,
  busyId,
  t,
  onToggle,
  onOpen,
  onOpenActions
}: {
  node: PermissionPageTreeNode
  showParent: boolean
  effectivePerms: Map<string, boolean>
  overrideKeys?: Set<string>
  disabled: boolean
  busyId: string | null
  t: (key: string, vars?: Record<string, string | number>) => string
  onToggle: (perm: SystemPermission) => void | Promise<void>
  onOpen?: (id: string) => void
  onOpenActions?: (id: string) => void
}) {
  const { item, children } = node
  const counts = scopeCounts(node, effectivePerms)
  const tabs = countedTabs(node)
  const tabsOn = tabs.filter(child => tabIsVisible(child, effectivePerms)).length
  const canOpen = children.length > 0 && Boolean(onOpen)
  const visibilityPerms = item.pagePerm ? [item.pagePerm] : collectPagePerms(node)
  const visibilityOn =
    visibilityPerms.length > 0 &&
    visibilityPerms.every(perm => effectivePerms.get(permissionKey(perm.module_key, perm.permission_key)))
  const visibilityOverride = visibilityPerms.some(perm =>
    overrideKeys?.has(permissionKey(perm.module_key, perm.permission_key))
  )

  async function toggleVisibility() {
    const next = !visibilityOn
    for (const perm of visibilityPerms) {
      const current = effectivePerms.get(permissionKey(perm.module_key, perm.permission_key)) ?? false
      if (current !== next) await onToggle(perm)
    }
  }

  return (
    <article
      onClick={() => {
        if (canOpen) onOpen?.(item.id)
      }}
      className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/50 ${
        canOpen ? 'cursor-pointer hover:border-violet-400/50' : ''
      }`}
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {showParent && item.parentLabelKey && (
            <p className="text-[10px] font-bold text-slate-500">{t(item.parentLabelKey)}</p>
          )}
          <p className="text-base font-black text-white">{t(item.labelKey)}</p>
          {item.descKey && <p className="mt-1 text-xs leading-5 text-slate-400">{t(item.descKey)}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {tabs.length > 0 && (
              <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] font-bold text-violet-100">
                {t('permissions.control.tabsShare', { on: tabsOn, total: tabs.length })}
              </span>
            )}
            {counts.actionsTotal > 0 && (
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation()
                  onOpenActions?.(item.id)
                }}
                className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/20"
              >
                {t('permissions.control.actionsShare', { on: counts.actionsOn, total: counts.actionsTotal })}
              </button>
            )}
          </div>
        </div>
        {visibilityPerms.length > 0 && (
          <SwitchBtn
            label={visibilityOn ? t('permissions.control.pageVisible') : t('permissions.control.pageHidden')}
            icon={visibilityOn ? Eye : EyeOff}
            allowed={visibilityOn}
            isOverride={visibilityOverride}
            disabled={disabled}
            busy={visibilityPerms.some(perm => perm.id === busyId)}
            onClick={() => void toggleVisibility()}
          />
        )}
      </div>

    </article>
  )
}

function findPermissionNode(nodes: PermissionPageTreeNode[], id: string): PermissionPageTreeNode | null {
  for (const node of nodes) {
    if (node.item.id === id) return node
    const nested = findPermissionNode(node.children, id)
    if (nested) return nested
  }
  return null
}

function actionNodes(node: PermissionPageTreeNode): PermissionPageTreeNode[] {
  const list: PermissionPageTreeNode[] = []
  function walk(current: PermissionPageTreeNode) {
    if (itemHasActions(current.item)) list.push(current)
    for (const child of current.children) walk(child)
  }
  walk(node)
  return list
}

function PermissionActionsCard({
  node,
  effectivePerms,
  overrideKeys,
  disabled,
  busyId,
  t,
  onToggle,
  onBack
}: {
  node: PermissionPageTreeNode
  effectivePerms: Map<string, boolean>
  overrideKeys?: Set<string>
  disabled: boolean
  busyId: string | null
  t: (key: string, vars?: Record<string, string | number>) => string
  onToggle: (perm: SystemPermission) => void | Promise<void>
  onBack: () => void
}) {
  const groups = actionNodes(node)

  return (
    <article className="space-y-4 rounded-2xl border border-cyan-500/30 bg-slate-900/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-base font-black text-white">
            {t('permissions.control.actionsCardTitle', { name: t(node.item.labelKey) })}
          </p>
          <p className="text-xs text-slate-400">{t('permissions.control.sectionActionsHere')}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
        >
          {t('permissions.control.backLevel')}
        </button>
      </div>
      {groups.map(group => {
        const primary = (['create', 'update', 'delete'] as const)
          .map(action => {
            const st = permState(group.item.primaryActions[action], effectivePerms, overrideKeys)
            return st ? { action, ...st } : null
          })
          .filter(Boolean) as {
          action: PrimaryControlAction
          perm: SystemPermission
          allowed: boolean
          isOverride: boolean
        }[]
        const other = group.item.otherActions
          .map(perm => permState(perm, effectivePerms, overrideKeys))
          .filter(Boolean) as {
          perm: SystemPermission
          allowed: boolean
          isOverride: boolean
        }[]
        return (
          <section key={group.item.id} className="space-y-3 rounded-xl border border-slate-800 p-3">
            {groups.length > 1 && <p className="text-sm font-black text-white">{t(group.item.labelKey)}</p>}
            {primary.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {primary.map(entry => {
                  const meta = PRIMARY_META[entry.action]
                  return (
                    <SwitchBtn
                      key={entry.perm.id}
                      label={t(meta.labelKey)}
                      icon={meta.icon}
                      allowed={entry.allowed}
                      isOverride={entry.isOverride}
                      disabled={disabled}
                      busy={busyId === entry.perm.id}
                      onClick={() => onToggle(entry.perm)}
                    />
                  )
                })}
              </div>
            )}
            {other.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {other.map(entry => (
                  <SwitchBtn
                    key={entry.perm.id}
                    label={formatPermissionLabel(entry.perm.module_key, controlActionName(entry.perm.permission_key), t)}
                    allowed={entry.allowed}
                    isOverride={entry.isOverride}
                    disabled={disabled}
                    busy={busyId === entry.perm.id}
                    onClick={() => onToggle(entry.perm)}
                  />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </article>
  )
}

export function PermissionsItemsPanel({
  mode,
  roles,
  users,
  permissions,
  selectedRoleId,
  selectedUserId,
  onSelectRole,
  onSelectUser,
  administrations = [],
  selectedAdministrationId = '',
  onSelectAdministration,
  administrationScopeSaved = false,
  administrationForUser,
  effectivePerms,
  overrideKeys,
  onSetPermission,
  onPermissionsChanged,
  onNotify,
  onError
}: Props) {
  const { t } = useLang()
  const [userSearch, setUserSearch] = useState('')
  const [itemSearch, setItemSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit')
  const [pagePath, setPagePath] = useState<string[]>([])
  const [actionsNodeId, setActionsNodeId] = useState<string | null>(null)
  const [copySourceId, setCopySourceId] = useState('')
  const [copyConfirmOpen, setCopyConfirmOpen] = useState(false)
  const [copyBusy, setCopyBusy] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)

  const isUserMode = mode === 'user'
  const selectedRole = roles.find(r => r.id === selectedRoleId)
  const selectedUser = users.find(u => u.id === selectedUserId)
  const selectedAdministration = administrations.find(unit => unit.id === selectedAdministrationId)
  const targetReady = isUserMode
    ? Boolean(selectedUserId)
    : Boolean(selectedRoleId && selectedAdministrationId)
  const disabled = !targetReady

  const copySources = useMemo(() => {
    if (isUserMode) {
      return users
        .filter(u => u.is_active && !u.is_blocked && u.id !== selectedUserId)
        .map(u => ({
          id: u.id,
          label: `${u.full_name || u.email}${u.system_role_name_ar ? ` · ${u.system_role_name_ar}` : ''}`
        }))
    }
    return roles
      .filter(r => r.is_active && r.id !== selectedRoleId)
      .map(r => ({ id: r.id, label: `${r.role_name_ar}${r.role_code ? ` (${r.role_code})` : ''}` }))
  }, [isUserMode, users, roles, selectedUserId, selectedRoleId])

  const copySourceLabel = copySources.find(s => s.id === copySourceId)?.label ?? ''

  const filteredUsers = useMemo(() => {
    const active = users.filter(u => u.is_active && !u.is_blocked)
    const q = userSearch.trim().toLowerCase()
    if (!q) return active
    return active.filter(u => {
      const hay = [u.full_name, u.email, u.employee_code, u.employee_full_name, u.system_role_name_ar]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [users, userSearch])

  const items = useMemo(() => buildPermissionControlItems(permissions), [permissions])

  const visibleItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    if (!q) return items
    return items.filter(item => {
      const label = t(item.labelKey).toLowerCase()
      const parent = item.parentLabelKey ? t(item.parentLabelKey).toLowerCase() : ''
      const desc = item.descKey ? t(item.descKey).toLowerCase() : ''
      return label.includes(q) || parent.includes(q) || desc.includes(q)
    })
  }, [items, itemSearch, t])

  const pageTree = useMemo(() => {
    const tree = buildPagePermissionTree(permissions)
    const q = itemSearch.trim().toLowerCase()
    if (!q) return tree

    function filterNode(node: PermissionPageTreeNode): PermissionPageTreeNode | null {
      const label = t(node.item.labelKey).toLowerCase()
      const parent = node.item.parentLabelKey ? t(node.item.parentLabelKey).toLowerCase() : ''
      const desc = node.item.descKey ? t(node.item.descKey).toLowerCase() : ''
      const selfMatch = label.includes(q) || parent.includes(q) || desc.includes(q)
      const kids = node.children.map(filterNode).filter((n): n is PermissionPageTreeNode => n != null)
      if (selfMatch || kids.length > 0) {
        return { item: node.item, children: selfMatch ? node.children : kids }
      }
      return null
    }

    return tree.map(filterNode).filter((n): n is PermissionPageTreeNode => n != null)
  }, [permissions, itemSearch, t])

  const pageView = useMemo(() => {
    let level = pageTree
    const trail: PermissionPageTreeNode[] = []
    for (const id of pagePath) {
      const found = level.find(node => node.item.id === id)
      if (!found) break
      trail.push(found)
      level = found.children
    }
    return { trail, cards: level }
  }, [pageTree, pagePath])

  async function togglePerm(perm: SystemPermission) {
    const key = permissionKey(perm.module_key, perm.permission_key)
    const allowed = effectivePerms.get(key) ?? false
    setBusyId(perm.id)
    try {
      await onSetPermission(perm.id, !allowed)
    } catch (e) {
      onError(e instanceof Error ? e.message : t('common.error'))
    } finally {
      setBusyId(null)
    }
  }

  async function confirmCopy() {
    if (!copySourceId || !targetReady) return
    setCopyBusy(true)
    try {
      if (isUserMode) {
        const source = users.find(u => u.id === copySourceId)
        const n = await copyUserPermissions(
          copySourceId,
          selectedUserId,
          permissions,
          source?.system_role_id ?? null,
          selectedUser?.system_role_id ?? null,
          source ? administrationForUser?.(source) : null,
          selectedUser ? administrationForUser?.(selectedUser) : null
        )
        onNotify?.(t('permissions.copy.userDone', { n: String(n) }))
      } else {
        const n = await copyRolePermissions(copySourceId, selectedRoleId, permissions, selectedAdministrationId)
        onNotify?.(t('permissions.copy.roleDone', { n: String(n) }))
      }
      setCopyConfirmOpen(false)
      setCopySourceId('')
      await onPermissionsChanged?.()
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('common.error')
      onError(msg === 'SAME_SOURCE' ? t('permissions.copy.sameSource') : msg)
    } finally {
      setCopyBusy(false)
    }
  }

  async function confirmResetOverrides() {
    if (!isUserMode || !selectedUserId) return
    setResetBusy(true)
    try {
      const n = await clearUserPermissionOverrides(selectedUserId)
      setResetConfirmOpen(false)
      onNotify?.(t('permissions.reset.done', { n: String(n) }))
      await onPermissionsChanged?.()
    } catch (e) {
      onError(e instanceof Error ? e.message : t('common.error'))
    } finally {
      setResetBusy(false)
    }
  }

  const overrideCount = overrideKeys?.size ?? 0

  return (
    <div className="space-y-4">
      <div className="card-industrial space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div
            className={`rounded-xl p-3 ${isUserMode ? 'bg-cyan-500/15 text-cyan-300' : 'bg-violet-500/15 text-violet-300'}`}
          >
            {isUserMode ? <UserRound className="h-5 w-5" /> : <Shield className="h-5 w-5" />}
          </div>
          <div>
            <h3 className="text-lg font-black text-white">
              {isUserMode ? t('permissions.control.titleUser') : t('permissions.control.titleRole')}
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              {isUserMode ? t('permissions.control.hintUser') : t('permissions.control.hintRole')}
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {isUserMode ? (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-400">{t('permissions.matrix.searchUser')}</span>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    className={`${inputCls()} ps-9`}
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    placeholder={t('permissions.matrix.searchUserPh')}
                  />
                </div>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-400">{t('permissions.matrix.selectUser')}</span>
                <select className={inputCls()} value={selectedUserId} onChange={e => onSelectUser(e.target.value)}>
                  <option value="">—</option>
                  {filteredUsers.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.email}
                      {u.employee_code ? ` · ${u.employee_code}` : ''}
                      {u.system_role_name_ar ? ` · ${u.system_role_name_ar}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-400">{t('permissions.matrix.selectRole')}</span>
                <select className={inputCls()} value={selectedRoleId} onChange={e => onSelectRole(e.target.value)}>
                  {roles
                    .filter(r => r.is_active)
                    .map(r => (
                      <option key={r.id} value={r.id}>
                        {r.role_name_ar}
                        {r.role_code ? ` (${r.role_code})` : ''}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-400">{t('permissions.matrix.selectAdministration')}</span>
                <select
                  className={inputCls()}
                  value={selectedAdministrationId}
                  onChange={e => onSelectAdministration?.(e.target.value)}
                >
                  <option value="">—</option>
                  {administrations.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-slate-400">{t('permissions.control.searchItems')}</span>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                className={`${inputCls()} ps-9`}
                value={itemSearch}
                onChange={e => setItemSearch(e.target.value)}
                placeholder={t('permissions.control.searchItemsPh')}
                disabled={disabled}
              />
            </div>
          </label>
        </div>

        {!isUserMode && selectedRole && !selectedAdministration && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            {t('permissions.matrix.pickAdministration')}
          </p>
        )}

        {!isUserMode && selectedRole && selectedAdministration && (
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 px-4 py-3">
            <p className="font-bold text-white">
              {selectedRole.role_name_ar} — {selectedAdministration.name}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {administrationScopeSaved
                ? t('permissions.matrix.scopeSaved', {
                    role: selectedRole.role_name_ar,
                    admin: selectedAdministration.name
                  })
                : t('permissions.matrix.scopeInherited')}
            </p>
          </div>
        )}

        {isUserMode && selectedUser && (
          <div className="flex flex-col gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-white">{selectedUser.full_name || selectedUser.email}</p>
              <p className="text-xs text-slate-400" dir="ltr">
                {selectedUser.email}
              </p>
              <p className="mt-1 text-sm text-cyan-200/90">
                {t('permissions.matrix.userRoleHint', {
                  role: selectedUser.system_role_name_ar || selectedUser.system_role_code || '—'
                })}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t('permissions.reset.overrideCount', { n: String(overrideCount) })}
              </p>
            </div>
            <button
              type="button"
              disabled={overrideCount === 0 || resetBusy}
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-black text-amber-100 hover:bg-amber-500/20 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              {t('permissions.reset.btn')}
            </button>
          </div>
        )}

        {isUserMode && !selectedUserId && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {t('permissions.control.pickUserFirst')}
          </p>
        )}

        {targetReady && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black ${
                viewMode === 'edit' ? 'bg-violet-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Pencil className="h-4 w-4" />
              {t('permissions.preview.modeEdit')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black ${
                viewMode === 'preview'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Eye className="h-4 w-4" />
              {t('permissions.preview.modePreview')}
            </button>
          </div>
        )}

        {targetReady && viewMode === 'edit' && (
          <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-3 sm:p-4">
            <p className="mb-2 text-xs font-black uppercase tracking-wide text-slate-400">
              {t('permissions.copy.title')}
            </p>
            <p className="mb-3 text-xs text-slate-500">
              {isUserMode ? t('permissions.copy.hintUser') : t('permissions.copy.hintRole')}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="min-w-0 flex-1 space-y-1.5">
                <span className="text-xs font-bold text-slate-400">
                  {isUserMode ? t('permissions.copy.fromUser') : t('permissions.copy.fromRole')}
                </span>
                <select className={inputCls()} value={copySourceId} onChange={e => setCopySourceId(e.target.value)}>
                  <option value="">—</option>
                  {copySources.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!copySourceId || copyBusy}
                onClick={() => setCopyConfirmOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Copy className="h-4 w-4" />
                {t('permissions.copy.btn')}
              </button>
            </div>
          </div>
        )}

        {viewMode === 'edit' && (
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-200">
              {t('permissions.control.legendOn')}
            </span>
            <span className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-slate-300">
              {t('permissions.control.legendOff')}
            </span>
            {isUserMode && (
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-200">
                {t('permissions.control.legendOverride')}
              </span>
            )}
          </div>
        )}
      </div>

      {targetReady && viewMode === 'preview' && (
        <PermissionsPreviewView
          items={visibleItems}
          effectivePerms={effectivePerms}
          subjectLabel={
            isUserMode ? selectedUser?.full_name || selectedUser?.email || '' : selectedRole?.role_name_ar || ''
          }
        />
      )}

      {targetReady && viewMode === 'edit' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <h4 className="text-sm font-black text-violet-200">
                {pageView.trail.length > 0
                  ? t(pageView.trail[pageView.trail.length - 1].item.labelKey)
                  : t('permissions.control.unifiedHeading')}
              </h4>
              <p className="text-xs text-slate-500">
                {pageView.trail.length > 0
                  ? pageView.trail
                      .map(node => t(node.item.labelKey))
                      .join(' / ')
                  : t('permissions.control.unifiedHint')}
              </p>
            </div>
            {pageView.trail.length > 0 && !actionsNodeId && (
              <button
                type="button"
                onClick={() => setPagePath(pageView.trail.slice(0, -1).map(node => node.item.id))}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                {t('permissions.control.backLevel')}
              </button>
            )}
          </div>
          {actionsNodeId && findPermissionNode(pageTree, actionsNodeId) ? (
            <PermissionActionsCard
              node={findPermissionNode(pageTree, actionsNodeId)!}
              effectivePerms={effectivePerms}
              overrideKeys={overrideKeys}
              disabled={disabled}
              busyId={busyId}
              t={t}
              onToggle={perm => void togglePerm(perm)}
              onBack={() => setActionsNodeId(null)}
            />
          ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {pageView.cards.map(node => (
              <PermissionDetailCard
                key={node.item.id}
                node={node}
                showParent={pageView.trail.length === 0}
                effectivePerms={effectivePerms}
                overrideKeys={overrideKeys}
                disabled={disabled}
                busyId={busyId}
                t={t}
                onToggle={perm => void togglePerm(perm)}
                onOpen={id => {
                  setActionsNodeId(null)
                  setPagePath([...pageView.trail.map(entry => entry.item.id), id])
                }}
                onOpenActions={setActionsNodeId}
              />
            ))}
            {pageView.cards.length === 0 && (
              <p className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-center text-slate-500 xl:col-span-2">
                {t('common.noResults')}
              </p>
            )}
          </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={copyConfirmOpen}
        title={t('permissions.copy.confirmTitle')}
        message={
          isUserMode
            ? t('permissions.copy.confirmUser', {
                source: copySourceLabel,
                target: selectedUser?.full_name || selectedUser?.email || ''
              })
            : t('permissions.copy.confirmRole', {
                source: copySourceLabel,
                target: selectedRole?.role_name_ar || ''
              })
        }
        confirmLabel={t('permissions.copy.btn')}
        tone="default"
        busy={copyBusy}
        onCancel={() => setCopyConfirmOpen(false)}
        onConfirm={() => void confirmCopy()}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title={t('permissions.reset.confirmTitle')}
        message={t('permissions.reset.confirmMsg', {
          user: selectedUser?.full_name || selectedUser?.email || '',
          n: String(overrideCount)
        })}
        confirmLabel={t('permissions.reset.btn')}
        busy={resetBusy}
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => void confirmResetOverrides()}
      />
    </div>
  )
}
