import {
  followUpRejectedMeasure,
  parseQualityFollowUpCsv,
  parseReportStationRejects,
  qualityFollowUpStatus,
  reportRejectsPayload
} from './qualityFollowUpSheet'

const CSV = `"Case ID
كود المتابعة","Model
الموديل","Problem / Defect
العيب","Live Status
الحالة","Status Override (optional)
تعديل"
FU-001,All,ربط | الطارة,Open - new action required,
FU-004,All,صوت,Review suggested match,Closed
FU-015,,,,
`

describe('parseQualityFollowUpCsv', () => {
  it('reads follow-up cases and skips blank rows', () => {
    const rows = parseQualityFollowUpCsv(CSV)
    expect(rows.map(row => row.caseId)).toEqual(['FU-001', 'FU-004'])
    expect(rows[0]).toMatchObject({
      model: 'All',
      problem: 'ربط | الطارة',
      status: 'Open - new action required'
    })
  })

  it('prefers a manual status override', () => {
    const rows = parseQualityFollowUpCsv(CSV)
    expect(qualityFollowUpStatus(rows[0]!)).toBe('Open - new action required')
    expect(qualityFollowUpStatus(rows[1]!)).toBe('Closed')
  })
})

describe('report station rejects', () => {
  it('sums a rejected count for each reporting station', () => {
    const stored = reportRejectsPayload([
      { station: 'QP1 · ST-12', qty: '2' },
      { station: 'QP2 · St-26', qty: '3' }
    ])
    expect(stored.rejectedQty).toBe('5')
    expect(parseReportStationRejects({ ...stored, rejectedQty: stored.rejectedQty })).toEqual([
      { station: 'QP1 · ST-12', qty: '2' },
      { station: 'QP2 · St-26', qty: '3' }
    ])
  })

  it('compares the limit to the total or to the highest station', () => {
    const row = reportRejectsPayload([
      { station: 'QP1 · ST-12', qty: '2' },
      { station: 'QP2 · St-26', qty: '6' }
    ])
    expect(followUpRejectedMeasure(row, 'total')).toBe(8)
    expect(followUpRejectedMeasure(row, 'station')).toBe(6)
  })
})
