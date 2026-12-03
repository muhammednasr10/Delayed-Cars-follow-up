import { getTeamMissions } from './missionService'
import { getTeamRequests } from './teamRequestService'
import { missionHasAssignee } from '../Utils/missionPeople'
import { filterActiveMissions } from '../Utils/missionDisplay'
import { isFixedRouteSummaryEvent } from '../Types/missionAutoRoute'

export type AppNotificationCounts = {
  pendingMissions: number
  pendingRequests: number
  /** طلبات أرسلها الشخص نفسه، بنفس قائمة «طلباتي». */
  myRequests: number
}

export async function fetchAppNotificationCounts(
  employeeId: string | null,
  isAdmin: boolean
): Promise<AppNotificationCounts> {
  const out: AppNotificationCounts = { pendingMissions: 0, pendingRequests: 0, myRequests: 0 }
  if (!employeeId) return out

  try {
    const missions = await getTeamMissions()
    out.pendingMissions = filterActiveMissions(
      missions.filter(
        m => missionHasAssignee(m.assigneeIds, employeeId) && !isFixedRouteSummaryEvent(m.autoRouteEvent)
      )
    ).length
  } catch {
    /* table may be missing */
  }

  try {
    const requests = await getTeamRequests()
    const inbox = isAdmin ? requests : requests.filter(r => r.managerIds.includes(employeeId))
    out.pendingRequests = inbox.filter(r => r.status === 'pending').length
    out.myRequests = requests.filter(r => r.requesterId === employeeId).length
  } catch {
    /* table may be missing */
  }

  return out
}

export { listAppNotifications, markAppNotificationsRead } from './appNotificationService'
