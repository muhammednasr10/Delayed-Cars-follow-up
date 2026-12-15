import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { JobRole } from '../../Types/enums'
import { JOB_ROLES } from '../../Types/enums'

type Props = {
  total: number
  byRole: Record<JobRole, number>
  labelFor: (role: JobRole) => string
}

export function RegisteredHeadcountBreakdown({ total, byRole, labelFor }: Props) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ top: number; left: number } | null>(null)
  const roles = JOB_ROLES.filter(role => byRole[role] > 0)

  useEffect(() => {
    if (!open) return
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      setBox({ top: rect.bottom + 6, left: rect.left + rect.width / 2 })
    }
    place()
    function onDoc(event: MouseEvent) {
      const target = event.target as Node
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (total <= 0 || roles.length === 0) {
    return <span className="tabular-nums text-slate-400">{total}</span>
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(current => !current)}
        className="tabular-nums font-bold text-cyan-200 underline decoration-dotted underline-offset-4 hover:text-cyan-100"
        aria-expanded={open}
      >
        {total}
      </button>
      {open &&
        box &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed z-50 w-52 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl"
            style={{ top: box.top, left: box.left }}
          >
            <ul className="space-y-0.5">
              {roles.map(role => (
                <li key={role} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs">
                  <span className="font-bold text-slate-200">{labelFor(role)}</span>
                  <span className="tabular-nums font-black text-cyan-200">{byRole[role]}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )}
    </>
  )
}
