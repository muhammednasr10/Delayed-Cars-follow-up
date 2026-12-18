export function oeePercentTone(ratio: number | null): 'emerald' | 'amber' | 'rose' | 'slate' {
  if (ratio == null) return 'slate'
  if (ratio >= 0.85) return 'emerald'
  if (ratio >= 0.65) return 'amber'
  return 'rose'
}

export function oeePercentClass(ratio: number | null): string {
  const tone = oeePercentTone(ratio)
  if (tone === 'emerald') return 'font-black text-emerald-300'
  if (tone === 'amber') return 'font-black text-amber-300'
  if (tone === 'rose') return 'font-black text-rose-300'
  return 'text-slate-400'
}
