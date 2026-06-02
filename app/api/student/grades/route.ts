import { NextResponse } from 'next/server'
import { requireStudent } from '@/lib/auth/student-api'
import { buildTranscript, type EnrollmentWithCourse } from '@/lib/academic/transcript'
import type { Course, Enrollment, GradeHistory, UserProfile } from '@/lib/supabase/types'

async function loadStudentProfile(
  adminClient: ReturnType<typeof import('@/lib/supabase/client').createAdminSupabaseClient>,
  supabase: import('@supabase/supabase-js').SupabaseClient,
  studentId: string,
  email?: string
): Promise<UserProfile | null> {
  const { data: adminProfile, error: adminError } = await adminClient
    .from('user_profiles')
    .select('*')
    .eq('id', studentId)
    .maybeSingle()

  if (adminProfile) return adminProfile as UserProfile

  if (adminError) {
    console.warn('Admin profile load failed, trying session client:', adminError.message)
  }

  const { data: sessionProfile } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', studentId)
    .maybeSingle()

  if (sessionProfile) return sessionProfile as UserProfile

  if (email) {
    const { data: byEmail } = await adminClient
      .from('user_profiles')
      .select('*')
      .eq('email', email)
      .maybeSingle()
    if (byEmail) return byEmail as UserProfile
  }

  return null
}

export async function GET(request: Request) {
  try {
    const auth = await requireStudent(request)
    if (!auth.ok) return auth.response

    const { adminClient, supabase, user } = auth.ctx
    const studentId = user.id

    const profile = await loadStudentProfile(adminClient, supabase, studentId, user.email)

    if (!profile) {
      return NextResponse.json(
        {
          error:
            'Student profile not found. Ask the registration office to complete your profile in Admin → Students.',
        },
        { status: 404 }
      )
    }

    let enrollments: Enrollment[] = []
    const { data: enrollmentRows, error: enrollError } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('student_id', studentId)
      .neq('status', 'dropped')
      .order('created_at', { ascending: false })

    if (enrollError) {
      const { data: fallbackEnrollments, error: fallbackError } = await supabase
        .from('enrollments')
        .select('*')
        .eq('student_id', studentId)
        .neq('status', 'dropped')
        .order('created_at', { ascending: false })

      if (fallbackError) {
        return NextResponse.json({ error: enrollError.message }, { status: 400 })
      }
      enrollments = (fallbackEnrollments || []) as Enrollment[]
    } else {
      enrollments = (enrollmentRows || []) as Enrollment[]
    }

    const courseIds = [...new Set(enrollments.map((e) => e.course_id))]

    let courses: Course[] = []
    if (courseIds.length > 0) {
      const { data: courseRows } = await adminClient.from('courses').select('*').in('id', courseIds)
      courses = (courseRows || []) as Course[]
      if (!courseRows?.length) {
        const { data: fallbackCourses } = await supabase.from('courses').select('*').in('id', courseIds)
        courses = (fallbackCourses || []) as Course[]
      }
    }

    const courseMap = new Map(courses.map((c) => [c.id, c]))
    const withCourses: EnrollmentWithCourse[] = enrollments
      .map((e) => {
        const course = courseMap.get(e.course_id)
        if (!course) return null
        return { ...e, course }
      })
      .filter((e): e is EnrollmentWithCourse => e !== null)

    const visibleEnrollments = withCourses.filter(
      (e) =>
        e.status === 'completed' ||
        e.status === 'approved' ||
        e.grade ||
        e.midterm_score != null ||
        e.final_score != null ||
        e.assignment_score != null
    )

    const transcript = buildTranscript(withCourses)

    const enrollmentIds = visibleEnrollments.map((e) => e.id)
    let gradeHistory: GradeHistory[] = []
    if (enrollmentIds.length > 0) {
      const { data: hist, error: histError } = await adminClient
        .from('grade_history')
        .select('*')
        .in('enrollment_id', enrollmentIds)
        .order('created_at', { ascending: false })
        .limit(100)

      if (!histError) {
        gradeHistory = (hist || []) as GradeHistory[]
      }
    }

    return NextResponse.json({
      profile,
      enrollments: visibleEnrollments,
      transcript,
      gradeHistory,
    })
  } catch (err) {
    console.error('GET /api/student/grades:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
