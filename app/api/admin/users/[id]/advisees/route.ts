import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const advisorId = params.id

    const { data: advisor, error: advisorError } = await adminClient
      .from('user_profiles')
      .select('id, role, faculty_role')
      .eq('id', advisorId)
      .single()

    if (advisorError || !advisor || advisor.role !== 'faculty') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 })
    }

    const { data: assignments, error } = await adminClient
      .from('advisor_assignments')
      .select('*')
      .eq('advisor_id', advisorId)
      .order('created_at', { ascending: false })

    if (error) {
      if (error.message.includes('advisor_assignments')) {
        return NextResponse.json(
          { error: 'Advisor table not set up. Run database/faculty-management.sql in Supabase.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const studentIds = (assignments || []).map((a) => a.student_id)
    let students: unknown[] = []
    if (studentIds.length > 0) {
      const { data } = await adminClient.from('user_profiles').select('*').in('id', studentIds)
      students = data || []
    }

    const studentMap = new Map((students as { id: string }[]).map((s) => [s.id, s]))

    return NextResponse.json({
      assignments: (assignments || []).map((a) => ({
        ...a,
        student: studentMap.get(a.student_id),
      })),
    })
  } catch (err) {
    console.error('GET advisees:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const advisorId = params.id
    const body = (await request.json()) as { studentId: string }

    if (!body.studentId) {
      return NextResponse.json({ error: 'Student is required' }, { status: 400 })
    }

    const { data: advisor, error: advisorError } = await adminClient
      .from('user_profiles')
      .select('id, role, is_active, faculty_role')
      .eq('id', advisorId)
      .single()

    if (advisorError || !advisor || advisor.role !== 'faculty') {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 })
    }

    if (!advisor.is_active) {
      return NextResponse.json({ error: 'Cannot assign students to an inactive teacher' }, { status: 400 })
    }

    const canAdvise =
      advisor.faculty_role === 'advisor' ||
      advisor.faculty_role === 'instructor_advisor' ||
      advisor.faculty_role === 'department_head'

    if (!canAdvise) {
      return NextResponse.json(
        { error: 'Set this teacher\'s role to Advisor or Instructor & Advisor before assigning students' },
        { status: 400 }
      )
    }

    const { data: student, error: studentError } = await adminClient
      .from('user_profiles')
      .select('id, role, is_active')
      .eq('id', body.studentId)
      .single()

    if (studentError || !student || student.role !== 'student') {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    if (!student.is_active) {
      return NextResponse.json({ error: 'Cannot assign an inactive student' }, { status: 400 })
    }

    const { data: existing } = await adminClient
      .from('advisor_assignments')
      .select('id')
      .eq('student_id', body.studentId)
      .maybeSingle()

    if (existing) {
      const { error: reassignError } = await adminClient
        .from('advisor_assignments')
        .update({ advisor_id: advisorId, assigned_by: user.id })
        .eq('student_id', body.studentId)

      if (reassignError) {
        return NextResponse.json({ error: reassignError.message }, { status: 400 })
      }
      return NextResponse.json({ success: true, reassigned: true })
    }

    const { error: insertError } = await adminClient.from('advisor_assignments').insert([
      {
        advisor_id: advisorId,
        student_id: body.studentId,
        assigned_by: user.id,
      },
    ])

    if (insertError) {
      if (insertError.message.includes('advisor_assignments')) {
        return NextResponse.json(
          { error: 'Advisor table not set up. Run database/faculty-management.sql in Supabase.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('POST advisees:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const advisorId = params.id
    const studentId = new URL(request.url).searchParams.get('studentId')

    if (!studentId) {
      return NextResponse.json({ error: 'studentId query parameter is required' }, { status: 400 })
    }

    const { error } = await adminClient
      .from('advisor_assignments')
      .delete()
      .eq('advisor_id', advisorId)
      .eq('student_id', studentId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE advisees:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
