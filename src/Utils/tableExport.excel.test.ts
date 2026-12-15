import { describe, expect, it } from 'vitest'
import {
  excelSharedStringsXml,
  excelStylesXml,
  excelTableBlocks,
  excelWorksheetXml,
  type ExcelSheet
} from './tableExport'

describe('excel worksheet layout', () => {
  const sheet: ExcelSheet = {
    name: 'النواقص الجديدة',
    rows: [
      ['الموديل', 'رقم الشاسيه', 'السبب'],
      ['T4-PRO C', '2710', 'بدون لوكر ابواب']
    ]
  }

  it('treats the first row of each block as a table', () => {
    expect(excelTableBlocks([['عنوان'], ['صف'], [], ['عنوان تاني'], [1]])).toEqual([
      { start: 0, end: 1, width: 1 },
      { start: 3, end: 4, width: 1 }
    ])
  })

  it('centers values, draws borders, and bolds the header', () => {
    const xml = excelWorksheetXml(sheet)
    const styles = excelStylesXml()
    expect(xml).toContain('s="2"')
    expect(xml).toContain('s="1"')
    expect(xml).not.toContain('s="0"')
    expect(xml).toContain('t="s"')
    expect(xml).toContain('customWidth="1"')
    expect(xml).toContain('rightToLeft="1"')
    expect(styles).toContain('horizontal="center"')
    expect(styles).toContain('style="thin"')
    expect(styles).toContain('<b/>')
  })

  it('keeps multi-line reason cells as separate lines with taller rows', () => {
    const multi: ExcelSheet = {
      name: 'نواقص',
      rows: [
        ['رقم الشاسيه', 'السبب'],
        ['6814', 'بدون بركت ماسورة التكييف\nبدون بلية شداد سير تكييف']
      ]
    }
    const strings = new Map<string, number>()
    const xml = excelWorksheetXml(multi, strings)
    const shared = excelSharedStringsXml(strings)
    expect(xml).toContain('ht="36"')
    expect(shared).toContain('xml:space="preserve"')
    expect(shared).toContain('بدون بركت ماسورة التكييف\nبدون بلية شداد سير تكييف')
  })

  it('writes a vertical merge and keeps the chassis value on the first cell only', () => {
    const merged: ExcelSheet = {
      name: 'سيارات مستكملة',
      rows: [
        ['رقم الشاسيه', 'السبب'],
        ['3133', 'بدون اقصام امامي'],
        ['3133', 'بدون اقصام خلفي']
      ],
      merges: [{ r1: 1, c1: 0, r2: 2, c2: 0 }]
    }
    const xml = excelWorksheetXml(merged)
    expect(xml).toContain('<mergeCell ref="A2:A3"/>')
    expect(xml).toContain('<c r="A3" s="1"/>')
    expect(xml).not.toContain('<c r="A3" t="s"')
  })
})
