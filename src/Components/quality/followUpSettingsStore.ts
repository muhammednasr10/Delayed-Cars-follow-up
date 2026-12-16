import type { SharedFollowUpSettings } from '../../services/qualityFollowUpService'
import type { FollowUpRejectedScope } from '../../Utils/qualityFollowUpSheet'

const TARGET_KEY = 'afa-quality-follow-up-target'
const REJECTED_KEY = 'afa-quality-follow-up-rejected-limit'
const REJECTED_SCOPE_KEY = 'afa-quality-follow-up-rejected-scope'
const DEFECT_TYPES_KEY = 'afa-quality-follow-up-defect-types'
const MODEL_TARGETS_KEY = 'afa-quality-follow-up-model-targets'

function readNumber(key: string): number | null {
  try {
    const parsed = Math.floor(Number(localStorage.getItem(key)))
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function readScope(): FollowUpRejectedScope {
  try {
    return localStorage.getItem(REJECTED_SCOPE_KEY) === 'station' ? 'station' : 'total'
  } catch {
    return 'total'
  }
}

function readModelTargets(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(MODEL_TARGETS_KEY) ?? '{}') as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const targets: Record<string, number> = {}
    for (const [key, raw] of Object.entries(parsed as Record<string, unknown>)) {
      const name = key.trim()
      const qty = Math.floor(Number(raw))
      if (name && Number.isFinite(qty) && qty > 0) targets[name] = qty
    }
    return targets
  } catch {
    return {}
  }
}

function readDefectTypes(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEFECT_TYPES_KEY) ?? '[]') as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.map(item => String(item).trim()).filter(Boolean))]
  } catch {
    return []
  }
}

export function readFollowUpSettings(): SharedFollowUpSettings {
  return {
    target: readNumber(TARGET_KEY),
    rejectedLimit: readNumber(REJECTED_KEY),
    rejectedScope: readScope(),
    defectTypes: readDefectTypes(),
    modelTargets: readModelTargets()
  }
}

export function writeFollowUpSettings(settings: SharedFollowUpSettings) {
  try {
    if (settings.target == null) localStorage.removeItem(TARGET_KEY)
    else localStorage.setItem(TARGET_KEY, String(settings.target))
    if (settings.rejectedLimit == null) localStorage.removeItem(REJECTED_KEY)
    else localStorage.setItem(REJECTED_KEY, String(settings.rejectedLimit))
    localStorage.setItem(REJECTED_SCOPE_KEY, settings.rejectedScope)
    localStorage.setItem(DEFECT_TYPES_KEY, JSON.stringify(settings.defectTypes))
    localStorage.setItem(MODEL_TARGETS_KEY, JSON.stringify(settings.modelTargets))
  } catch {
    /* this browser keeps the in-memory copy */
  }
}
