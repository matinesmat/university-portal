import type { Course, Enrollment, SemesterType } from '@/lib/supabase/types'

export type EnrollmentWithCourse = Enrollment & { course: Course }

export type SemesterTranscript = {
  semester_type: SemesterType
  academic_year: number
  semester_number: number
  courses: EnrollmentWithCourse[]
  totalCredits: number
  earnedCredits: number
  semesterGpa: number
}

export type TranscriptSummary = {
  cgpa: number
  totalCreditsAttempted: number
  totalCreditsEarned: number
  gradedCourseCount: number
  semesters: SemesterTranscript[]
}

export function calculateGpa(courses: EnrollmentWithCourse[]): number {
  const graded = courses.filter(
    (e) => e.grade_points != null && e.grade_points !== undefined && e.course
  )
  if (graded.length === 0) return 0

  const totalPoints = graded.reduce(
    (sum, e) => sum + (e.grade_points || 0) * (e.course?.credits || 0),
    0
  )
  const totalCredits = graded.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
  return totalCredits > 0 ? totalPoints / totalCredits : 0
}

export function filterTranscriptEnrollments(
  enrollments: EnrollmentWithCourse[]
): EnrollmentWithCourse[] {
  return enrollments.filter(
    (e) =>
      e.course &&
      (e.status === 'completed' || (e.grade && ['approved', 'completed'].includes(e.status)))
  )
}

export function buildTranscript(enrollments: EnrollmentWithCourse[]): TranscriptSummary {
  const rows = filterTranscriptEnrollments(enrollments)
  const semesterMap = new Map<string, EnrollmentWithCourse[]>()

  rows.forEach((enrollment) => {
    const course = enrollment.course
    const key = `${course.academic_year}-${course.semester_type}-${course.semester_number}`
    if (!semesterMap.has(key)) semesterMap.set(key, [])
    semesterMap.get(key)!.push(enrollment)
  })

  const semesterOrder: Record<SemesterType, number> = { spring: 1, summer: 2, fall: 3 }

  const semesters: SemesterTranscript[] = Array.from(semesterMap.values())
    .map((courses) => {
      const first = courses[0].course
      const totalCredits = courses.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
      const earnedCredits = courses
        .filter((e) => e.grade && e.grade_points != null && (e.grade_points ?? 0) >= 1.0)
        .reduce((sum, e) => sum + (e.course?.credits || 0), 0)

      return {
        semester_type: first.semester_type,
        academic_year: first.academic_year,
        semester_number: first.semester_number,
        courses: courses.sort((a, b) =>
          (a.course?.code || '').localeCompare(b.course?.code || '')
        ),
        totalCredits,
        earnedCredits,
        semesterGpa: calculateGpa(courses),
      }
    })
    .sort((a, b) => {
      if (b.academic_year !== a.academic_year) return b.academic_year - a.academic_year
      return (semesterOrder[b.semester_type] || 0) - (semesterOrder[a.semester_type] || 0)
    })

  const cgpa = calculateGpa(rows)
  const totalCreditsAttempted = rows.reduce((sum, e) => sum + (e.course?.credits || 0), 0)
  const totalCreditsEarned = rows
    .filter((e) => e.grade && e.grade_points != null && (e.grade_points ?? 0) >= 1.0)
    .reduce((sum, e) => sum + (e.course?.credits || 0), 0)

  return {
    cgpa,
    totalCreditsAttempted,
    totalCreditsEarned,
    gradedCourseCount: rows.filter((e) => e.grade).length,
    semesters,
  }
}

export function suggestAcademicStanding(cgpa: number): 'good_standing' | 'probation' | 'dean_list' {
  if (cgpa >= 3.5) return 'dean_list'
  if (cgpa > 0 && cgpa < 2.0) return 'probation'
  return 'good_standing'
}
