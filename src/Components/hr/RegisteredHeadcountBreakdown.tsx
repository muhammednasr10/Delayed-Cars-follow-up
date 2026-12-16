import { useState } from 'react'
import { Users } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import type { JobRole } from '../../Types/enums'
import { JOB_ROLES } from '../../Types/enums'
import { Modal } from '../Modal'

type Props = {
  title: string
  total: number
  byRole: Record<JobRole, number>
  labelFor: (role: JobRole) => string
}

export function RegisteredHeadcountBreakdown({ title, total, byRole, labelFor }: Props) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const roles = JOB_ROLES.filter(role => byRole[role] > 0)

  if (total <= 0 || roles.length === 0) {
    return <span className="tabular-nums text-slate-400">{total}</span>
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tabular-nums font-bold text-cyan-200 underline decoration-dotted underline-offset-4 hover:text-cyan-100"
        aria-expanded={open}
      >
        {total}
      </button>
      <Modal
        open={open}
        title={title}
        subtitle={t('org.headcount.registered')}
        icon={<Users className="h-5 w-5" />}
        onClose={() => setOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <ul className="space-y-1">
          {roles.map(role => (
            <li key={role} className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/60 px-3 py-2 text-sm">
              <span className="font-bold text-slate-200">{labelFor(role)}</span>
              <span className="tabular-nums font-black text-cyan-200">{byRole[role]}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
