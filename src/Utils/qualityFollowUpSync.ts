import { loadQualityFollowUpRows, type QualityFollowUpRow } from './qualityFollowUpSheet'

/** Sheet columns the factory fills in. Formula columns stay untouched. */
const WRITABLE_HEADERS = [
  ['model', 'model'],
  ['problem', 'problem / defect'],
  ['rootCause', 'root cause'],
  ['stations', 'inspection stations'],
  ['targetQty', 'quality inspection quantity target'],
  ['actionStart', 'corrective action start'],
  ['targetClosure', 'target closure date'],
  ['actualClosure', 'actual closure date'],
  ['actionCount', 'action count (manual)'],
  ['previousAction', 'previous action date'],
  ['statusOverride', 'status override (optional)']
] as const satisfies ReadonlyArray<readonly [Exclude<keyof QualityFollowUpRow, 'actionHistory'>, string]>

export type FollowUpSyncRequest = {
  action: 'update' | 'delete'
  caseId: string
  fields?: Record<string, string>
}

export function sheetFieldsFromPatch(patch: Partial<QualityFollowUpRow>): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const [key, header] of WRITABLE_HEADERS) {
    const value = patch[key]
    if (value != null) fields[header] = value
  }
  return fields
}

export function sheetDay(date = new Date()): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`
}

/** Apps Script redirects the first POST. Follow it without turning the call into GET. */
export async function pushFollowUpToSheet(webAppUrl: string, payload: FollowUpSyncRequest): Promise<void> {
  const body = JSON.stringify(payload)
  let url = webAppUrl
  for (let hop = 0; hop < 5; hop += 1) {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json' },
      body
    })
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get('location')
      if (!next) throw new Error('Quality sheet redirect is missing')
      url = new URL(next, url).toString()
      continue
    }
    const text = await response.text()
    let parsed: { ok?: boolean; error?: string } = {}
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string }
    } catch {
      parsed = {}
    }
    if (!response.ok || parsed.ok === false) {
      throw new Error(parsed.error || 'Could not write the quality sheet')
    }
    return
  }
  throw new Error('Could not write the quality sheet')
}

export async function handleQualityFollowUpApi(
  method: string | undefined,
  rawBody: string | null,
  env: { webAppUrl?: string }
): Promise<{ status: number; body: unknown }> {
  try {
    if (method === 'GET') return { status: 200, body: { rows: await loadQualityFollowUpRows() } }
    if (method !== 'POST') return { status: 405, body: { error: 'Method not allowed' } }
    const payload = JSON.parse(rawBody || '{}') as FollowUpSyncRequest
    if (!payload.caseId?.trim()) return { status: 400, body: { error: 'كود المتابعة مطلوب.' } }
    if (payload.action !== 'update' && payload.action !== 'delete') {
      return { status: 400, body: { error: 'إجراء غير معروف.' } }
    }
    if (!env.webAppUrl) {
      return { status: 503, body: { error: 'ربط الكتابة على شيت الجودة غير مظبوط بعد.' } }
    }
    await pushFollowUpToSheet(env.webAppUrl, payload)
    return { status: 200, body: { ok: true } }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not write the quality sheet'
    return { status: 502, body: { error: message } }
  }
}
