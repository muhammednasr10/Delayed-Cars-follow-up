import { EMPTY_QUALITY_NOTE_8D, type QualityNote8D } from '../Types/qualityNote'
import { parseQualityNoteFishbone, qualityNoteFishboneHasCauses } from './qualityNoteFishbone'

const KEYS = Object.keys(EMPTY_QUALITY_NOTE_8D) as (keyof QualityNote8D)[]

export function parseQualityNote8D(raw: unknown): QualityNote8D {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const next = { ...EMPTY_QUALITY_NOTE_8D }
  for (const key of KEYS) {
    const value = src[key]
    next[key] = typeof value === 'string' ? value : ''
  }
  return next
}

export function trimQualityNote8D(value: QualityNote8D): QualityNote8D {
  const next = { ...EMPTY_QUALITY_NOTE_8D }
  for (const key of KEYS) next[key] = value[key].trim()
  return next
}

function stepFilled(value: QualityNote8D, key: keyof QualityNote8D): boolean {
  if (key === 'd4RootCause') return qualityNoteFishboneHasCauses(parseQualityNoteFishbone(value[key]))
  return value[key].trim().length > 0
}

export function qualityNote8dFilledCount(value: QualityNote8D): number {
  return KEYS.filter(key => stepFilled(value, key)).length
}

/** آخر خطوة 8D فيها محتوى، مثل D4. */
export function qualityNote8dStep(value: QualityNote8D): string | null {
  let step: string | null = null
  KEYS.forEach((key, index) => {
    if (stepFilled(value, key)) step = `D${index + 1}`
  })
  return step
}
