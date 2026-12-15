import { useEffect, useRef, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppPeriod } from '../../Context/AppPeriodContext'
import { useLang } from '../../i18n/LanguageContext'
import { formatPeriodDay } from '../../Utils/appPeriod'

export function HeaderPeriodControl() {
  const { t, lang } = useLang()
  const period = useAppPeriod()
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(period.from)
  const [to, setTo] = useState(period.to)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setFrom(period.from)
    setTo(period.to)
  }, [open, period.from, period.to])

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  const locale = lang === 'ar' ? 'ar-EG' : 'en-US'
  const monthLabel = new Date(period.year, period.month - 1, 1).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric'
  })
  const label =
    period.mode === 'range' ? `${formatPeriodDay(period.from)} – ${formatPeriodDay(period.to)}` : monthLabel

  return (
    <div ref={rootRef} className="relative flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-700 bg-slate-900 p-0.5">
      <button
        type="button"
        onClick={() => period.shiftMonth(-1)}
        className="touch-target rounded-lg p-2 text-slate-200 hover:bg-slate-800"
        title={t('period.prevMonth')}
        aria-label={t('period.prevMonth')}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
      <span
        title={label}
        className="max-w-[6.5rem] truncate px-1 text-center text-[11px] font-black leading-tight text-white sm:max-w-none sm:min-w-[8.5rem] sm:text-xs"
      >
        {label}
      </span>
      <button
        type="button"
        onClick={() => period.shiftMonth(1)}
        className="touch-target rounded-lg p-2 text-slate-200 hover:bg-slate-800"
        title={t('period.nextMonth')}
        aria-label={t('period.nextMonth')}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        className={`touch-target rounded-lg p-2 ${
          period.mode === 'range' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-200 hover:bg-slate-800'
        }`}
        title={t('period.pickRange')}
        aria-label={t('period.pickRange')}
        aria-expanded={open}
      >
        <CalendarRange className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute end-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-700 bg-slate-950 p-3 shadow-xl shadow-black/40">
          <p className="mb-2 text-xs font-black text-slate-300">{t('period.pickRange')}</p>
          <label className="mb-2 block text-[11px] font-bold text-slate-400">
            {t('period.from')}
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
              value={from}
              max={to || undefined}
              onChange={event => setFrom(event.target.value)}
            />
          </label>
          <label className="mb-3 block text-[11px] font-bold text-slate-400">
            {t('period.to')}
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
              value={to}
              min={from || undefined}
              onChange={event => setTo(event.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                period.setRange(from, to)
                setOpen(false)
              }}
              className="flex-1 rounded-lg bg-cyan-500 px-2 py-1.5 text-xs font-black text-slate-950 hover:bg-cyan-400"
            >
              {t('period.apply')}
            </button>
            <button
              type="button"
              onClick={() => {
                period.resetToCurrentMonth()
                setOpen(false)
              }}
              className="flex-1 rounded-lg border border-slate-600 px-2 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              {t('period.currentMonth')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
