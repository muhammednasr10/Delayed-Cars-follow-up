import { Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { Modal } from '../Modal'
import { BomIplLogisticsPanel } from './BomIplLogisticsPanel'
import { emptyIplFeedingCard, withDerivedFeedingFields, type BomIplFeedingCard } from '../../Utils/iplBomLogistics'

type FeedingSuggestion = {
  modelName: string
  card: BomIplFeedingCard
}

type Props = {
  open: boolean
  modelName: string
  value?: BomIplFeedingCard
  qtyPerVehicle?: number
  suggestion?: FeedingSuggestion | null
  onClose: () => void
  onApply: (card: BomIplFeedingCard) => void | Promise<void>
}

export function BomModelFeedingModal({
  open,
  modelName,
  value,
  qtyPerVehicle,
  suggestion,
  onClose,
  onApply
}: Props) {
  const { t } = useLang()
  const [draft, setDraft] = useState<BomIplFeedingCard>(() => value ?? emptyIplFeedingCard())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setDraft({ ...emptyIplFeedingCard(), ...(value ?? {}) })
    setError('')
    setSaving(false)
    // Reload only when the dialog opens for a model. `value` updates after a successful save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, modelName])

  async function save() {
    setSaving(true)
    setError('')
    try {
      await onApply(withDerivedFeedingFields(draft))
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={t('bom.iplLogistics.modalTitle')}
      subtitle={modelName}
      icon={<Package className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-slate-200"
            onClick={onClose}
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950 disabled:opacity-50"
            onClick={() => void save()}
          >
            {saving ? t('common.saving') : t('common.save')}
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {suggestion && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2">
          <p className="text-xs font-bold text-cyan-100">
            {t('bom.iplLogistics.copyFeeding', { model: suggestion.modelName })}
          </p>
          <button
            type="button"
            className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-black text-slate-950"
            onClick={() => setDraft({ ...emptyIplFeedingCard(), ...suggestion.card })}
          >
            {t('bom.iplLogistics.copyFeedingAction')}
          </button>
        </div>
      )}
      <BomIplLogisticsPanel canUpdate hideSave value={draft} qtyPerVehicle={qtyPerVehicle} onChange={setDraft} />
    </Modal>
  )
}
