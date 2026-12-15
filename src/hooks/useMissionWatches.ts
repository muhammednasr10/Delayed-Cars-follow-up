import { useEffect, useState } from 'react'
import { countOpenShortageVehicles } from '../services/missingPartsService'
import { listMissionAutoRoutes } from '../services/missionAutoRouteService'
import { supabase } from '../lib/supabase'
import { MISSION_AUTO_ROUTE_EVENTS, type MissionAutoRouteEvent } from '../Types/missionAutoRoute'

export type MissionWatchCard = {
  event: MissionAutoRouteEvent
  count: number
  loading: boolean
  assigneeName: string | null
  assigneeCode: string | null
}

/** null يعني كل المسارات المفعّلة. مصفوفة فاضية تخفي البطاقات. */
export type MissionWatchScope = {
  employeeIds: readonly string[] | null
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

function scopeKey(employeeIds: readonly string[] | null): string {
  if (employeeIds == null) return '*'
  return [...employeeIds].sort().join('|')
}

/** إجمالي المسارات الثابتة للموظفين الظاهرين، مش مهمة لكل تسجيل. */
export function useMissionWatches(scope: MissionWatchScope): MissionWatchCard[] {
  const key = scopeKey(scope.employeeIds)
  const [cards, setCards] = useState<MissionWatchCard[]>([])

  useEffect(() => {
    let cancelled = false
    const employeeIds = key === '*' ? null : key ? key.split('|') : []
    if (employeeIds && employeeIds.length === 0) {
      setCards([])
      return
    }
    void (async () => {
      try {
        const routes = await listMissionAutoRoutes()
        const allowed = new Set(employeeIds ?? [])
        const mine = routes.filter(route => {
          if (!route.enabled || !route.assigneeEmployeeId) return false
          if (!MISSION_AUTO_ROUTE_EVENTS.includes(route.eventType)) return false
          if (employeeIds == null) return true
          return allowed.has(route.assigneeEmployeeId)
        })
        if (cancelled) return
        setCards(
          mine.map(route => ({
            event: route.eventType,
            count: 0,
            loading: true,
            assigneeName: route.assigneeName,
            assigneeCode: route.assigneeCode
          }))
        )
        const counts = await Promise.all(
          mine.map(async route => {
            try {
              return await countFor(route.eventType)
            } catch {
              return 0
            }
          })
        )
        if (cancelled) return
        setCards(
          mine.map((route, index) => ({
            event: route.eventType,
            count: counts[index] ?? 0,
            loading: false,
            assigneeName: route.assigneeName,
            assigneeCode: route.assigneeCode
          }))
        )
      } catch {
        if (!cancelled) setCards([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [key])

  return cards
}
