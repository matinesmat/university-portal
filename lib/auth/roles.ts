import type { UserRole } from '@/lib/supabase/types'

/** Home dashboard path after login for each role */
export function getDashboardPathForRole(role: UserRole | string | null | undefined): string {
  switch (role) {
    case 'student':
      return '/dashboard/student'
    case 'faculty':
      return '/dashboard/faculty'
    case 'admin':
      return '/dashboard/admin'
    default:
      return '/auth/login'
  }
}

export function getRoleLabel(role: UserRole | string | null | undefined): string {
  switch (role) {
    case 'student':
      return 'Student'
    case 'faculty':
      return 'Teacher / Advisor'
    case 'admin':
      return 'Registration Office'
    default:
      return 'User'
  }
}

/** Paths only accessible by a given role (prefix match) */
const STUDENT_ONLY_PREFIXES = [
  '/dashboard/student',
  '/dashboard/courses',
  '/dashboard/my-courses',
  '/dashboard/timetable',
  '/dashboard/attendance',
  '/dashboard/grades',
  '/dashboard/curriculum',
]

const FACULTY_ONLY_PREFIXES = [
  '/dashboard/faculty',
  '/dashboard/enrollments',
  '/dashboard/schedule',
]

const ADMIN_ONLY_PREFIXES = ['/dashboard/admin']

const SHARED_PREFIXES = ['/dashboard/profile', '/dashboard/notifications']

export function isPathAllowedForRole(pathname: string, role: UserRole | null | undefined): boolean {
  if (!role) return false

  const isShared = SHARED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
  if (isShared) return true

  if (pathname === '/dashboard') return true

  switch (role) {
    case 'student':
      return STUDENT_ONLY_PREFIXES.some(
        (p) => pathname === p || pathname.startsWith(p + '/')
      )
    case 'faculty':
      return (
        FACULTY_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p)) ||
        pathname === '/dashboard/profile'
      )
    case 'admin':
      return ADMIN_ONLY_PREFIXES.some(
        (p) => pathname === p || pathname.startsWith(p + '/')
      )
    default:
      return false
  }
}

export function getRedirectForUnauthorizedPath(
  pathname: string,
  role: UserRole | null | undefined
): string | null {
  if (!role) return '/auth/login'
  if (isPathAllowedForRole(pathname, role)) return null
  return getDashboardPathForRole(role)
}
