import { sheetDay, sheetFieldsFromPatch } from './qualityFollowUpSync'

describe('sheetFieldsFromPatch', () => {
  it('sends only the columns a person can edit', () => {
    expect(
      sheetFieldsFromPatch({
        model: 'T7 Pro',
        problem: 'قطع | التابلوة',
        inspectedQty: '10',
        rejectedQty: '2',
        statusOverride: 'Closed'
      })
    ).toEqual({
      model: 'T7 Pro',
      'problem / defect': 'قطع | التابلوة',
      'status override (optional)': 'Closed'
    })
  })

  it('formats a sheet day like the follow-up file', () => {
    expect(sheetDay(new Date(2026, 11, 15))).toBe('15 Dec 2026')
  })
})
