import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'
import type { Course, Enrollment, Timetable, UserProfile } from '@/lib/supabase/types'

type UpdateContentBody = {
  description?: string
  courseContent?: string
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const courseCheck = await requireAssignedCourse(adminClient, params.id, user.id)
    if (!courseCheck.ok) return courseCheck.response

    const course = courseCheck.course as Course

    const [timetableRes, enrollmentsRes] = await Promise.all([
      adminClient.from('timetables').select('*').eq('course_id', params.id).order('day_of_week'),
      adminClient
        .from('enrollments')
        .select('*')
        .eq('course_id', params.id)
        .neq('status', 'dropped')
        .order('enrolled_at', { ascending: false }),
    ])

    const enrollments = (enrollmentsRes.data || []) as Enrollment[]
    const studentIds = [...new Set(enrollments.map((e) => e.student_id))]

    let students: UserProfile[] = []
    if (studentIds.length > 0) {
      const { data } = await adminClient
        .from('user_profiles')
        .select('id, email, first_name, last_name, student_id, phone, is_active')
        .in('id', studentIds)
      students = (data || []) as UserProfile[]
    }

    const studentMap = new Map(students.map((s) => [s.id, s]))
    const enrollmentRows = enrollments.map((e) => ({
      ...e,
      student: studentMap.get(e.student_id),
    }))

    return NextResponse.json({
      course,
      timetable: (timetableRes.data || []) as Timetable[],
      enrollments: enrollmentRows,
    })
  } catch (err) {
    console.error('GET /api/faculty/courses/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/** Teachers may only update optional course content fields — not structure, credits, or assignment. */
export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const courseCheck = await requireAssignedCourse(adminClient, params.id, user.id)
    if (!courseCheck.ok) return courseCheck.response

    const body = (await request.json()) as UpdateContentBody

    if (body.description === undefined && body.courseContent === undefined) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.description !== undefined) {
      updates.description = body.description?.trim() || null
    }
    if (body.courseContent !== undefined) {
      updates.course_content = body.courseContent?.trim() || null
    }

    const { data: updated, error } = await adminClient
      .from('courses')
      .update(updates)
      .eq('id', params.id)
      .eq('instructor_id', user.id)
      .select('*')
      .single()

    if (error) {
      if (error.message.includes('course_content')) {
        return NextResponse.json(
          { error: 'Run database/faculty-course-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, course: updated as Course })
  } catch (err) {
    console.error('PATCH /api/faculty/courses/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
