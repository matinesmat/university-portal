import { NextResponse } from 'next/server'
import { requireFaculty } from '@/lib/auth/faculty-api'
import { canAssignAdvisees } from '@/lib/auth/faculty-roles'
import type { AdvisorAssignment, UserProfile } from '@/lib/supabase/types'

const GPA_WARNING_THRESHOLD = 2.0

export async function GET(request: Request) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user, supabase } = auth.ctx

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('faculty_role')
      .eq('id', user.id)
      .single()

    if (!canAssignAdvisees(profile?.faculty_role)) {
      return NextResponse.json(
        { error: 'Your account is not configured as an advisor. Contact the registration office.' },
        { status: 403 }
      )
    }

    const { data: assignments, error } = await adminClient
      .from('advisor_assignments')
      .select('*')
      .eq('advisor_id', user.id)

    if (error) {
      if (error.message.includes('advisor_assignments')) {
        return NextResponse.json(
          { error: 'Advisor assignments table not found. Run database/faculty-management.sql.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const studentIds = (assignments || []).map((a) => a.student_id)
    let students: UserProfile[] = []
    if (studentIds.length > 0) {
      const { data, error: studentsError } = await adminClient
        .from('user_profiles')
        .select('*')
        .in('id', studentIds)
        .eq('role', 'student')

      if (studentsError) {
        console.error('GET faculty advising — load students:', studentsError.message)
      }
      students = (data || []) as UserProfile[]
    }

    const advisees = (assignments || []).map((a: AdvisorAssignment) => {
      const student = students.find((s) => s.id === a.student_id)
      const gpa = student?.gpa ?? student?.cgpa ?? null
      const needsWarning = gpa != null && gpa < GPA_WARNING_THRESHOLD
      return {
        assignment: a,
        student,
        gpa,
        needsWarning,
      }
    })

    const { data: notes } = await adminClient
      .from('advisor_academic_notes')
      .select('*')
      .eq('advisor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)

    return NextResponse.json({
      advisees,
      warnings: advisees.filter((a) => a.needsWarning),
      recentNotes: notes || [],
      gpaThreshold: GPA_WARNING_THRESHOLD,
    })
  } catch (err) {
    console.error('GET faculty advising:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user, supabase } = auth.ctx

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('faculty_role')
      .eq('id', user.id)
      .single()

    if (!canAssignAdvisees(profile?.faculty_role)) {
      return NextResponse.json({ error: 'Not an advisor account' }, { status: 403 })
    }

    const body = (await request.json()) as {
      studentId: string
      noteType: 'note' | 'warning' | 'course_suggestion' | 'plan_approval'
      content: string
      metadata?: Record<string, unknown>
      notifyStudent?: boolean
    }

    if (!body.studentId || !body.content?.trim()) {
      return NextResponse.json({ error: 'studentId and content are required' }, { status: 400 })
    }

    const { data: assignment } = await adminClient
      .from('advisor_assignments')
      .select('id')
      .eq('advisor_id', user.id)
      .eq('student_id', body.studentId)
      .maybeSingle()

    if (!assignment) {
      return NextResponse.json({ error: 'This student is not your advisee' }, { status: 403 })
    }

    const { data: note, error } = await adminClient
      .from('advisor_academic_notes')
      .insert([
        {
          advisor_id: user.id,
          student_id: body.studentId,
          note_type: body.noteType || 'note',
          content: body.content.trim(),
          metadata: body.metadata || {},
        },
      ])
      .select('*')
      .single()

    if (error) {
      if (error.message.includes('advisor_academic_notes')) {
        return NextResponse.json(
          { error: 'Run database/faculty-abilities.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (body.notifyStudent && (body.noteType === 'warning' || body.noteType === 'course_suggestion')) {
      const { dispatchNotifications } = await import('@/lib/notifications/dispatch')
      await dispatchNotifications(adminClient, [body.studentId], {
        title: body.noteType === 'warning' ? 'Academic warning from your advisor' : 'Advisor course suggestion',
        message: body.content.trim(),
        type: body.noteType === 'warning' ? 'academic_warning' : 'advisor_message',
        metadata: { advisorId: user.id, noteId: note.id },
      })
    }

    return NextResponse.json({ success: true, note })
  } catch (err) {
    console.error('POST faculty advising:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
