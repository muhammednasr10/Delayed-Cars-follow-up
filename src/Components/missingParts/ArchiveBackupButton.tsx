import { useState, type RefObject } from 'react'
import { HardDriveDownload } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import { exportTableToExcel, extractTableData, type TableExportSummary } from '../../Utils/tableExport'
import { Modal } from '../Modal'

type Props = {
  containerRef: RefObject<HTMLElement | null>
  filename: string
  title?: string
  summary?: TableExportSummary
  lineCount: number
  vehicleCount: number
  canRemove: boolean
  onRemove: (ids: string[]) => Promise<void>
  recordIds: string[]
}

export function ArchiveBackupButton({
  containerRef,
  filename,
  title,
  summary,
  lineCount,
  vehicleCount,
  canRemove,
  onRemove,
  recordIds
}: Props) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [ids, setIds] = useState<string[]>([])
  const [busy, setBusy] = useState<'copy' | 'remove' | null>(null)
  const [error, setError] = useState('')

  function downloadCopy() {
    const table = containerRef.current?.querySelector('table')
    if (!table) throw new Error(t('mp.backup.exportEmpty'))
    const data = extractTableData(table)
    if (data.rows.length === 0) throw new Error(t('mp.backup.exportEmpty'))
    exportTableToExcel(summary ? { ...data, summary } : data, filename, title ?? filename)
  }

  function ask() {
    setIds(recordIds)
    setError('')
    setOpen(true)
  }

  async function copyOnly() {
    setBusy('copy')
    setError('')
    try {
      downloadCopy()
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'))
    } finally {
      setBusy(null)
    }
  }

  async function copyAndRemove() {
    if (!canRemove) return
    setBusy('remove')
    setError('')
    try {
      downloadCopy()
      await onRemove(ids)
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'))
    } finally {
      setBusy(null)
    }
  }

  const locked = busy !== null

  return (
    <>
      <button
        type="button"
        onClick={ask}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-500/20"
        title={t('mp.backup.action')}
        aria-label={t('mp.backup.action')}
      >
        <HardDriveDownload className="h-4 w-4" />
        {t('mp.backup.action')}
      </button>
      <Modal
        open={open}
        title={t('mp.backup.title')}
        subtitle={t('mp.backup.question')}
        onClose={() => {
          if (!locked) setOpen(false)
        }}
        icon={<HardDriveDownload className="h-5 w-5 text-amber-200" />}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={locked}
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => void copyOnly()}
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-black text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
            >
              {busy === 'copy' ? t('mp.backup.busyCopy') : t('mp.backup.copyOnly')}
            </button>
            <button
              type="button"
              disabled={locked || !canRemove}
              onClick={() => void copyAndRemove()}
              title={canRemove ? t('mp.backup.copyAndRemove') : t('mp.backup.removeDenied')}
              className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === 'remove' ? t('mp.backup.busyRemove') : t('mp.backup.copyAndRemove')}
            </button>
          </div>
        }
      >
        <p className="text-sm text-slate-300">{t('mp.backup.detail', { vehicles: vehicleCount, lines: lineCount })}</p>
        {!canRemove && <p className="mt-2 text-xs font-bold text-amber-200">{t('mp.backup.removeDenied')}</p>}
        {error && <p className="mt-3 text-sm font-bold text-red-300">{error}</p>}
      </Modal>
    </>
  )
}
