import { supabase } from '../lib/supabase'
import {
  followUpRowKey,
  loadFollowUpActions,
  loadFollowUpCases,
  saveFollowUpActions,
  saveFollowUpCases,
  type FollowUpActionRecord
} from '../Utils/qualityFollowUpActions'
import type { FollowUpRejectedScope, QualityFollowUpRow } from '../Utils/qualityFollowUpSheet'

export type SharedFollowUpSettings = {
  target: number | null
  rejectedLimit: number | null
  rejectedScope: FollowUpRejectedScope
  defectTypes: string[]
  modelTargets: Record<string, number>
}

type StoredRow = {
  case_id: string
  row_data: QualityFollowUpRow
  study: FollowUpActionRecord | null
}

export type SharedFollowUp = {
  rows: QualityFollowUpRow[]
  actions: Record<string, FollowUpActionRecord>
}

function client() {
  if (!supabase) throw new Error('Supabase غير مهيأ')
  return supabase
}

function mapStored(data: StoredRow[]): SharedFollowUp {
  const actions: Record<string, FollowUpActionRecord> = {}
  const rows = data.map(item => {
    const row = { ...item.row_data, caseId: item.row_data.caseId || item.case_id }
    const study = item.study ?? {}
    if (Object.keys(study).length > 0) actions[followUpRowKey(row)] = study
    return row
  })
  return { rows, actions }
}

export async function listSharedFollowUp(): Promise<SharedFollowUp> {
  const { data, error } = await client()
    .from('quality_follow_up_cases')
    .select('case_id, row_data, study')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return mapStored((data ?? []) as StoredRow[])
}

export async function upsertSharedFollowUpCase(row: QualityFollowUpRow, study?: FollowUpActionRecord) {
  const payload: { case_id: string; row_data: QualityFollowUpRow; study?: FollowUpActionRecord } = {
    case_id: row.caseId,
    row_data: row
  }
  if (study) payload.study = study
  const { error } = await client().from('quality_follow_up_cases').upsert(payload, { onConflict: 'case_id' })
  if (error) throw error
}

export async function deleteSharedFollowUpCase(caseId: string) {
  const { error } = await client().from('quality_follow_up_cases').delete().eq('case_id', caseId)
  if (error) throw error
}

function cleanTypes(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(item => String(item).trim()).filter(Boolean))]
}

function positiveOrNull(value: unknown): number | null {
  const parsed = Math.floor(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

function cleanModelTargets(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const targets: Record<string, number> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const name = key.trim()
    const qty = positiveOrNull(raw)
    if (name && qty) targets[name] = qty
  }
  return targets
}

function missingModelTargetsColumn(message: string) {
  return message.toLowerCase().includes('model_targets')
}

export async function loadSharedFollowUpSettings(): Promise<SharedFollowUpSettings | null> {
  const full = await client()
    .from('quality_follow_up_settings')
    .select('target_qty, rejected_limit, rejected_scope, defect_types, model_targets')
    .eq('id', 1)
    .maybeSingle()
  let data = full.data
  if (full.error) {
    if (!missingModelTargetsColumn(full.error.message)) throw full.error
    const basic = await client()
      .from('quality_follow_up_settings')
      .select('target_qty, rejected_limit, rejected_scope, defect_types')
      .eq('id', 1)
      .maybeSingle()
    if (basic.error) throw basic.error
    data = basic.data ? { ...basic.data, model_targets: {} } : null
  }
  if (!data) return null
  const row = data as {
    target_qty: number | null
    rejected_limit: number | null
    rejected_scope: string | null
    defect_types: unknown
    model_targets?: unknown
  }
  return {
    target: positiveOrNull(row.target_qty),
    rejectedLimit: positiveOrNull(row.rejected_limit),
    rejectedScope: row.rejected_scope === 'station' ? 'station' : 'total',
    defectTypes: cleanTypes(row.defect_types),
    modelTargets: cleanModelTargets(row.model_targets)
  }
}

const PHOTO_BUCKET = 'quality-follow-up'

export async function uploadQualityFollowUpPhoto(caseId: string, file: File): Promise<string> {
  const mime = file.type.toLowerCase()
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) throw new Error('IMAGE_INVALID_TYPE')
  if (file.size > 5 * 1024 * 1024) throw new Error('IMAGE_TOO_LARGE')
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg'
  const path = `${caseId.replace(/[^\w.-]+/g, '_')}/${Date.now()}.${ext}`
  const { error } = await client().storage.from(PHOTO_BUCKET).upload(path, file, {
    upsert: true,
    cacheControl: '3600',
    contentType: mime
  })
  if (error) throw error
  const { data } = client().storage.from(PHOTO_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export async function notifyQualityFollowUpOwner(input: {
  employeeId: string
  event: 'quality_follow_up_rejected' | 'quality_follow_up_late'
  caseId: string
  title: string
  model: string
}) {
  const { error } = await client().rpc('notify_quality_follow_up_owner', {
    p_employee_id: input.employeeId,
    p_event_type: input.event,
    p_case_id: input.caseId,
    p_title: input.title,
    p_model: input.model
  })
  if (error) throw error
}

export async function saveSharedFollowUpSettings(settings: SharedFollowUpSettings): Promise<void> {
  const payload = {
    id: 1,
    target_qty: settings.target,
    rejected_limit: settings.rejectedLimit,
    rejected_scope: settings.rejectedScope,
    defect_types: settings.defectTypes,
    model_targets: settings.modelTargets
  }
  const saved = await client().from('quality_follow_up_settings').upsert(payload, { onConflict: 'id' })
  if (!saved.error) return
  if (!missingModelTargetsColumn(saved.error.message)) throw saved.error
  const retry = await client()
    .from('quality_follow_up_settings')
    .upsert(
      {
        id: payload.id,
        target_qty: payload.target_qty,
        rejected_limit: payload.rejected_limit,
        rejected_scope: payload.rejected_scope,
        defect_types: payload.defect_types
      },
      { onConflict: 'id' }
    )
  if (retry.error) throw retry.error
  throw saved.error
}

/** Remote list, or a one-time upload of this browser's saved cases when the table is empty. */
export async function loadSharedFollowUp(): Promise<SharedFollowUp | null> {
  try {
    const remote = await listSharedFollowUp()
    if (remote.rows.length > 0) {
      saveFollowUpCases(remote.rows)
      saveFollowUpActions(remote.actions)
      return remote
    }
    const localRows = loadFollowUpCases()
    const localActions = loadFollowUpActions()
    if (localRows.length === 0) return { rows: [], actions: {} }
    const payload = localRows.map(row => ({
      case_id: row.caseId,
      row_data: row,
      study: localActions[followUpRowKey(row)] ?? {}
    }))
    const { error } = await client().from('quality_follow_up_cases').upsert(payload, { onConflict: 'case_id' })
    if (error) throw error
    return { rows: localRows, actions: localActions }
  } catch {
    return null
  }
}
