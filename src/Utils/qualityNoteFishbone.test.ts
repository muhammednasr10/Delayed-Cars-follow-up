import { describe, expect, it } from 'vitest'
import {
  fishboneCauseSummary,
  fishboneCorrectiveText,
  fishboneHasActions,
  parseQualityNoteFishbone,
  qualityNoteFishboneHasCauses,
  serializeQualityNoteFishbone
} from './qualityNoteFishbone'

describe('qualityNoteFishbone', () => {
  it('round-trips causes and drops empty text', () => {
    const raw = serializeQualityNoteFishbone({
      v: 1,
      causes: {
        man: [{ text: 'تدريب ناقص', action: 'تدريب العمال' }, { text: '', action: '' }],
        machine: [],
        method: [{ text: 'تسلسل خطأ', action: '' }],
        material: [],
        measurement: [],
        environment: []
      }
    })
    const parsed = parseQualityNoteFishbone(raw)
    expect(parsed.causes.man).toEqual([{ text: 'تدريب ناقص', action: 'تدريب العمال' }])
    expect(parsed.causes.method).toEqual([{ text: 'تسلسل خطأ', action: '' }])
    expect(qualityNoteFishboneHasCauses(parsed)).toBe(true)
  })

  it('keeps a legacy string cause and pairs its corrective action', () => {
    const parsed = parseQualityNoteFishbone(JSON.stringify({ v: 1, causes: { man: ['تدريب ناقص'] } }))
    expect(parsed.causes.man).toEqual([{ text: 'تدريب ناقص', action: '' }])
    parsed.causes.man[0]!.action = 'إعادة تدريب'
    expect(fishboneHasActions(parsed)).toBe(true)
    expect(fishboneCorrectiveText(parsed)).toBe('تدريب ناقص: إعادة تدريب')
    expect(fishboneCauseSummary(parsed)).toBe('تدريب ناقص')
  })

  it('keeps legacy free-text on the method bone', () => {
    const parsed = parseQualityNoteFishbone('مسمار مقطوع من المورد')
    expect(parsed.causes.method).toEqual([{ text: 'مسمار مقطوع من المورد', action: '' }])
    expect(qualityNoteFishboneHasCauses(parsed)).toBe(true)
  })

  it('serializes empty diagrams to an empty string', () => {
    expect(
      serializeQualityNoteFishbone({
        v: 1,
        causes: { man: [{ text: '  ', action: '' }], machine: [], method: [], material: [], measurement: [], environment: [] }
      })
    ).toBe('')
  })
})
