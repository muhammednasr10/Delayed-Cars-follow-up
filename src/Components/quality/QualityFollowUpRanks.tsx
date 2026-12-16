import { useLang } from '../../i18n/LanguageContext'

type Rank = { label: string; rejected: number }

function RankCard({ title, empty, items }: { title: string; empty: string; items: Rank[] }) {
  return (
    <div className="card-industrial p-4">
      <p className="text-xs font-black text-slate-300">{title}</p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-1">
          {items.map(item => (
            <li key={item.label} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-slate-100">{item.label}</span>
              <span className="font-black text-rose-200">{item.rejected}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function QualityFollowUpRanks({ defects, stations }: { defects: Rank[]; stations: Rank[] }) {
  const { t } = useLang()
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <RankCard title={t('qualityNotes.followUp.topDefects')} empty={t('qualityNotes.followUp.topEmpty')} items={defects} />
      <RankCard title={t('qualityNotes.followUp.topStations')} empty={t('qualityNotes.followUp.topEmpty')} items={stations} />
    </div>
  )
}
