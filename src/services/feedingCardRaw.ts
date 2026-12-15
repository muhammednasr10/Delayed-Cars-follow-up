import type { BomIplFeedingCard } from '../Utils/iplBomLogistics'
import { client } from './bomCrudService'

const SHELF_RAW_KEYS = ['shelf', 'shelf_no', 'shelf_number', 'رقم_الرف', 'رقم الرف', 'bin', 'rack_shelf']
const LAUNCH_POINT_RAW_KEYS = [
  'launch_point',
  'start_point',
  'نقطة_الإنطلاق',
  'نقطة الإنطلاق',
  'نقطة_الانطلاق',
  'نقطة الانطلاق'
]
const LINE_CAPACITY_RAW_KEYS = [
  'rack_qty',
  'rack qty',
  'line_capacity',
  'سعة_الخط',
  'سعة الخط',
  'سعة_الراك',
  'سعة الراك',
  'rack_capacity'
]

function writeRawKeys(raw: Record<string, string>, keys: string[], value: string) {
  for (const key of keys) delete raw[key]
  const trimmed = value.trim()
  if (trimmed) raw[keys[0]] = trimmed
}

function writeOwnKey(raw: Record<string, string>, key: string, value: string) {
  const trimmed = value.trim()
  if (trimmed) raw[key] = trimmed
  else delete raw[key]
}

type CardTextField = {
  [K in keyof BomIplFeedingCard]: BomIplFeedingCard[K] extends string ? K : never
}[keyof BomIplFeedingCard]

const CARD_COLUMN_RAW: Array<[CardTextField, string]> = [
  ['part_direction', 'part_direction'],
  ['packing', 'packing'],
  ['feeding_method', 'feeding_method'],
  ['carton_qty', 'carton_qty'],
  ['carton_weight', 'carton_weight'],
  ['part_weight', 'part_weight'],
  ['part_length', 'part_length'],
  ['part_width', 'part_width'],
  ['part_height', 'part_height'],
  ['part_volume', 'part_volume'],
  ['rack_code', 'rack_code']
]

/** Shelf, line capacity, and launch point live in bom_items.raw_data. */
export async function mergeFeedingCardRaw(ids: string[], card: BomIplFeedingCard) {
  if (ids.length === 0) return
  const { data, error } = await client().from('bom_items').select('id, raw_data').in('id', ids)
  if (error) throw new Error(error.message)
  for (const row of data ?? []) {
    const raw = { ...((row.raw_data as Record<string, string> | null) ?? {}) }
    writeRawKeys(raw, SHELF_RAW_KEYS, card.shelf_no)
    writeRawKeys(raw, LINE_CAPACITY_RAW_KEYS, card.line_capacity_parts)
    writeRawKeys(raw, LAUNCH_POINT_RAW_KEYS, card.launch_point)
    writeOwnKey(raw, 'packing_length', card.packing_length)
    writeOwnKey(raw, 'packing_width', card.packing_width)
    writeOwnKey(raw, 'packing_height', card.packing_height)
    writeOwnKey(raw, 'packing_volume', card.packing_volume)
    for (const [field, key] of CARD_COLUMN_RAW) writeOwnKey(raw, key, card[field])
    const { error: updateError } = await client().from('bom_items').update({ raw_data: raw }).eq('id', row.id)
    if (updateError) throw new Error(updateError.message)
  }
}
