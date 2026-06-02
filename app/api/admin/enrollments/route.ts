import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { assertEnrollmentCapacity, syncCourseEnrollmentCount } from '@/lib/enrollment/helpers'
import type { Course, Enrollment, EnrollmentStatus, UserProfile } from '@/lib/supabase/types'

export type CreateEnrollmentBody = {
  studentId: string
  courseId: string
  status?: EnrollmentStatus
  overrideLimit?: boolean
  notes?: string
}

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const courseId = url.searchParams.get('courseId')
    const studentId = url.searchParams.get('studentId')
    const search = url.searchParams.get('search')?.trim().toLowerCase()

    let query = adminClient.from('enrollments').select('*').order('created_at', { ascending: false })

    if (status) query = query.eq('status', status)
    if (courseId) query = query.eq('course_id', courseId)
    if (studentId) query = query.eq('student_id', studentId)

    const { data: rows, error } = await query

    if (error) {
      if (error.message.includes('enrollments')) {
        return NextResponse.json(
          { error: 'Enrollments table not found. Check your Supabase schema.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const enrollments = (rows || []) as Enrollment[]
    if (enrollments.length === 0) {
      return NextResponse.json({ enrollments: [] })
    }

    const studentIds = [...new Set(enrollments.map((e) => e.student_id))]
    const courseIds = [...new Set(enrollments.map((e) => e.course_id))]

    const [{ data: students }, { data: courses }] = await Promise.all([
      adminClient.from('user_profiles').select('*').in('id', studentIds),
      adminClient.from('courses').select('*').in('id', courseIds),
    ])

    const studentMap = new Map((students || []).map((s) => [s.id, s as UserProfile]))
    const courseMap = new Map((courses || []).map((c) => [c.id, c as Course]))

    let result = enrollments.map((e) => ({
      ...e,
      student: studentMap.get(e.student_id),
      course: courseMap.get(e.course_id),
    }))

    if (search) {
      result = result.filter((row) => {
        const s = row.student
        const c = row.course
        const haystack = [
          s?.first_name,
          s?.last_name,
          s?.email,
          s?.student_id,
          c?.code,
          c?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(search)
      })
    }

    return NextResponse.json({ enrollments: result })
  } catch (err) {
    console.error('GET /api/admin/enrollments:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const body = (await request.json()) as CreateEnrollmentBody

    if (!body.studentId || !body.courseId) {
      return NextResponse.json({ error: 'Student and course are required' }, { status: 400 })
    }

    const finalStatus: EnrollmentStatus = body.status === 'pending' ? 'pending' : 'approved'

    const { data: student } = await adminClient
      .from('user_profiles')
      .select('id, role, is_active')
      .eq('id', body.studentId)
      .single()

    if (!student || student.role !== 'student') {
      return NextResponse.json({ error: 'Invalid student' }, { status: 400 })
    }
    if (!student.is_active) {
      return NextResponse.json({ error: 'Student account is inactive' }, { status: 400 })
    }

    const { data: course } = await adminClient
      .from('courses')
      .select('id, code, max_enrollment')
      .eq('id', body.courseId)
      .single()

    if (!course) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    const overrideLimit = Boolean(body.overrideLimit)

    const { data: existing } = await adminClient
      .from('enrollments')
      .select('id, status')
      .eq('student_id', body.studentId)
      .eq('course_id', body.courseId)
      .maybeSingle()

    if (existing && existing.status !== 'dropped' && existing.status !== 'rejected') {
      return NextResponse.json({ error: 'Student already has an active enrollment for this course' }, { status: 400 })
    }

    if (finalStatus === 'approved' || finalStatus === 'pending') {
      const capacity = await assertEnrollmentCapacity(
        adminClient,
        body.courseId,
        overrideLimit,
        existing?.id
      )
      if (!capacity.ok) {
        return NextResponse.json({ error: capacity.error }, { status: 400 })
      }
    }

    const now = new Date().toISOString()
    const baseRow = {
      student_id: body.studentId,
      course_id: body.courseId,
      status: finalStatus,
      limit_override: overrideLimit,
      notes: body.notes?.trim() || null,
      updated_at: now,
      dropped_at: null,
    }

    let enrollment: Enrollment

    if (existing) {
      const updates = {
        ...baseRow,
        ...(finalStatus === 'approved'
          ? { approved_by: user.id, approved_at: now }
          : { approved_by: null, approved_at: null }),
      }
      const { data: updated, error } = await adminClient
        .from('enrollments')
        .update(updates)
        .eq('id', existing.id)
        .select('*')
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      enrollment = updated as Enrollment
    } else {
      const { data: inserted, error } = await adminClient
        .from('enrollments')
        .insert([
          {
            ...baseRow,
            enrolled_at: now,
            ...(finalStatus === 'approved'
              ? { approved_by: user.id, approved_at: now }
              : {}),
          },
        ])
        .select('*')
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      enrollment = inserted as Enrollment
    }

    await syncCourseEnrollmentCount(adminClient, body.courseId)

    return NextResponse.json({ success: true, enrollment })
  } catch (err) {
    console.error('POST /api/admin/enrollments:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
