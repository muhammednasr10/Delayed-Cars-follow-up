import { useEffect, useState } from 'react'
import { countOpenShortageVehicles } from '../services/missingPartsService'
import { listMissionAutoRoutes } from '../services/missionAutoRouteService'
import { supabase } from '../lib/supabase'
import { MISSION_AUTO_ROUTE_EVENTS, type MissionAutoRouteEvent } from '../Types/missionAutoRoute'

export type MissionWatchCard = {
  event: MissionAutoRouteEvent
  count: number
  loading: boolean
}

async function headCount(
  table: 'scratches' | 'damaged_parts' | 'internal_quality_issues' | 'quality_notes',
  column: 'resolved_at' | 'status' | null
): Promise<number> {
  if (!supabase) return 0
  let query = supabase.from(table).select('id', { count: 'exact', head: true })
  if (column === 'resolved_at') query = query.is('resolved_at', null)
  if (column === 'status') query = query.neq('status', 'closed')
  const { count, error } = await query
  if (error) throw new Error(error.message)
  return count ?? 0
}

async function countFor(event: MissionAutoRouteEvent): Promise<number> {
  if (event === 'missing_part_vehicle') return countOpenShortageVehicles()
  if (event === 'scratch') return headCount('scratches', 'resolved_at')
  if (event === 'damaged_part') return headCount('damaged_parts', null)
  if (event === 'internal_quality') return headCount('internal_quality_issues', 'status')
  return headCount('quality_notes', 'status')
}

/** الموظف المعيَّن لكل مسار ثابت يشوف إجمالي السجلات المفتوحة، مش مهمة لكل تسجيل. */
export function useMissionWatches(employeeId: string | null): MissionWatchCard[] {
  const [cards, setCards] = useState<MissionWatchCard[]>([])

  useEffect(() => {
    let cancelled = false
    if (!employeeId) {
      setCards([])
      return
    }
    void (async () => {
      try {
        const routes = await listMissionAutoRoutes()
        const mine = MISSION_AUTO_ROUTE_EVENTS.filter(event => {
          const route = routes.find(item => item.eventType === event)
          return Boolean(route?.enabled && route.assigneeEmployeeId === employeeId)
        })
        if (cancelled) return
        setCards(mine.map(event => ({ event, count: 0, loading: true })))
        const counts = await Promise.all(
          mine.map(async event => {
            try {
              return await countFor(event)
            } catch {
              return 0
            }
          })
        )
        if (cancelled) return
        setCards(mine.map((event, index) => ({ event, count: counts[index] ?? 0, loading: false })))
      } catch {
        if (!cancelled) setCards([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [employeeId])

  return cards
}
