import { Plus, X } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { Field, inputCls } from '../FormField'
import type { QualityNoteFormState } from './qualityNoteFormState'

type Props = {
  form: QualityNoteFormState
  onChange: (next: QualityNoteFormState) => void
}

export function QualityNoteVinFields({ form, onChange }: Props) {
  const { t } = useLang()
  return (
    <>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-300">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500"
          checked={form.specifyVins}
          onChange={event =>
            onChange({
              ...form,
              specifyVins: event.target.checked,
              vins: event.target.checked ? (form.vins.length > 0 ? form.vins : ['']) : []
            })
          }
        />
        {t('qualityNotes.specifyVins')}
      </label>
      {form.specifyVins && (
        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-400">{t('qualityNotes.vinsListHint')}</p>
            <button
              type="button"
              onClick={() => onChange({ ...form, vins: [...form.vins, ''] })}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs font-bold text-cyan-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('qualityNotes.addVin')}
            </button>
          </div>
          {form.vins.map((vin, index) => (
            <div key={index} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Field label={t('qualityNotes.vinN', { n: index + 1 })}>
                  <input
                    className={inputCls()}
                    value={vin}
                    placeholder={t('qualityNotes.vinPlaceholder')}
                    onChange={event => {
                      const vins = [...form.vins]
                      vins[index] = event.target.value
                      onChange({ ...form, vins })
                    }}
                  />
                </Field>
              </div>
              {form.vins.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange({ ...form, vins: form.vins.filter((_, item) => item !== index) })}
                  className="mb-1 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-red-300"
                  title={t('common.delete')}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
