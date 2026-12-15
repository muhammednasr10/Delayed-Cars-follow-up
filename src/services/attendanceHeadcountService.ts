import { supabase } from '../lib/supabase'
import type { AttendanceHeadcountMap } from '../Utils/attendanceHeadcount'

const LOCAL_KEY = 'attendance_department_headcounts_v1'

function positiveCount(value: unknown): number | null {
  const count = Math.floor(Number(value))
  return count > 0 ? count : null
}

function readLocal(): AttendanceHeadcountMap {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    const out: AttendanceHeadcountMap = {}
    for (const [key, value] of Object.entries(parsed)) {
      const count = positiveCount(value)
      if (key.trim() && count != null) out[key] = count
    }
    return out
  } catch {
    return {}
  }
}

function writeLocal(map: AttendanceHeadcountMap) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map))
  } catch {
    /* ignore quota */
  }
}

function missingTable(message: string): boolean {
  return /attendance_department_headcounts|schema cache|could not find the table/i.test(message)
}

export async function getAttendanceHeadcounts(): Promise<AttendanceHeadcountMap> {
  const local = readLocal()
  if (!supabase) return local
  const { data, error } = await supabase.from('attendance_department_headcounts').select('department_key, headcount')
  if (error) {
    if (missingTable(error.message)) return local
    throw new Error(error.message)
  }
  const remote: AttendanceHeadcountMap = {}
  for (const row of (data ?? []) as { department_key: string; headcount: number }[]) {
    const count = positiveCount(row.headcount)
    if (row.department_key?.trim() && count != null) remote[row.department_key] = count
  }
  if (Object.keys(remote).length === 0) return local
  return remote
}

/** يحفظ محلياً دائماً، ويرفع للقاعدة لما الجدول يبقى موجود. */
export async function saveAttendanceHeadcounts(map: AttendanceHeadcountMap): Promise<'remote' | 'local'> {
  const clean: AttendanceHeadcountMap = {}
  const rows: { department_key: string; headcount: number }[] = []
  for (const [key, value] of Object.entries(map)) {
    const id = key.trim()
    if (!id) continue
    const count = positiveCount(value) ?? 0
    if (count > 0) clean[id] = count
    rows.push({ department_key: id, headcount: count })
  }
  writeLocal(clean)
  if (!supabase) return 'local'
  const { error } = await supabase.from('attendance_department_headcounts').upsert(rows, { onConflict: 'department_key' })
  if (error) {
    if (missingTable(error.message)) return 'local'
    throw new Error(error.message)
  }
  return 'remote'
}
