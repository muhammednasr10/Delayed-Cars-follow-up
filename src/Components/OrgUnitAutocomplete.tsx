import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, X } from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'
import { inputCls } from './FormField'
import type { FactoryOrgUnit } from '../Types/factoryOrg'
import { orgPathFromLeaf, orgPathLabel } from '../Utils/employeeOrgPicker'

type Props = {
  units: FactoryOrgUnit[]
  value: string
  onChange: (unitId: string, label: string) => void
  placeholder?: string
  activeOnly?: boolean
}

type DropdownRect = { top: number; left: number; width: number }

function unitLabel(unit: FactoryOrgUnit, units: FactoryOrgUnit[]): string {
  return orgPathLabel(orgPathFromLeaf(unit.id, units), units) || unit.name
}

function fold(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function OrgUnitAutocomplete({
  units,
  value,
  onChange,
  placeholder,
  activeOnly = true
}: Props) {
  const { t } = useLang()
  const pool = useMemo(
    () => (activeOnly ? units.filter(u => u.isActive) : units),
    [units, activeOnly]
  )
  const selected = useMemo(() => pool.find(u => u.id === value) ?? null, [pool, value])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState<DropdownRect | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  function updateRect() {
    const el = inputRef.current
    if (!el) return
    const box = el.getBoundingClientRect()
    setRect({ top: box.bottom + 4, left: box.left, width: box.width })
  }

  useEffect(() => {
    setQuery(selected ? unitLabel(selected, units) : '')
  }, [selected, units])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node
      if (boxRef.current?.contains(target) || listRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  useEffect(() => {
    if (!open) return
    updateRect()
    function onReposition() {
      updateRect()
    }
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [open])

  const matches = useMemo(() => {
    const q = fold(query)
    if (!q) return pool.slice(0, 40)
    return pool
      .filter(unit => {
        const label = fold(unitLabel(unit, units))
        return label.includes(q) || fold(unit.name).includes(q)
      })
      .slice(0, 40)
  }, [pool, query, units])

  function pick(unit: FactoryOrgUnit) {
    const label = unitLabel(unit, units)
    onChange(unit.id, label)
    setQuery(label)
    setOpen(false)
  }

  function clear() {
    onChange('', '')
    setQuery('')
    setOpen(false)
    inputRef.current?.focus()
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          ref={inputRef}
          className={`${inputCls()} pe-10 ps-9`}
          value={query}
          placeholder={placeholder ?? t('internalQuality.workshopSearchPh')}
          onChange={e => {
            setQuery(e.target.value)
            setOpen(true)
            if (value) onChange('', '')
          }}
          onFocus={() => {
            setOpen(true)
            updateRect()
          }}
          autoComplete="off"
        />
        {(query || value) && (
          <button
            type="button"
            onClick={clear}
            className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            aria-label={t('internalQuality.clearWorkshop')}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open &&
        rect &&
        createPortal(
          <ul
            ref={listRef}
            className="z-[300] max-h-56 overflow-y-auto rounded-xl border border-slate-600 bg-slate-900 py-1 shadow-2xl"
            style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width }}
          >
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500">{t('internalQuality.workshopSearchEmpty')}</li>
            ) : (
              matches.map(unit => (
                <li key={unit.id}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-start text-sm text-slate-100 hover:bg-slate-800"
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => pick(unit)}
                  >
                    <span className="block font-bold">{unit.name}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">{unitLabel(unit, units)}</span>
                  </button>
                </li>
              ))
            )}
          </ul>,
          document.body
        )}
    </div>
  )
}
