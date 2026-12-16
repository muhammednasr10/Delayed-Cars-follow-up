import { AlertTriangle, ChevronDown, ChevronLeft, Hash, Users } from 'lucide-react'
import { useDepartmentHeadcount } from '../../hooks/useDepartmentHeadcount'
import { HeadcountRolesModal } from './HeadcountRolesModal'
import { RegisteredHeadcountBreakdown } from './RegisteredHeadcountBreakdown'

export function DepartmentHeadcountTab() {
  const {
    t,
    canUpdate,
    loading,
    error,
    rows,
    visibleRows,
    conflicts,
    conflictUnitIds,
    editorRow,
    editorChildren,
    draft,
    openIds,
    toggle,
    setEditorId,
    updateRole,
    persistDraft,
    closeEditor,
    sumFor
  } = useDepartmentHeadcount()

  return (
    <section className="card-industrial p-4">
      <div className="mb-3 flex items-center gap-2">
        <Hash className="h-4 w-4 text-cyan-300" />
        <h3 className="text-sm font-black text-cyan-100">{t('org.headcount.title')}</h3>
        {loading && <span className="text-xs text-slate-500">{t('common.loading')}</span>}
      </div>
      <p className="mb-4 text-xs text-slate-400">{t('org.headcount.hint')}</p>
      {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
      {conflicts.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
          <p className="mb-1 flex items-center gap-2 font-black">
            <AlertTriangle className="h-4 w-4" />
            {t('org.headcount.conflictTitle')}
          </p>
          <ul className="space-y-1">
            {conflicts.map(conflict => {
              const unit = rows.find(row => row.unit.id === conflict.unitId)
              return (
                <li key={`${conflict.unitId}:${conflict.role}`}>
                  {t('org.headcount.conflictLine', {
                    unit: unit?.unit.name ?? conflict.unitId,
                    role: t(`jobRole.${conflict.role}`),
                    parent: conflict.parentCount,
                    children: conflict.childrenSum
                  })}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {rows.length === 0 && !loading && <p className="text-sm text-slate-500">{t('org.headcount.empty')}</p>}
      {visibleRows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-[11px] font-bold text-slate-400">
                <th className="px-3 py-2 text-start">{t('org.headcount.department')}</th>
                <th className="px-3 py-2 text-center">{t('org.headcount.registered')}</th>
                <th className="w-24 px-3 py-2 text-center">{t('org.headcount.count')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(row => (
                <tr key={row.unit.id} className="border-t border-slate-800">
                  <td className="px-3 py-2" style={{ paddingInlineStart: `${12 + row.depth * 22}px` }}>
                    <div className="flex items-center gap-2">
                      {row.hasChildren ? (
                        <button
                          type="button"
                          onClick={() => toggle(row.unit.id)}
                          className="rounded-md p-0.5 text-slate-400 hover:bg-slate-800 hover:text-cyan-200"
                          aria-expanded={openIds.has(row.unit.id)}
                        >
                          {openIds.has(row.unit.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                        </button>
                      ) : (
                        <span className="w-5" />
                      )}
                      <button
                        type="button"
                        onClick={() => row.hasChildren && toggle(row.unit.id)}
                        className={`text-start ${row.hasChildren ? 'hover:text-cyan-100' : ''} ${
                          row.depth === 0 ? 'font-black text-white' : 'font-bold text-slate-100'
                        }`}
                      >
                        {row.unit.name}
                      </button>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                        {t(`settings.administrations.kinds.${row.unit.unitKind}`)}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <RegisteredHeadcountBreakdown
                      title={row.unit.name}
                      total={row.registered}
                      byRole={row.byRole}
                      labelFor={role => t(`jobRole.${role}`)}
                    />
                  </td>
                  <td className="w-28 px-3 py-2 text-center">
                    <button
                      type="button"
                      disabled={!canUpdate || loading}
                      title={t('org.headcount.rolesAction')}
                      onClick={() => setEditorId(row.unit.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-black disabled:opacity-50 ${
                        conflictUnitIds.has(row.unit.id)
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-100'
                          : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      {sumFor(row) > 0 ? sumFor(row) : t('org.headcount.countPh')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <HeadcountRolesModal
        row={editorRow}
        children={editorChildren}
        draft={draft}
        disabled={!canUpdate || loading}
        onClose={closeEditor}
        onChange={updateRole}
        onBlur={persistDraft}
      />
    </section>
  )
}
