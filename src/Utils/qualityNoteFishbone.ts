export const FISHBONE_CATEGORIES = [
  'man',
  'machine',
  'method',
  'material',
  'measurement',
  'environment'
] as const

export type FishboneCategory = (typeof FISHBONE_CATEGORIES)[number]

export type FishboneCause = {
  text: string
  action: string
}

export type QualityNoteFishbone = {
  v: 1
  causes: Record<FishboneCategory, FishboneCause[]>
}

export function emptyQualityNoteFishbone(): QualityNoteFishbone {
  return {
    v: 1,
    causes: {
      man: [],
      machine: [],
      method: [],
      material: [],
      measurement: [],
      environment: []
    }
  }
}

function asCause(item: unknown): FishboneCause | null {
  if (typeof item === 'string') {
    const text = item.trim()
    return text ? { text, action: '' } : null
  }
  if (!item || typeof item !== 'object') return null
  const record = item as { text?: unknown; action?: unknown }
  const text = String(record.text ?? '').trim()
  if (!text) return null
  return { text, action: String(record.action ?? '') }
}

function asCauseList(value: unknown): FishboneCause[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    const cause = asCause(item)
    return cause ? [cause] : []
  })
}

export function parseQualityNoteFishbone(raw: string): QualityNoteFishbone {
  const text = raw.trim()
  const empty = emptyQualityNoteFishbone()
  if (!text) return empty
  try {
    const parsed = JSON.parse(text) as { v?: unknown; causes?: Record<string, unknown> }
    if (parsed && parsed.v === 1 && parsed.causes && typeof parsed.causes === 'object') {
      for (const key of FISHBONE_CATEGORIES) {
        empty.causes[key] = asCauseList(parsed.causes[key])
      }
      return empty
    }
  } catch {
    /* legacy free text */
  }
  empty.causes.method = [{ text, action: '' }]
  return empty
}

export function serializeQualityNoteFishbone(diagram: QualityNoteFishbone): string {
  const causes = emptyQualityNoteFishbone().causes
  let filled = false
  for (const key of FISHBONE_CATEGORIES) {
    causes[key] = diagram.causes[key].flatMap(item => {
      const cause = asCause(item)
      return cause ? [cause] : []
    })
    if (causes[key].length > 0) filled = true
  }
  return filled ? JSON.stringify({ v: 1, causes }) : ''
}

export function qualityNoteFishboneHasCauses(diagram: QualityNoteFishbone): boolean {
  return FISHBONE_CATEGORIES.some(key => diagram.causes[key].some(item => item.text.trim()))
}

export function fishboneHasActions(diagram: QualityNoteFishbone): boolean {
  return FISHBONE_CATEGORIES.some(key => diagram.causes[key].some(item => item.action.trim()))
}

/** أسباب D4 كنص واحد لعمود الجدول. */
export function fishboneCauseSummary(diagram: QualityNoteFishbone): string {
  const lines: string[] = []
  for (const key of FISHBONE_CATEGORIES) {
    for (const item of diagram.causes[key]) {
      const text = item.text.trim()
      if (text) lines.push(text)
    }
  }
  return lines.join('، ')
}

/** نص D5: كل سبب جذري وإجراءه في سطر. */
export function fishboneCorrectiveText(diagram: QualityNoteFishbone): string {
  const lines: string[] = []
  for (const key of FISHBONE_CATEGORIES) {
    for (const item of diagram.causes[key]) {
      const action = item.action.trim()
      if (!action) continue
      lines.push(`${item.text.trim()}: ${action}`)
    }
  }
  return lines.join('\n')
}
