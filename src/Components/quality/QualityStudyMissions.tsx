import type { RefObject } from 'react'
import { useLang } from '../../i18n/LanguageContext'
import { MissionStatusBadge } from '../missions/MissionTableBits'
import type { QualityNoteRecord } from '../../Types/qualityNote'
import type { ShortageMissionLink } from '../../Types/mission'

type Props = {
  missions: ShortageMissionLink[]
  notes: QualityNoteRecord[]
  listRef: RefObject<HTMLDivElement | null>
}

export function QualityStudyMissions({ missions, notes, listRef }: Props) {
  const { t } = useLang()
  const noteById = new Map(notes.map(note => [note.id, note]))

  return (
    <div ref={listRef} className="card-industrial overflow-hidden">
      <div className="border-b border-slate-800 p-4">
        <h4 className="text-sm font-black text-slate-200">{t('qualityNotes.qualityMissionsTitle')}</h4>
      </div>
      {missions.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">{t('qualityNotes.qualityMissionsEmpty')}</p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {missions.map(mission => (
            <li key={mission.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <p className="font-bold text-white">{mission.title}</p>
                <p className="text-xs text-slate-400">{noteById.get(mission.sourceQualityNoteId ?? '')?.description || '—'}</p>
              </div>
              <MissionStatusBadge status={mission.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
