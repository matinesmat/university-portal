import type { AcademicSemester } from '@/lib/supabase/types'

export function isSemesterRegistrationActive(semester: AcademicSemester): boolean {
  if (!semester.registration_open) return false

  const now = Date.now()
  if (semester.registration_start) {
    const start = new Date(semester.registration_start).getTime()
    if (now < start) return false
  }
  if (semester.registration_end) {
    const end = new Date(semester.registration_end).getTime()
    if (now > end) return false
  }
  return true
}

export function formatSemesterLabel(semester: AcademicSemester): string {
  const type = semester.semester_type.charAt(0).toUpperCase() + semester.semester_type.slice(1)
  return `${type} ${semester.academic_year}${semester.semester_number > 1 ? ` (${semester.semester_number})` : ''}`
}
