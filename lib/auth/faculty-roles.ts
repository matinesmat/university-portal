import type { FacultyRole } from '@/lib/supabase/types'

export const FACULTY_ROLES: { value: FacultyRole; label: string }[] = [
  { value: 'instructor', label: 'Instructor' },
  { value: 'advisor', label: 'Advisor' },
  { value: 'instructor_advisor', label: 'Instructor & Advisor' },
  { value: 'department_head', label: 'Department Head' },
]

export function getFacultyRoleLabel(role: FacultyRole | string | null | undefined): string {
  return FACULTY_ROLES.find((r) => r.value === role)?.label || 'Instructor'
}

export function canAssignAdvisees(role: FacultyRole | string | null | undefined): boolean {
  return role === 'advisor' || role === 'instructor_advisor' || role === 'department_head'
}
