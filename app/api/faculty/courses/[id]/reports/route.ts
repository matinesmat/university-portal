import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'
import { computePercentage } from '@/lib/faculty/grades'
import type { Enrollment, UserProfile } from '@/lib/supabase/types'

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

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'json'

    const { data: enrollments, error } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('course_id', params.id)
      .neq('status', 'dropped')

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const rows = (enrollments || []) as Enrollment[]
    const studentIds = rows.map((e) => e.student_id)
    const { data: students } = await adminClient
      .from('user_profiles')
      .select('id, first_name, last_name, student_id, email')
      .in('id', studentIds.length ? studentIds : ['00000000-0000-0000-0000-000000000000'])

    const studentMap = new Map(((students || []) as UserProfile[]).map((s) => [s.id, s]))

    const reportRows = rows.map((e) => {
      const s = studentMap.get(e.student_id)
      const pct = computePercentage(e.midterm_score, e.final_score, e.assignment_score)
      return {
        studentId: e.student_id,
        studentNumber: s?.student_id || '',
        name: s ? `${s.first_name} ${s.last_name}` : '',
        email: s?.email || '',
        midterm: e.midterm_score ?? '',
        final: e.final_score ?? '',
        assignment: e.assignment_score ?? '',
        percentage: pct ?? '',
        grade: e.grade || '',
        status: e.status,
        finalized: e.grades_finalized,
      }
    })

    const summary = {
      totalStudents: rows.length,
      graded: rows.filter((e) => e.grade).length,
      averagePercentage:
        reportRows.filter((r) => r.percentage !== '').length > 0
          ? Math.round(
              (reportRows.reduce((s, r) => s + Number(r.percentage || 0), 0) /
                reportRows.filter((r) => r.percentage !== '').length) *
                10
            ) / 10
          : null,
      finalized: rows.every((e) => e.grades_finalized),
    }

    if (format === 'csv') {
      const header = 'Student ID,Name,Email,Midterm,Final,Assignment,Percentage,Grade,Status,Finalized'
      const lines = reportRows.map(
        (r) =>
          `"${r.studentNumber}","${r.name}","${r.email}",${r.midterm},${r.final},${r.assignment},${r.percentage},${r.grade},${r.status},${r.finalized}`
      )
      const csv = [header, ...lines].join('\n')
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="${courseCheck.course.code}-grades.csv"`,
        },
      })
    }

    return NextResponse.json({ course: courseCheck.course, summary, rows: reportRows })
  } catch (err) {
    console.error('GET faculty reports:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
