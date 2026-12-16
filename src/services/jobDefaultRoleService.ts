import { supabase } from '../lib/supabase'
import type { JobRole } from '../Types/enums'

export type JobDefaultRoleMap = Partial<Record<JobRole, string>>

function client() {
  if (!supabase) throw new Error('Supabase غير مهيأ')
  return supabase
}

export async function listJobDefaultRoles(): Promise<JobDefaultRoleMap> {
  const { data, error } = await client().from('job_default_roles').select('job_role, system_role_id')
  if (error) throw error
  const map: JobDefaultRoleMap = {}
  for (const row of data ?? []) {
    const job = String(row.job_role ?? '') as JobRole
    const roleId = String(row.system_role_id ?? '')
    if (job && roleId) map[job] = roleId
  }
  return map
}

export async function saveJobDefaultRole(jobRole: JobRole, systemRoleId: string) {
  const { error } = await client()
    .from('job_default_roles')
    .upsert({ job_role: jobRole, system_role_id: systemRoleId }, { onConflict: 'job_role' })
  if (error) throw error
}
