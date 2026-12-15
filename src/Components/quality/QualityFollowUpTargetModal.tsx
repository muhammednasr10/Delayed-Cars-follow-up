import { useEffect, useState } from 'react'
import { Settings2 } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Field, inputCls } from '../FormField'
import { Modal } from '../Modal'

type Props = {
  open: boolean
  target: number | null
  rejectedLimit: number | null
  defectTypes: string[]
  onClose: () => void
  onSave: (target: number | null, rejectedLimit: number | null, defectTypes: string[]) => void
}

function positiveNumber(value: string): number | null {
  const parsed = Math.floor(Number(value))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

export function QualityFollowUpTargetModal({ open, target, rejectedLimit, defectTypes, onClose, onSave }: Props) {
  const { t } = useLang()
  const [value, setValue] = useState('')
  const [rejected, setRejected] = useState('')
  const [types, setTypes] = useState<string[]>([])
  const [typeDraft, setTypeDraft] = useState('')

  useEffect(() => {
    if (!open) return
    setValue(target == null ? '' : String(target))
    setRejected(rejectedLimit == null ? '' : String(rejectedLimit))
    setTypes(defectTypes)
    setTypeDraft('')
  }, [open, target, rejectedLimit, defectTypes])

  function addType() {
    const next = typeDraft.trim()
    if (!next || types.includes(next)) return
    setTypes(current => [...current, next])
    setTypeDraft('')
  }

  function save() {
    onSave(positiveNumber(value), positiveNumber(rejected), types)
    onClose()
  }

  return (
    <Modal
      open={open}
      title={t('qualityNotes.followUp.settingsTitle')}
      subtitle={t('qualityNotes.followUp.settingsHint')}
      icon={<Settings2 className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={save} className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950">
            {t('common.save')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <Field label={t('qualityNotes.followUp.targetTitle')}>
          <input
            type="number"
            min={1}
            className={inputCls()}
            value={value}
            onChange={event => setValue(event.target.value)}
          />
        </Field>
        <p className="-mt-1 text-xs text-slate-400">{t('qualityNotes.followUp.targetHint')}</p>
        <Field label={t('qualityNotes.followUp.rejectedLimit')}>
          <input
            type="number"
            min={1}
            className={inputCls()}
            value={rejected}
            onChange={event => setRejected(event.target.value)}
          />
        </Field>
        <p className="text-xs text-slate-400">{t('qualityNotes.followUp.rejectedHint')}</p>
        <Field label={t('qualityNotes.followUp.defectTypes')}>
          <div className="flex gap-2">
            <input
              className={inputCls()}
              value={typeDraft}
              placeholder={t('qualityNotes.followUp.defectTypeAdd')}
              onChange={event => setTypeDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                addType()
              }}
            />
            <button type="button" onClick={addType} className="shrink-0 rounded-xl bg-slate-800 px-3 py-2 text-sm font-black text-slate-100">
              {t('common.add')}
            </button>
          </div>
          {types.length > 0 && (
            <div className="mt-2 max-h-36 space-y-1 overflow-auto">
              {types.map(type => (
                <div key={type} className="flex items-center justify-between gap-2 rounded-lg bg-slate-800 px-2 py-1.5 text-sm text-slate-100">
                  <span className="font-bold">{type}</span>
                  <button
                    type="button"
                    onClick={() => setTypes(current => current.filter(item => item !== type))}
                    className="rounded-md px-2 text-slate-400 hover:bg-slate-700 hover:text-slate-100"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </Field>
      </div>
    </Modal>
  )
}
