import { useCallback, useEffect, useState } from 'react'
import { Boxes, LayoutGrid } from 'lucide-react'
import { useLang } from '../../../i18n/LanguageContext'
import { Modal } from '../../Modal'
import { ConfirmDialog } from '../../ConfirmDialog'
import { inputCls } from '../../FormField'
import {
  createWarehouseRack,
  deleteWarehouseRack,
  getWarehouseRacks,
  updateWarehouseRack
} from '../../../services/warehouseEquipmentService'
import { countFeedingPartsByRack, type RackFeedingUsage } from '../../../services/iplFeedingPartsService'
import type { Warehouse, WarehouseEquipmentStatus, WarehouseRack } from '../../../Types/warehouse'
import type { Station } from '../../../Types/settings'
import { EQUIPMENT_STATUSES, equipmentTd, equipmentTh, parseOptionalNumber } from './equipmentUi'
import { useEquipmentListState } from './useEquipmentListState'
import { WarehouseEquipmentSectionHeader } from './WarehouseEquipmentSectionHeader'
import { WarehouseEquipmentListCard } from './WarehouseEquipmentListCard'
import { WarehouseEquipmentRowActions } from './WarehouseEquipmentRowActions'
import { WarehouseEquipmentModalFooter } from './WarehouseEquipmentFormFields'

const rackTh = `${equipmentTh} !text-center`
const rackTd = `${equipmentTd} text-center`

type Props = {
  warehouses: Warehouse[]
  stations: Station[]
  canManage: boolean
  notify: (msg: string, isError?: boolean) => void
}

type FormState = {
  warehouseId: string
  stationId: string
  code: string
  name: string
  capacity: string
  lengthMm: string
  widthMm: string
  heightMm: string
  direction: string
  status: WarehouseEquipmentStatus
  notes: string
}

const emptyForm = (): FormState => ({
  warehouseId: '',
  stationId: '',
  code: '',
  name: '',
  capacity: '',
  lengthMm: '',
  widthMm: '',
  heightMm: '',
  direction: '',
  status: 'active',
  notes: ''
})

function formatVolumeM3(value: number): string {
  if (!(value > 0)) return '0'
  if (value < 0.0001) return value.toPrecision(3)
  return value.toFixed(4).replace(/\.?0+$/, '') || '0'
}

function filterRack(row: WarehouseRack, q: string) {
  return (
    row.code.toLowerCase().includes(q) ||
    (row.name ?? '').toLowerCase().includes(q) ||
    (row.stationNumber ?? '').toLowerCase().includes(q)
  )
}

export function WarehouseRacksTab({ stations, canManage, notify }: Props) {
  const { t } = useLang()
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)

  const loadRows = useCallback(() => getWarehouseRacks(), [])
  const { loading, search, setSearch, filtered, busy, setBusy, deleteId, setDeleteId, load, runDelete } =
    useEquipmentListState({ loadRows, filterRow: filterRack, notify })
  const [partUsage, setPartUsage] = useState<Record<string, RackFeedingUsage>>({})
  const [usageRack, setUsageRack] = useState<WarehouseRack | null>(null)

  const reloadPartCounts = useCallback(async () => {
    try {
      setPartUsage(await countFeedingPartsByRack())
    } catch {
      setPartUsage({})
    }
  }, [])

  useEffect(() => {
    void reloadPartCounts()
  }, [reloadPartCounts])

  function patchForm(patch: Partial<FormState>) {
    setForm(f => ({ ...f, ...patch }))
  }

  function openCreate() {
    setEditId(null)
    setForm(emptyForm())
    setFormOpen(true)
  }

  function openEdit(row: WarehouseRack) {
    setEditId(row.id)
    setForm({
      warehouseId: row.warehouseId ?? '',
      stationId: row.stationId ?? '',
      code: row.code,
      name: row.name ?? '',
      capacity: row.capacity ?? '',
      lengthMm: row.lengthMm != null ? String(row.lengthMm) : '',
      widthMm: row.widthMm != null ? String(row.widthMm) : '',
      heightMm: row.heightMm != null ? String(row.heightMm) : '',
      direction: row.direction ?? '',
      status: row.status,
      notes: row.notes ?? ''
    })
    setFormOpen(true)
  }

  async function submit() {
    if (!form.code.trim()) {
      notify(t('warehouses.equipment.codeRequired'), true)
      return
    }
    setBusy(true)
    try {
      const payload = {
        warehouseId: null,
        stationId: form.stationId || null,
        code: form.code,
        name: null,
        capacity: form.capacity || null,
        lengthMm: parseOptionalNumber(form.lengthMm),
        widthMm: parseOptionalNumber(form.widthMm),
        heightMm: parseOptionalNumber(form.heightMm),
        direction: form.direction || null,
        status: form.status,
        notes: form.notes || null
      }
      if (editId) await updateWarehouseRack(editId, payload)
      else await createWarehouseRack(payload)
      notify(t(editId ? 'settings.updated' : 'settings.added'))
      setFormOpen(false)
      await Promise.all([load(), reloadPartCounts()])
    } catch (e) {
      notify(e instanceof Error ? e.message : t('common.error'), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <WarehouseEquipmentSectionHeader
        icon={LayoutGrid}
        toneClass="bg-emerald-500/15 text-emerald-300"
        title={t('warehouses.equipment.subTabs.racks')}
        hint={t('warehouses.equipment.racksHint')}
        canManage={canManage}
        onRefresh={() => void Promise.all([load(), reloadPartCounts()])}
        onAdd={openCreate}
        search={search}
        onSearch={setSearch}
        refreshLabel={t('common.refresh')}
        addLabel={t('common.add')}
        searchPlaceholder={t('common.search')}
      />

      <WarehouseEquipmentListCard
        loading={loading}
        isEmpty={filtered.length === 0}
        emptyTitle={t('warehouses.equipment.racksEmpty')}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-800">
                <th className={rackTh}>{t('warehouses.equipment.cols.code')}</th>
                <th className={rackTh}>{t('warehouses.feeding.station')}</th>
                <th className={rackTh}>{t('warehouses.equipment.cols.capacity')}</th>
                <th className={rackTh}>{t('warehouses.equipment.cols.partCount')}</th>
                <th className={rackTh}>{t('warehouses.equipment.cols.dimensions')}</th>
                <th className={rackTh}>{t('warehouses.equipment.cols.status')}</th>
                <th className={rackTh}>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(row => (
                <tr key={row.id} className="border-b border-slate-800/60 hover:bg-slate-900/40">
                  <td className={`${rackTd} font-mono text-cyan-200`} dir="ltr">
                    {row.code}
                  </td>
                  <td className={rackTd} dir="ltr">
                    {row.stationNumber ? `${row.stationNumber}${row.stationName ? ` — ${row.stationName}` : ''}` : '—'}
                  </td>
                  <td className={rackTd}>{row.capacity || '—'}</td>
                  <td className={`${rackTd} font-black text-cyan-100`}>
                    {partUsage[row.code.trim().toUpperCase()]?.partCount ?? 0}
                  </td>
                  <td className={rackTd} dir="ltr">
                    {row.lengthMm || row.widthMm || row.heightMm
                      ? `${row.lengthMm ?? '—'}×${row.widthMm ?? '—'}×${row.heightMm ?? '—'}`
                      : '—'}
                  </td>
                  <td className={rackTd}>{t(`warehouses.equipment.status.${row.status}`)}</td>
                  <td className={rackTd}>
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        title={t('warehouses.equipment.usageAction')}
                        onClick={() => setUsageRack(row)}
                        className="rounded-lg bg-cyan-500/15 p-2 text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Boxes className="h-4 w-4" />
                      </button>
                      {canManage && (
                        <WarehouseEquipmentRowActions onEdit={() => openEdit(row)} onDelete={() => setDeleteId(row.id)} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WarehouseEquipmentListCard>

      <Modal
        open={Boolean(usageRack)}
        title={usageRack?.code ?? ''}
        subtitle={t('warehouses.equipment.usageAction')}
        icon={<Boxes className="h-5 w-5" />}
        onClose={() => setUsageRack(null)}
        maxWidthClass="max-w-md"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-center">
            <p className="text-xs font-bold text-slate-500">{t('warehouses.equipment.cols.partCount')}</p>
            <p className="mt-1 text-2xl font-black text-cyan-100">
              {usageRack ? (partUsage[usageRack.code.trim().toUpperCase()]?.partCount ?? 0) : 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-center">
            <p className="text-xs font-bold text-slate-500">{t('warehouses.equipment.usageVolume')}</p>
            <p className="mt-1 text-2xl font-black text-cyan-100" dir="ltr">
              {formatVolumeM3(usageRack ? (partUsage[usageRack.code.trim().toUpperCase()]?.volumeM3 ?? 0) : 0)}{' '}
              {t('bom.iplLogistics.unitM3')}
            </p>
          </div>
        </div>
      </Modal>

      <Modal
        open={formOpen}
        title={editId ? t('warehouses.equipment.editRack') : t('warehouses.equipment.addRack')}
        icon={<LayoutGrid className="h-5 w-5" />}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-2xl"
        footer={
          <WarehouseEquipmentModalFooter busy={busy} onCancel={() => setFormOpen(false)} onSave={() => void submit()} />
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.code')} *</span>
              <input
                className={inputCls()}
                value={form.code}
                onChange={e => patchForm({ code: e.target.value })}
                dir="ltr"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.status')}</span>
              <select
                className={inputCls()}
                value={form.status}
                onChange={e => patchForm({ status: e.target.value as FormState['status'] })}
              >
                {EQUIPMENT_STATUSES.map(status => (
                  <option key={status} value={status}>
                    {t(`warehouses.equipment.status.${status}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">{t('warehouses.feeding.station')}</span>
              <select
                className={inputCls()}
                value={form.stationId}
                onChange={e => patchForm({ stationId: e.target.value })}
              >
                <option value="">{t('warehouses.equipment.optional')}</option>
                {stations.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.station_number} — {s.station_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.direction')}</span>
              <input
                className={inputCls()}
                value={form.direction}
                onChange={e => patchForm({ direction: e.target.value })}
                placeholder="ي / ش"
              />
            </label>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="mb-2 text-xs font-black text-cyan-200">{t('warehouses.equipment.cols.dimensions')}</p>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.lengthMm')}</span>
                <input
                  type="number"
                  className={inputCls()}
                  value={form.lengthMm}
                  onChange={e => patchForm({ lengthMm: e.target.value })}
                  dir="ltr"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.widthMm')}</span>
                <input
                  type="number"
                  className={inputCls()}
                  value={form.widthMm}
                  onChange={e => patchForm({ widthMm: e.target.value })}
                  dir="ltr"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.heightMm')}</span>
                <input
                  type="number"
                  className={inputCls()}
                  value={form.heightMm}
                  onChange={e => patchForm({ heightMm: e.target.value })}
                  dir="ltr"
                />
              </label>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">{t('warehouses.equipment.cols.capacity')}</span>
            <input
              className={inputCls()}
              value={form.capacity}
              onChange={e => patchForm({ capacity: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">{t('common.notes')}</span>
            <textarea
              className={inputCls()}
              rows={2}
              value={form.notes}
              onChange={e => patchForm({ notes: e.target.value })}
            />
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t('settings.deleteTitle')}
        message={t('warehouses.equipment.deleteConfirm')}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => void runDelete(deleteWarehouseRack)}
        busy={busy}
      />
    </div>
  )
}
