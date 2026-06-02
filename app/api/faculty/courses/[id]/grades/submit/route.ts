import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const courseCheck = await requireAssignedCourse(adminClient, params.id, user.id)
    if (!courseCheck.ok) return courseCheck.response

    const now = new Date().toISOString()

    const { data: enrollments, error: fetchErr } = await adminClient
      .from('enrollments')
      .select('id, grade')
      .eq('course_id', params.id)
      .neq('status', 'dropped')

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 400 })

    const missing = (enrollments || []).filter((e) => !e.grade)
    if (missing.length > 0) {
      return NextResponse.json(
        {
          error: `${missing.length} student(s) still missing a final letter grade. Enter midterm/final scores first.`,
        },
        { status: 400 }
      )
    }

    const { error: updateErr } = await adminClient
      .from('enrollments')
      .update({
        grades_finalized: true,
        grades_submitted_at: now,
        grades_submitted_by: user.id,
        status: 'completed',
        updated_at: now,
      })
      .eq('course_id', params.id)
      .neq('status', 'dropped')

    if (updateErr) {
      if (updateErr.message.includes('grades_finalized')) {
        return NextResponse.json(
          { error: 'Run database/faculty-abilities.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: updateErr.message }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: 'Final grades submitted to the registration office.',
      submittedAt: now,
      count: enrollments?.length || 0,
    })
  } catch (err) {
    console.error('POST submit grades:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
