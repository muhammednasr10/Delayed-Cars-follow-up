import { supabase } from '../lib/supabase'
import type { AssignmentStatus } from '../Types/employee'
import type { Employee, EmployeeInput } from '../Types/employee'
import { JOB_ROLES, type JobRole, type ResponsibleDepartment } from '../Types/enums'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { getFactoryOrgUnits } from './factoryOrgService'
import { orgPathFromLeaf, orgPathLabel } from '../Utils/employeeOrgPicker'
import { isFormerEmployee } from '../Utils/employeeRoster'

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured. Check .env')
  return supabase
}

type EmployeeRow = {
  id: string
  employee_code: string
  full_name: string
  job_role: JobRole
  department: ResponsibleDepartment | null
  work_area_id: string | null
  station_id: string | null
  line_name: string | null
  factory_org_unit_id: string | null
  direct_manager_id: string | null
  profile_id: string | null
  phone: string | null
  email: string | null
  notes: string | null
  assignment_status: string | null
  is_active: boolean
  employment_status?: string
  stopped_reason?: string | null
  stopped_at?: string | null
  created_at: string
  updated_at: string
  work_areas?: { name: string } | null
  stations?: { station_number: string; station_name: string } | null
}

type ManagerLinkRow = {
  employee_id: string
  manager_id: string
  sort_order: number
}

const SELECT = '*, work_areas(name), stations(station_number, station_name)'

const JOB_ROLE_RANK = new Map<JobRole, number>(JOB_ROLES.map((role, index) => [role, index]))

/** Factory hierarchy first, then employee code (numeric-aware). */
export function compareEmployees(a: Employee, b: Employee): number {
  const ra = JOB_ROLE_RANK.get(a.jobRole) ?? JOB_ROLES.length
  const rb = JOB_ROLE_RANK.get(b.jobRole) ?? JOB_ROLES.length
  if (ra !== rb) return ra - rb
  return a.employeeCode.localeCompare(b.employeeCode, undefined, { numeric: true, sensitivity: 'base' })
}

function sortEmployees(list: Employee[]): Employee[] {
  return [...list].sort(compareEmployees)
}

function mapRow(
  row: EmployeeRow,
  byId: Map<string, EmployeeRow>,
  managerIds: string[],
  orgUnits: FactoryOrgUnit[]
): Employee {
  const manager = row.direct_manager_id ? byId.get(row.direct_manager_id) : null
  const managerNames = managerIds.map(id => byId.get(id)?.full_name).filter((name): name is string => Boolean(name))
  const station = row.stations
  const orgPath = orgPathFromLeaf(row.factory_org_unit_id, orgUnits)
  return {
    id: row.id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    jobRole: row.job_role,
    department: row.department,
    workAreaId: row.work_area_id,
    workAreaName: row.work_areas?.name ?? null,
    stationId: row.station_id,
    stationLabel: station ? `${station.station_number} - ${station.station_name}` : null,
    lineName: row.line_name,
    factoryOrgUnitId: row.factory_org_unit_id,
    orgUnitLabel: orgPathLabel(orgPath, orgUnits),
    directManagerId: managerIds[0] ?? row.direct_manager_id,
    directManagerName: managerNames[0] ?? (manager ? manager.full_name : null),
    directManagerIds: managerIds,
    directManagerNames: managerNames,
    profileId: row.profile_id,
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    assignmentStatus: (row.assignment_status as AssignmentStatus | null) ?? null,
    isActive: row.is_active,
    employmentStatus: (row.employment_status as Employee['employmentStatus']) ?? 'active',
    stoppedReason: row.stopped_reason ?? null,
    stoppedAt: row.stopped_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export async function getEmployees(): Promise<Employee[]> {
  const client = requireClient()
  const [{ data, error }, orgUnits] = await Promise.all([
    client.from('employees').select(SELECT),
    getFactoryOrgUnits({ includeInactive: true })
  ])

  if (error) throw new Error(error.message)
  const rows = (data ?? []) as EmployeeRow[]
  const byId = new Map(rows.map(r => [r.id, r]))

  const managersByEmployee = new Map<string, string[]>()
  const { data: linkData, error: linkError } = await client
    .from('employee_direct_managers')
    .select('employee_id, manager_id, sort_order')
    .order('sort_order')

  if (!linkError && linkData) {
    for (const link of linkData as ManagerLinkRow[]) {
      const list = managersByEmployee.get(link.employee_id) ?? []
      list.push(link.manager_id)
      managersByEmployee.set(link.employee_id, list)
    }
  }

  return sortEmployees(
    rows.map(r => {
      const managerIds = managersByEmployee.get(r.id) ?? (r.direct_manager_id ? [r.direct_manager_id] : [])
      return mapRow(r, byId, managerIds, orgUnits)
    })
  )
}

async function saveEmployeeDirectManagers(employeeId: string, managerIds: string[]): Promise<void> {
  const client = requireClient()
  const uniqueIds = [...new Set(managerIds.filter(id => id && id !== employeeId))]

  const { error: deleteError } = await client.from('employee_direct_managers').delete().eq('employee_id', employeeId)
  if (deleteError) throw new Error(translateError(deleteError))

  if (uniqueIds.length === 0) return

  const { error: insertError } = await client.from('employee_direct_managers').insert(
    uniqueIds.map((managerId, index) => ({
      employee_id: employeeId,
      manager_id: managerId,
      sort_order: index
    }))
  )
  if (insertError) throw new Error(translateError(insertError))
}

function toPayload(input: EmployeeInput): Record<string, unknown> {
  const primaryManagerId = input.directManagerIds[0] ?? null
  return {
    employee_code: input.employeeCode.trim(),
    full_name: input.fullName.trim(),
    job_role: input.jobRole,
    department: null,
    work_area_id: null,
    station_id: null,
    line_name: null,
    factory_org_unit_id: input.factoryOrgUnitId || null,
    direct_manager_id: primaryManagerId,
    phone: input.phone?.trim() || null,
    email: input.email?.trim() || null,
    notes: input.notes?.trim() || null,
    assignment_status: input.assignmentStatus?.trim() || null,
    is_active: input.isActive
  }
}

export async function createEmployee(input: EmployeeInput): Promise<void> {
  const client = requireClient()
  const { data, error } = await client.from('employees').insert(toPayload(input)).select('id').single()
  if (error) throw new Error(translateError(error))
  try {
    await saveEmployeeDirectManagers(data.id, input.directManagerIds)
  } catch (e) {
    await client.from('employees').delete().eq('id', data.id)
    throw e
  }
}

export async function bulkCreateEmployees(inputs: EmployeeInput[]): Promise<{ imported: number; errors: string[] }> {
  const errors: string[] = []
  let imported = 0
  const batchSize = 50
  for (let i = 0; i < inputs.length; i += batchSize) {
    const batch = inputs.slice(i, i + batchSize).map(toPayload)
    const { error } = await requireClient().from('employees').insert(batch)
    if (error) {
      errors.push(translateError(error))
      break
    }
    imported += batch.length
  }
  return { imported, errors }
}

export async function deleteEmployee(id: string): Promise<void> {
  const { error } = await requireClient().from('employees').delete().eq('id', id)
  if (error) throw new Error(translateError(error))
}

export async function updateEmployee(id: string, input: EmployeeInput): Promise<void> {
  const { error } = await requireClient().from('employees').update(toPayload(input)).eq('id', id)
  if (error) throw new Error(translateError(error))
  await saveEmployeeDirectManagers(id, input.directManagerIds)
}

const SUSPENDED_TO_FORMER_FLAG = 'afa-move-suspended-to-former-2026-12-15-v2'
let suspendedToFormerTask: Promise<number> | null = null

type SuspendedMover = Pick<Employee, 'id' | 'isActive' | 'employmentStatus' | 'stoppedReason' | 'stoppedAt'>

/**
 * تصحيح لمرة واحدة: كل موقوف ظاهر في الموظفين الحاليين يبقى «ترك العمل»
 * وينتقل للموظفين السابقين. العلم بيتسجل بعد التأكد إن الصفوف اتحدثت.
 */
export function moveSuspendedEmployeesToFormer(employees: SuspendedMover[]): Promise<number> {
  try {
    if (localStorage.getItem(SUSPENDED_TO_FORMER_FLAG) === 'done') return Promise.resolve(0)
  } catch {
    return Promise.resolve(0)
  }
  if (employees.length === 0) return Promise.resolve(0)
  if (!suspendedToFormerTask) {
    suspendedToFormerTask = applySuspendedToFormer(employees).catch(error => {
      suspendedToFormerTask = null
      throw error
    })
  }
  return suspendedToFormerTask
}

async function applySuspendedToFormer(employees: SuspendedMover[]): Promise<number> {
  const client = requireClient()
  const { data: sessionData } = await client.auth.getSession()
  if (!sessionData.session) {
    suspendedToFormerTask = null
    return 0
  }

  const rows = employees.filter(employee => !employee.isActive && !isFormerEmployee(employee))
  if (rows.length === 0) {
    localStorage.setItem(SUSPENDED_TO_FORMER_FLAG, 'done')
    return 0
  }

  const now = new Date().toISOString()
  const chunkSize = 25
  for (let index = 0; index < rows.length; index += chunkSize) {
    const chunk = rows.slice(index, index + chunkSize)
    const results = await Promise.all(chunk.map(row => moveOneSuspendedToFormer(client, row, now)))
    const failed = results.find(result => result.error)
    if (failed?.error) throw new Error(failed.error)
  }

  localStorage.setItem(SUSPENDED_TO_FORMER_FLAG, 'done')
  return rows.length
}

async function moveOneSuspendedToFormer(
  client: ReturnType<typeof requireClient>,
  row: SuspendedMover,
  now: string
): Promise<{ error: string | null }> {
  const reason = row.stoppedReason?.trim() || 'ترك العمل'
  const { data, error } = await client
    .from('employees')
    .update({
      employment_status: 'resigned',
      is_active: false,
      stopped_reason: reason,
      stopped_at: row.stoppedAt ?? now
    })
    .eq('id', row.id)
    .select('id')
  if (error) return { error: error.message }
  if ((data ?? []).length > 0) return { error: null }

  const { error: rpcError } = await client.rpc('end_employee_employment', {
    p_employee_id: row.id,
    p_reason: reason,
    p_status: 'resigned',
    p_block_linked_user: false
  })
  return { error: rpcError ? rpcError.message : null }
}

export async function setEmployeeActive(id: string, isActive: boolean): Promise<void> {
  const { error } = await requireClient()
    .from('employees')
    .update({
      is_active: isActive,
      employment_status: isActive ? 'active' : 'suspended'
    })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function suspendEmployee(employeeId: string, reason: string, blockLinkedUser = true): Promise<void> {
  const { error } = await requireClient().rpc('suspend_employee', {
    p_employee_id: employeeId,
    p_reason: reason,
    p_block_linked_user: blockLinkedUser
  })
  if (error) throw new Error(error.message)
}

export async function reactivateEmployee(employeeId: string): Promise<void> {
  const { error } = await requireClient().rpc('reactivate_employee', { p_employee_id: employeeId })
  if (error) throw new Error(error.message)
}

function isMissingRpc(message: string): boolean {
  return message.includes('schema cache') || message.includes('Could not find the function')
}

export async function endEmployeeEmployment(employeeId: string, reason: string, blockLinkedUser = true): Promise<void> {
  const client = requireClient()
  const trimmed = reason.trim()
  const { error } = await client.rpc('end_employee_employment', {
    p_employee_id: employeeId,
    p_reason: trimmed,
    p_status: 'resigned',
    p_block_linked_user: blockLinkedUser
  })
  if (!error) return
  if (!isMissingRpc(error.message)) throw new Error(error.message)

  const { data: sessionData } = await client.auth.getSession()
  const { data: employee, error: loadError } = await client
    .from('employees')
    .select('profile_id')
    .eq('id', employeeId)
    .maybeSingle()
  if (loadError) throw new Error(loadError.message)
  if (!employee) throw new Error('Employee not found.')

  const { error: updateError } = await client
    .from('employees')
    .update({
      employment_status: 'resigned',
      is_active: false,
      stopped_reason: trimmed,
      stopped_at: new Date().toISOString(),
      stopped_by: sessionData.session?.user?.id ?? null
    })
    .eq('id', employeeId)
  if (updateError) throw new Error(updateError.message)

  const profileId = (employee as { profile_id?: string | null }).profile_id
  if (!blockLinkedUser || !profileId) return
  const { error: blockError } = await client.rpc('block_user', {
    p_user_id: profileId,
    p_reason: `مغادرة العمل: ${trimmed}`
  })
  if (blockError && !isMissingRpc(blockError.message) && !/not authorized|42501/i.test(blockError.message)) {
    throw new Error(blockError.message)
  }
}

function translateError(error: { code?: string; message?: string; details?: string }): string {
  const msg = error.message || 'Request failed'
  if (msg.includes('Circular management hierarchy')) return 'MANAGER_CYCLE'
  if (error.code === '23503') return 'EMPLOYEE_IN_USE'
  if (error.code === '23505') {
    const detail = `${msg} ${error.details ?? ''}`.toLowerCase()
    if (detail.includes('employee_code') || detail.includes('employees_employee_code')) {
      return 'DUPLICATE_CODE'
    }
  }
  return msg
}
