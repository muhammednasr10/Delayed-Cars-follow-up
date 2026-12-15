import type { Employee } from '../Types/employee'
import type { MissionLeaderboardRow, TeamMission } from '../Types/mission'

export function missionCompletedInRange(mission: TeamMission, from: string, to: string): boolean {
  if (mission.status !== 'completed' || !mission.completedAt) return false
  const completed = new Date(mission.completedAt)
  if (Number.isNaN(completed.getTime())) return false
  const day = `${completed.getFullYear()}-${String(completed.getMonth() + 1).padStart(2, '0')}-${String(completed.getDate()).padStart(2, '0')}`
  return day >= from && day <= to
}

export function computeMissionLeaderboard(
  missions: TeamMission[],
  employees: Employee[],
  from: string,
  to: string
): MissionLeaderboardRow[] {
  const completedByEmployee = new Map<string, number>()
  const activeByEmployee = new Map<string, number>()

  for (const m of missions) {
    const ids = m.assigneeIds.length > 0 ? m.assigneeIds : [m.assigneeId]
    if (m.status === 'completed') {
      if (missionCompletedInRange(m, from, to)) {
        for (const id of ids) {
          completedByEmployee.set(id, (completedByEmployee.get(id) ?? 0) + 1)
        }
      }
    } else if (m.status === 'pending' || m.status === 'in_progress') {
      for (const id of ids) {
        activeByEmployee.set(id, (activeByEmployee.get(id) ?? 0) + 1)
      }
    }
  }

  const rows: MissionLeaderboardRow[] = employees
    .filter(e => e.isActive)
    .map(e => ({
      employeeId: e.id,
      employeeName: e.fullName,
      employeeCode: e.employeeCode,
      completedCount: completedByEmployee.get(e.id) ?? 0,
      activeCount: activeByEmployee.get(e.id) ?? 0
    }))

  return rows
    .filter(r => r.completedCount > 0 || r.activeCount > 0)
    .sort((a, b) => b.completedCount - a.completedCount || a.employeeName.localeCompare(b.employeeName, 'ar'))
}
