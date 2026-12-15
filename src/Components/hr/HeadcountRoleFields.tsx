import { inputCls } from '../FormField'
import type { JobRole } from '../../Types/enums'
import { JOB_ROLES } from '../../Types/enums'
import { headcountRoleKey } from '../../Utils/attendanceHeadcount'

type Props = {
  unitId: string
  draft: Record<string, string>
  disabled: boolean
  bubble: boolean
  labelFor: (role: JobRole) => string
  placeholder: string
  onChange: (unitId: string, role: JobRole, value: string, bubble: boolean) => void
  onBlur: () => void
}

export function HeadcountRoleFields({ unitId, draft, disabled, bubble, labelFor, placeholder, onChange, onBlur }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {JOB_ROLES.map(role => (
        <label key={role} className="block space-y-1">
          <span className="text-[11px] font-bold text-slate-400">{labelFor(role)}</span>
          <input
            className={`${inputCls()} !h-8 !min-h-0 !rounded-lg !px-2 !py-1 text-center text-sm`}
            inputMode="numeric"
            dir="ltr"
            placeholder={placeholder}
            value={draft[headcountRoleKey(unitId, role)] ?? ''}
            disabled={disabled}
            onChange={event => onChange(unitId, role, event.target.value.replace(/[^\d]/g, ''), bubble)}
            onBlur={onBlur}
          />
        </label>
      ))}
    </div>
  )
}
