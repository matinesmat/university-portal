import type { CourseStatus } from '@/lib/supabase/types'

export const COURSE_STATUSES: { value: CourseStatus; label: string }[] = [
  { value: 'draft', label: 'Closed (draft)' },
  { value: 'published', label: 'Open (published)' },
  { value: 'archived', label: 'Archived' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function getCourseStatusLabel(status: CourseStatus | string | undefined): string {
  return COURSE_STATUSES.find((s) => s.value === status)?.label || status || '—'
}

export function isCourseOpen(status: CourseStatus | string | undefined): boolean {
  return status === 'published'
}
