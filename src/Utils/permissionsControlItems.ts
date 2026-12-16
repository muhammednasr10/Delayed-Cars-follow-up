import type { SystemPermission } from '../Types/permissions'
import type { MatrixTreeNode } from '../config/permissionsMatrixTree'
import { PERMISSIONS_MATRIX_TREE } from '../config/permissionsMatrixTree'
import { permissionsForNode } from './permissionsMatrixResolve'
import { sortActionsForMatrix } from './permissionLabels'

/** أزرار التحكم الأساسية التي يطلبها الأدمن */
export const PRIMARY_CONTROL_ACTIONS = ['create', 'update', 'delete'] as const
export type PrimaryControlAction = (typeof PRIMARY_CONTROL_ACTIONS)[number]

export type PermissionControlItem = {
  id: string
  labelKey: string
  descKey?: string
  parentLabelKey?: string
  parentId?: string | null
  pagePerm: SystemPermission | null
  /** إضافة / تعديل / حذف إن وُجدت في الوحدة */
  primaryActions: Partial<Record<PrimaryControlAction, SystemPermission>>
  /** باقي الإجراءات (عرض، تصدير، اعتماد…) */
  otherActions: SystemPermission[]
}

export type PermissionPageTreeNode = {
  item: PermissionControlItem
  children: PermissionPageTreeNode[]
}

/** `pages` actions are stored as `pagePerm::create` so each sub-page has its own switch. */
export function controlActionName(permissionKey: string): string {
  const splitAt = permissionKey.lastIndexOf('::')
  return splitAt >= 0 ? permissionKey.slice(splitAt + 2) : permissionKey
}

function buildItem(
  node: MatrixTreeNode,
  allPermissions: SystemPermission[],
  parentLabelKey?: string
): PermissionControlItem | null {
  const nodePerms = permissionsForNode(node, allPermissions)
  if (nodePerms.length === 0) return null

  const pagePerm = nodePerms.find(p => p.module_key === 'pages') ?? null
  const actionPerms = nodePerms.filter(p => p.module_key !== 'pages')
  const primaryActions: PermissionControlItem['primaryActions'] = {}
  const otherActions: SystemPermission[] = []

  for (const p of actionPerms) {
    const actionName = controlActionName(p.permission_key)
    if ((PRIMARY_CONTROL_ACTIONS as readonly string[]).includes(actionName)) {
      primaryActions[actionName as PrimaryControlAction] = p
    } else {
      otherActions.push(p)
    }
  }

  const sortedOtherKeys = sortActionsForMatrix(otherActions.map(p => p.permission_key))
  const sortedOther = sortedOtherKeys
    .map(k => otherActions.find(p => p.permission_key === k))
    .filter((p): p is SystemPermission => Boolean(p))

  return {
    id: node.id,
    labelKey: node.labelKey,
    descKey: node.descKey,
    parentLabelKey,
    parentId: null,
    pagePerm,
    primaryActions,
    otherActions: sortedOther
  }
}

/** بنود التحكم من شجرة المصفوفة — صفحة + إجراءات لكل بند */
export function buildPermissionControlItems(allPermissions: SystemPermission[]): PermissionControlItem[] {
  const items: PermissionControlItem[] = []

  function walk(node: MatrixTreeNode, parentId: string | null, parentLabelKey?: string) {
    const item = buildItem(node, allPermissions, parentLabelKey)
    if (item) {
      items.push({ ...item, parentId })
    }
    const nextParentId = item?.id ?? parentId
    const nextParentLabel = item ? node.labelKey : parentLabelKey
    for (const child of node.children ?? []) {
      walk(child, nextParentId, nextParentLabel)
    }
  }

  for (const root of PERMISSIONS_MATRIX_TREE) {
    for (const child of root.children ?? []) {
      walk(child, null, root.labelKey)
    }
    if (!root.children?.length) walk(root, null)
  }

  return items
}

function shellItem(node: MatrixTreeNode, parentLabelKey?: string): PermissionControlItem {
  return {
    id: node.id,
    labelKey: node.labelKey,
    descKey: node.descKey,
    parentLabelKey,
    parentId: null,
    pagePerm: null,
    primaryActions: {},
    otherActions: []
  }
}

/** شجرة الصلاحيات من أعلى طبقة: الأقسام ثم الصفحات ثم التبويبات */
export function buildPagePermissionTree(allPermissions: SystemPermission[]): PermissionPageTreeNode[] {
  function toNode(node: MatrixTreeNode, parentLabelKey?: string): PermissionPageTreeNode | null {
    const item = buildItem(node, allPermissions, parentLabelKey)
    const children = (node.children ?? [])
      .map(child => toNode(child, node.labelKey))
      .filter((child): child is PermissionPageTreeNode => child != null)
    if (!item && children.length === 0) return null
    return { item: item ?? shellItem(node, parentLabelKey), children }
  }

  return PERMISSIONS_MATRIX_TREE.map(root => toNode(root))
    .filter((node): node is PermissionPageTreeNode => node != null)
    .map(withProductionAreas)
}

function areaCard(
  id: string,
  labelKey: string,
  children: PermissionPageTreeNode[],
  pageNode?: PermissionPageTreeNode
): PermissionPageTreeNode {
  return {
    item: pageNode
      ? { ...pageNode.item, id, labelKey, parentLabelKey: 'permissions.matrix.depts.production' }
      : {
          id,
          labelKey,
          parentLabelKey: 'permissions.matrix.depts.production',
          parentId: 'dept_production',
          pagePerm: null,
          primaryActions: {},
          otherActions: []
        },
    children: pageNode ? pageNode.children : children
  }
}

function cloneTree(node: PermissionPageTreeNode, idPrefix: string): PermissionPageTreeNode {
  return {
    item: { ...node.item, id: `${idPrefix}${node.item.id}` },
    children: node.children.map(child => cloneTree(child, idPrefix))
  }
}

/** فتح الإنتاج يعرض الرئيسية ثم مناطق الخط: البودي والدهان والتجميع وباقي الوحدات. */
function withProductionAreas(root: PermissionPageTreeNode): PermissionPageTreeNode {
  if (root.item.id !== 'dept_production') return root
  const byId = new Map(root.children.map(child => [child.item.id, child]))
  const home = byId.get('prod_home')
  if (!home) return root

  const dashboard = home.children.filter(child => child.item.id.startsWith('home_'))
  const parked = home.children.filter(child => !child.item.id.startsWith('home_'))
  const parkedById = new Map(parked.map(child => [child.item.id, child]))
  const homeCard: PermissionPageTreeNode = { ...home, children: dashboard }

  const pick = (id: string) => byId.get(id)
  const assemblyPages = [
    pick('prod_missing'),
    pick('prod_vehicles'),
    pick('prod_training'),
    pick('prod_damaged'),
    pick('prod_scratches'),
    pick('prod_equipment'),
    parkedById.get('prod_worker_profile'),
    parkedById.get('prod_missions'),
    parkedById.get('prod_requests'),
    parkedById.get('prod_feedback'),
    parkedById.get('prod_settings')
  ].filter((node): node is PermissionPageTreeNode => Boolean(node))

  const clone = (id: string, prefix: string) => {
    const node = pick(id) ?? parkedById.get(id)
    return node ? cloneTree(node, prefix) : null
  }
  const thinHome = (prefix: string): PermissionPageTreeNode => ({
    item: { ...home.item, id: `${prefix}prod_home` },
    children: []
  })
  const pages = (prefix: string, ...ids: string[]) =>
    [thinHome(prefix), ...ids.map(id => clone(id, prefix)).filter((node): node is PermissionPageTreeNode => Boolean(node))]

  const body = areaCard('area_body', 'departments.productionArea.body', pages('body_', 'prod_training', 'prod_vehicles'))
  const paint = areaCard(
    'area_paint',
    'departments.productionArea.paint',
    pages('paint_', 'prod_training', 'prod_missing', 'prod_vehicles')
  )
  const assembly = areaCard('area_assembly', 'departments.productionArea.assembly', [
    thinHome('assembly_'),
    ...assemblyPages
  ])
  const externalRepair = areaCard(
    'area_external_repair',
    'departments.productionArea.externalRepair',
    pages('repair_', 'prod_missing', 'prod_vehicles', 'prod_training', 'prod_scratches', 'prod_equipment')
  )
  const dm = areaCard(
    'area_dm',
    'departments.productionArea.dm',
    pages('dm_', 'prod_training', 'prod_damaged', 'prod_equipment')
  )
  const internalQuality = parkedById.get('prod_internal_quality')
  const quality = internalQuality
    ? areaCard('area_internal_quality', 'departments.productionArea.internalQuality', [], internalQuality)
    : areaCard('area_internal_quality', 'departments.productionArea.internalQuality', [])

  return {
    ...root,
    children: [homeCard, body, paint, assembly, externalRepair, dm, quality]
  }
}

export function itemHasActions(item: PermissionControlItem): boolean {
  return Boolean(
    item.primaryActions.create ||
    item.primaryActions.update ||
    item.primaryActions.delete ||
    item.otherActions.length > 0
  )
}

export function controlItemHasAnyPermission(item: PermissionControlItem): boolean {
  return Boolean(
    item.pagePerm ||
    item.primaryActions.create ||
    item.primaryActions.update ||
    item.primaryActions.delete ||
    item.otherActions.length > 0
  )
}
