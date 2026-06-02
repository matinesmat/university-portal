import type { UserRole } from '@/lib/supabase/types'

export const PERMISSION_KEYS = [
  'courses.manage',
  'curriculum.manage',
  'enrollment.manage',
  'records.manage',
  'departments.manage',
  'semesters.manage',
  'reports.view',
  'announcements.send',
  'users.manage',
  'security.manage',
] as const

export type PermissionKey = (typeof PERMISSION_KEYS)[number]

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  'courses.manage': 'Manage courses',
  'curriculum.manage': 'Manage curriculum',
  'enrollment.manage': 'Manage enrollments',
  'records.manage': 'Academic records',
  'departments.manage': 'Departments & faculties',
  'semesters.manage': 'Semesters & registration',
  'reports.view': 'Reports & analytics',
  'announcements.send': 'Announcements & notifications',
  'users.manage': 'User accounts',
  'security.manage': 'Security & permissions',
}

/** Default permissions by portal role (registration office has all). */
export const ROLE_PERMISSION_DEFAULTS: Record<UserRole, PermissionKey[]> = {
  admin: [...PERMISSION_KEYS],
  faculty: ['courses.manage', 'enrollment.manage', 'announcements.send'],
  student: [],
}
