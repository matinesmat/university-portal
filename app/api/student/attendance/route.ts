import { NextResponse } from 'next/server'
import { requireStudent } from '@/lib/auth/student-api'
import { summarizeAttendance } from '@/lib/attendance/stats'
import type { AttendanceRecord, Course, Enrollment } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireStudent(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const studentId = user.id
    const courseIdFilter = new URL(request.url).searchParams.get('courseId')

    const { data: enrollmentRows, error: enrollError } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('student_id', studentId)
      .in('status', ['approved', 'completed'])

    if (enrollError) {
      return NextResponse.json({ error: enrollError.message }, { status: 400 })
    }

    const enrollments = (enrollmentRows || []) as Enrollment[]
    let courseIds = [...new Set(enrollments.map((e) => e.course_id))]

    if (courseIdFilter) {
      if (!courseIds.includes(courseIdFilter)) {
        return NextResponse.json({ error: 'You are not enrolled in this course' }, { status: 403 })
      }
      courseIds = [courseIdFilter]
    }

    if (courseIds.length === 0) {
      return NextResponse.json({ courses: [], overall: summarizeAttendance([]) })
    }

    const { data: courses } = await adminClient.from('courses').select('*').in('id', courseIds)
    const courseMap = new Map(((courses || []) as Course[]).map((c) => [c.id, c]))

    const { data: attRows, error: attError } = await adminClient
      .from('attendance_records')
      .select('*')
      .eq('student_id', studentId)
      .in('course_id', courseIds)
      .order('attendance_date', { ascending: false })

    if (attError) {
      if (attError.message.includes('attendance_records')) {
        return NextResponse.json(
          { error: 'Attendance table not found. Run database/faculty-abilities.sql in Supabase.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: attError.message }, { status: 400 })
    }

    const allRecords = (attRows || []) as AttendanceRecord[]

    const coursesPayload = courseIds
      .map((cid) => {
        const course = courseMap.get(cid)
        if (!course) return null
        const records = allRecords.filter((r) => r.course_id === cid)
        return {
          course,
          summary: summarizeAttendance(records),
          records,
        }
      })
      .filter(Boolean)
      .sort((a, b) => (a!.course.code || '').localeCompare(b!.course.code || ''))

    const overall = summarizeAttendance(allRecords)

    return NextResponse.json({ courses: coursesPayload, overall })
  } catch (err) {
    console.error('GET /api/student/attendance:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
