import { Plus } from 'lucide-react'
import { inputCls } from '../../FormField'

type Option = { value: string; label: string }

type Props = {
  label: string
  value: string
  placeholder: string
  options: Option[]
  disabled: boolean
  canAdd: boolean
  adding: boolean
  draft: string
  addTitle: string
  addPlaceholder: string
  addLabel: string
  onChange: (value: string) => void
  onToggle: () => void
  onDraft: (value: string) => void
  onCommit: () => void
}

export function IplFeedingChoiceField({
  label,
  value,
  placeholder,
  options,
  disabled,
  canAdd,
  adding,
  draft,
  addTitle,
  addPlaceholder,
  addLabel,
  onChange,
  onToggle,
  onDraft,
  onCommit
}: Props) {
  return (
    <div>
      <label className="mb-0.5 block text-[10px] font-bold text-slate-500">{label}</label>
      <div className="flex gap-1">
        <select
          className={`${inputCls()} min-w-0 flex-1 py-1 text-xs`}
          value={value}
          disabled={disabled}
          onChange={event => onChange(event.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {canAdd && (
          <button
            type="button"
            title={addTitle}
            onClick={onToggle}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
      {adding && canAdd && (
        <div className="mt-1 flex gap-1">
          <input
            className={`${inputCls()} min-w-0 flex-1 py-1 text-xs`}
            value={draft}
            placeholder={addPlaceholder}
            onChange={event => onDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onCommit()
              }
            }}
          />
          <button
            type="button"
            onClick={onCommit}
            className="rounded-lg bg-cyan-500 px-2 text-[10px] font-black text-slate-950"
          >
            {addLabel}
          </button>
        </div>
      )}
    </div>
  )
}
