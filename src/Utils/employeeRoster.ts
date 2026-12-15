import type { Employee } from '../Types/employee'

export function isFormerEmployee(employee: Pick<Employee, 'employmentStatus'>): boolean {
  return employee.employmentStatus === 'resigned' || employee.employmentStatus === 'terminated'
}

export function isCurrentRosterEmployee(employee: Pick<Employee, 'employmentStatus'>): boolean {
  return !isFormerEmployee(employee)
}

/** موقوف حاليًا ولم يُسجَّل بعد كمغادر: إيقاف مؤقت، أو سجل غير مفعّل وهو لسه «على رأس العمل». */
export function isCurrentlySuspended(
  employee: Pick<Employee, 'isActive' | 'employmentStatus'>
): boolean {
  if (isFormerEmployee(employee) || employee.employmentStatus === 'on_leave') return false
  return employee.employmentStatus === 'suspended' || !employee.isActive
}
