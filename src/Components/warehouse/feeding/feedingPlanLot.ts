export type FeedingLotSource = {
  qtyPerVehicle: number
  cartonQty: string
  weight: string
  rackQty: string
}

export type FeedingLotFigures = {
  cartons: string
  weight: string
  lineCartons: string
}

function positiveNumber(value: string | number | null | undefined): number {
  const n = Number(
    String(value ?? '')
      .replace(/,/g, '')
      .trim()
  )
  return Number.isFinite(n) && n > 0 ? n : 0
}

function formatQty(n: number): string {
  if (!(n > 0)) return '—'
  const rounded = Math.round(n * 100) / 100
  return String(rounded)
}

/** كراتين اللوط ووزنه وسعة الخط من كمية السيارة وحجم اللوط. */
export function feedingLotFigures(row: FeedingLotSource, lotSize: number): FeedingLotFigures {
  const parts = row.qtyPerVehicle * Math.max(1, lotSize)
  const carton = positiveNumber(row.cartonQty)
  const weight = positiveNumber(row.weight)
  const rack = positiveNumber(row.rackQty)
  return {
    cartons: carton > 0 ? formatQty(Math.ceil(parts / carton)) : '—',
    weight: weight > 0 ? formatQty(weight * parts) : '—',
    lineCartons: rack > 0 && carton > 0 ? formatQty(rack / carton) : '—'
  }
}
