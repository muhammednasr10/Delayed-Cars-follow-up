import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'

export type FilterMultiSelectOption = {
  value: string
  label: string
  count?: number
}

export function FilterOptionCount({ count }: { count: number }) {
  return (
    <span className="inline-flex min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-black leading-none text-cyan-200 ring-1 ring-cyan-400/30">
      {count}
    </span>
  )
}

type Props = {
  options: FilterMultiSelectOption[]
  value: string[]
  onChange: (next: string[]) => void
  allLabel: string
  selectedCountLabel: (n: number) => string
  clearLabel: string
  /** ضع التشيك بوكس ملاصقًا لبادج العدد بدل بداية الصف. */
  checkboxBesideCount?: boolean
  searchPlaceholder?: string
}

function OptionCheck({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        checked ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-600'
      }`}
    >
      {checked && <Check className="h-3 w-3" />}
    </span>
  )
}

export function FilterMultiSelect({
  options,
  value,
  onChange,
  allLabel,
  selectedCountLabel,
  clearLabel,
  checkboxBesideCount = false,
  searchPlaceholder
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const selectedSet = useMemo(() => new Set(value), [value])
  const visibleOptions = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return options
    return options.filter(option => option.label.toLowerCase().includes(term))
  }, [options, query])

  const triggerLabel = useMemo(() => {
    if (value.length === 0) return allLabel
    if (value.length === 1) {
      return options.find(o => o.value === value[0])?.label ?? value[0]
    }
    return selectedCountLabel(value.length)
  }, [allLabel, options, selectedCountLabel, value])

  function toggle(optionValue: string) {
    if (selectedSet.has(optionValue)) onChange(value.filter(v => v !== optionValue))
    else onChange([...value, optionValue])
  }

  function clear() {
    onChange([])
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => {
          setOpen(current => !current)
          setQuery('')
        }}
        className={`input-dark flex w-full items-center justify-between gap-2 text-start ${
          value.length > 0 ? 'border-cyan-500/40 text-cyan-100' : ''
        }`}
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1 truncate">{triggerLabel}</span>
        <span className="flex shrink-0 items-center gap-1">
          {value.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white"
              title={clearLabel}
              onClick={e => {
                e.stopPropagation()
                clear()
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  e.stopPropagation()
                  clear()
                }
              }}
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="absolute z-40 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-xl">
          {searchPlaceholder && (
            <div className="sticky top-0 bg-slate-900 px-2 pb-1">
              <input
                className="input-dark w-full py-1.5 text-sm"
                value={query}
                placeholder={searchPlaceholder}
                onChange={event => setQuery(event.target.value)}
                onMouseDown={event => event.stopPropagation()}
              />
            </div>
          )}
          <button
            type="button"
            className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-slate-800 ${
              value.length === 0 ? 'font-black text-cyan-200' : 'text-slate-300'
            }`}
            onMouseDown={e => e.preventDefault()}
            onClick={() => {
              clear()
              setOpen(false)
            }}
          >
            {!checkboxBesideCount && <OptionCheck checked={value.length === 0} />}
            <span className="min-w-0 flex-1 truncate">{allLabel}</span>
            {checkboxBesideCount && <OptionCheck checked={value.length === 0} />}
          </button>
          {visibleOptions.map(opt => {
            const checked = selectedSet.has(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-slate-800 ${
                  checked ? 'text-cyan-100' : 'text-slate-300'
                }`}
                onMouseDown={e => e.preventDefault()}
                onClick={() => toggle(opt.value)}
              >
                {!checkboxBesideCount && <OptionCheck checked={checked} />}
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                {checkboxBesideCount ? (
                  <span className="flex shrink-0 items-center gap-2">
                    {opt.count != null && <FilterOptionCount count={opt.count} />}
                    <OptionCheck checked={checked} />
                  </span>
                ) : (
                  opt.count != null && <FilterOptionCount count={opt.count} />
                )}
              </button>
            )
          })}
          {visibleOptions.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">—</p>}
        </div>
      )}
    </div>
  )
}

type CountSelectProps = {
  options: FilterMultiSelectOption[]
  value: string
  onChange: (next: string) => void
  allLabel: string
  ariaLabel: string
}

export function FilterCountSelect({ options, value, onChange, allLabel, ariaLabel }: CountSelectProps) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const selected = options.find(option => option.value === value) ?? null

  useEffect(() => {
    function onDocClick(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  function choose(next: string) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        className={`input-dark flex w-full items-center justify-between gap-2 text-start ${
          value ? 'border-cyan-500/40 text-cyan-100' : ''
        }`}
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? allLabel}</span>
        <span className="flex shrink-0 items-center gap-1">
          {selected?.count != null && <FilterOptionCount count={selected.count} />}
          <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {open && (
        <div className="absolute z-40 mt-1 max-h-56 w-full min-w-[12rem] overflow-auto rounded-xl border border-slate-700 bg-slate-900 py-1 shadow-xl">
          <button
            type="button"
            className={`flex w-full items-center px-3 py-2 text-start text-sm hover:bg-slate-800 ${
              value ? 'text-slate-300' : 'font-black text-cyan-200'
            }`}
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose('')}
          >
            {allLabel}
          </button>
          {options.map(option => {
            const active = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                className={`flex w-full items-center gap-2 px-3 py-2 text-start text-sm hover:bg-slate-800 ${
                  active ? 'font-bold text-cyan-100' : 'text-slate-200'
                }`}
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(option.value)}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.count != null && <FilterOptionCount count={option.count} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
