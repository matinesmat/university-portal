import type { SupabaseClient } from '@supabase/supabase-js'
import type { Course, Department, Enrollment, UserProfile } from '@/lib/supabase/types'
import { buildTranscript, type EnrollmentWithCourse, type TranscriptSummary } from './transcript'

export type StudentAcademicRecord = {
  student: UserProfile
  department: Department | null
  transcript: TranscriptSummary
}

export async function loadStudentAcademicRecord(
  adminClient: SupabaseClient,
  studentId: string
): Promise<StudentAcademicRecord | null> {
  const { data: student, error: studentError } = await adminClient
    .from('user_profiles')
    .select('*')
    .eq('id', studentId)
    .eq('role', 'student')
    .single()

  if (studentError || !student) return null

  let department: Department | null = null
  if (student.department_id) {
    const { data: dept } = await adminClient
      .from('departments')
      .select('*')
      .eq('id', student.department_id)
      .maybeSingle()
    department = (dept as Department) || null
  }

  const { data: enrollmentRows } = await adminClient
    .from('enrollments')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })

  const enrollments = (enrollmentRows || []) as Enrollment[]
  const courseIds = [...new Set(enrollments.map((e) => e.course_id))]

  let courses: Course[] = []
  if (courseIds.length > 0) {
    const { data: courseRows } = await adminClient.from('courses').select('*').in('id', courseIds)
    courses = (courseRows || []) as Course[]
  }

  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const withCourses: EnrollmentWithCourse[] = enrollments
    .map((e) => {
      const course = courseMap.get(e.course_id)
      if (!course) return null
      return { ...e, course }
    })
    .filter((e): e is EnrollmentWithCourse => e !== null)

  const transcript = buildTranscript(withCourses)

  await adminClient
    .from('user_profiles')
    .update({
      cgpa: transcript.cgpa,
      updated_at: new Date().toISOString(),
    })
    .eq('id', studentId)

  return {
    student: { ...(student as UserProfile), cgpa: transcript.cgpa },
    department,
    transcript,
  }
}
