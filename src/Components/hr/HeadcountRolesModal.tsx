import { Users } from 'lucide-react'
import { useLang } from '../../i18n/LanguageContext'
import type { JobRole } from '../../Types/enums'
import type { HeadcountRow } from '../../Utils/departmentHeadcount'
import { Modal } from '../Modal'
import { HeadcountRoleFields } from './HeadcountRoleFields'

type Props = {
  row: HeadcountRow | null
  children: HeadcountRow[]
  draft: Record<string, string>
  disabled: boolean
  onClose: () => void
  onChange: (unitId: string, role: JobRole, value: string, bubble: boolean) => void
  onBlur: () => void
}

export function HeadcountRolesModal({ row, children, draft, disabled, onClose, onChange, onBlur }: Props) {
  const { t } = useLang()
  const labelFor = (role: JobRole) => t(`jobRole.${role}`)

  return (
    <Modal
      open={row != null}
      title={row?.unit.name ?? ''}
      subtitle={t('org.headcount.rolesAction')}
      icon={<Users className="h-5 w-5" />}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {row && (
        <div className="space-y-4">
          <HeadcountRoleFields
            unitId={row.unit.id}
            draft={draft}
            disabled={disabled}
            bubble={!row.hasChildren}
            labelFor={labelFor}
            placeholder={t('org.headcount.countPh')}
            onChange={onChange}
            onBlur={onBlur}
          />
          {row.hasChildren && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-amber-200">{t('org.headcount.adjustChildren')}</p>
              {children.map(child => (
                <div key={child.unit.id} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                  <p className="mb-2 text-sm font-black text-white">{child.unit.name}</p>
                  <HeadcountRoleFields
                    unitId={child.unit.id}
                    draft={draft}
                    disabled={disabled}
                    bubble
                    labelFor={labelFor}
                    placeholder={t('org.headcount.countPh')}
                    onChange={onChange}
                    onBlur={onBlur}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
