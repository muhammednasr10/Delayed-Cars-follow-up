import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { JOB_ROLES, type JobRole } from '../../Types/enums'
import type { SystemRole } from '../../Types/permissions'
import { getAllSystemRoles } from '../../services/permissionsService'
import { listJobDefaultRoles, saveJobDefaultRole, type JobDefaultRoleMap } from '../../services/jobDefaultRoleService'

type Props = {
  notify: (message: string, isError?: boolean) => void
}

export function CompanyJobsTab({ notify }: Props) {
  const { t } = useLang()
  const [roles, setRoles] = useState<SystemRole[]>([])
  const [defaults, setDefaults] = useState<JobDefaultRoleMap>({})
  const [loading, setLoading] = useState(true)
  const [setupMissing, setSetupMissing] = useState(false)
  const [savingJob, setSavingJob] = useState<JobRole | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all([getAllSystemRoles(), listJobDefaultRoles()])
      .then(([roleRows, map]) => {
        if (cancelled) return
        setRoles(roleRows.filter(role => role.is_active))
        setDefaults(map)
        setSetupMissing(false)
      })
      .catch(error => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : ''
        if (message.includes('job_default_roles')) {
          setSetupMissing(true)
          void getAllSystemRoles()
            .then(roleRows => {
              if (!cancelled) setRoles(roleRows.filter(role => role.is_active))
            })
            .catch(() => {})
          return
        }
        notify(message || t('common.error'), true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [notify, t])

  async function choose(job: JobRole, systemRoleId: string) {
    setDefaults(current => ({ ...current, [job]: systemRoleId }))
    if (!systemRoleId) return
    setSavingJob(job)
    try {
      await saveJobDefaultRole(job, systemRoleId)
      notify(t('permissions.jobDefaultSaved'))
    } catch (error) {
      const message = error instanceof Error ? error.message : t('common.error')
      if (message.includes('job_default_roles')) setSetupMissing(true)
      notify(message.includes('job_default_roles') ? t('permissions.jobDefaultMissing') : message, true)
    } finally {
      setSavingJob(null)
    }
  }

  if (loading) return <p className="text-slate-400">{t('common.loading')}</p>

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">{t('permissions.jobDefaultHint')}</p>
      {setupMissing && <p className="text-sm text-amber-200">{t('permissions.jobDefaultMissing')}</p>}
      <div className="card-industrial overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-center text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-black uppercase text-slate-500">
                <th className="table-cell text-center">{t('permissions.jobRole')}</th>
                <th className="table-cell text-center">{t('permissions.defaultRole')}</th>
              </tr>
            </thead>
            <tbody>
              {JOB_ROLES.map(job => (
                <tr key={job} className="border-b border-slate-800/80">
                  <td className="table-cell text-center font-bold text-white">{t(`jobRole.${job}`)}</td>
                  <td className="table-cell text-center">
                    <select
                      className="mx-auto w-full max-w-xs rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center text-sm text-slate-100"
                      value={defaults[job] ?? ''}
                      disabled={savingJob === job || roles.length === 0}
                      onChange={event => void choose(job, event.target.value)}
                    >
                      <option value="">—</option>
                      {roles.map(role => (
                        <option key={role.id} value={role.id}>
                          {role.role_name_ar}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
