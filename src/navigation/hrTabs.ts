import { Hash, UserMinus, Users, type LucideIcon } from 'lucide-react'
import { HR_TAB_ORDER, type HrTab } from '../Types/navigation'

export const HR_TAB_META: Record<HrTab, { labelKey: string; icon: LucideIcon }> = {
  current: { labelKey: 'org.tabs.current', icon: Users },
  former: { labelKey: 'org.tabs.former', icon: UserMinus },
  headcount: { labelKey: 'org.tabs.headcount', icon: Hash }
}

export function hrTabEntries() {
  return HR_TAB_ORDER.map(key => ({ key, ...HR_TAB_META[key] }))
}
