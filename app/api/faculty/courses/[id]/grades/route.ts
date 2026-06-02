import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'
import { computeEnrollmentGrade } from '@/lib/faculty/grades'
import { logGradeChange } from '@/lib/faculty/grade-history'
import type { Enrollment, GradeHistory, UserProfile } from '@/lib/supabase/types'

type GradeUpdate = {
  enrollmentId: string
  midtermScore?: number | null
  finalScore?: number | null
  assignmentScore?: number | null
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

    const { data: enrollments, error } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('course_id', params.id)
      .neq('status', 'dropped')
      .order('enrolled_at')

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const rows = (enrollments || []) as Enrollment[]
    const studentIds = [...new Set(rows.map((e) => e.student_id))]
    let students: UserProfile[] = []
    if (studentIds.length > 0) {
      const { data } = await adminClient
        .from('user_profiles')
        .select('id, first_name, last_name, student_id, email')
        .in('id', studentIds)
      students = (data || []) as UserProfile[]
    }
    const studentMap = new Map(students.map((s) => [s.id, s]))

    const enrollmentIds = rows.map((e) => e.id)
    let history: GradeHistory[] = []
    if (enrollmentIds.length > 0) {
      const { data: hist } = await adminClient
        .from('grade_history')
        .select('*')
        .in('enrollment_id', enrollmentIds)
        .order('created_at', { ascending: false })
        .limit(200)
      history = (hist || []) as GradeHistory[]
    }

    return NextResponse.json({
      course: courseCheck.course,
      enrollments: rows.map((e) => ({ ...e, student: studentMap.get(e.student_id) })),
      history,
    })
  } catch (err) {
    console.error('GET faculty grades:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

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

    const body = (await request.json()) as { updates: GradeUpdate[] }
    if (!Array.isArray(body.updates) || body.updates.length === 0) {
      return NextResponse.json({ error: 'updates array is required' }, { status: 400 })
    }

    const results: Enrollment[] = []

    for (const item of body.updates) {
      const { data: existing, error: fetchErr } = await adminClient
        .from('enrollments')
        .select('*')
        .eq('id', item.enrollmentId)
        .eq('course_id', params.id)
        .single()

      if (fetchErr || !existing) {
        return NextResponse.json({ error: `Enrollment ${item.enrollmentId} not found` }, { status: 404 })
      }

      if (existing.grades_finalized) {
        return NextResponse.json(
          { error: 'Final grades already submitted for this course. Contact registration office to reopen.' },
          { status: 400 }
        )
      }

      const midterm =
        item.midtermScore !== undefined ? item.midtermScore : existing.midterm_score
      const final =
        item.finalScore !== undefined ? item.finalScore : existing.final_score
      const assignment =
        item.assignmentScore !== undefined ? item.assignmentScore : existing.assignment_score

      const computed = computeEnrollmentGrade(midterm, final, assignment)

      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      }
      if (item.midtermScore !== undefined) updates.midterm_score = item.midtermScore
      if (item.finalScore !== undefined) updates.final_score = item.finalScore
      if (item.assignmentScore !== undefined) updates.assignment_score = item.assignmentScore
      if (computed.letter) {
        updates.grade = computed.letter
        updates.grade_points = computed.gradePoints
      }

      const { data: updated, error: updateErr } = await adminClient
        .from('enrollments')
        .update(updates)
        .eq('id', item.enrollmentId)
        .select('*')
        .single()

      if (updateErr) {
        if (updateErr.message.includes('midterm_score')) {
          return NextResponse.json(
            { error: 'Run database/faculty-abilities.sql in Supabase first.' },
            { status: 500 }
          )
        }
        return NextResponse.json({ error: updateErr.message }, { status: 400 })
      }

      const trackFields: { field: string; old: unknown; new: unknown }[] = [
        { field: 'midterm_score', old: existing.midterm_score, new: updates.midterm_score },
        { field: 'final_score', old: existing.final_score, new: updates.final_score },
        { field: 'assignment_score', old: existing.assignment_score, new: updates.assignment_score },
        { field: 'grade', old: existing.grade, new: updates.grade },
      ]

      for (const t of trackFields) {
        if (t.new !== undefined && String(t.old ?? '') !== String(t.new ?? '')) {
          await logGradeChange(adminClient, {
            enrollmentId: item.enrollmentId,
            changedBy: user.id,
            fieldName: t.field,
            oldValue: t.old != null ? String(t.old) : null,
            newValue: t.new != null ? String(t.new) : null,
          })
        }
      }

      results.push(updated as Enrollment)
    }

    return NextResponse.json({ success: true, enrollments: results })
  } catch (err) {
    console.error('PATCH faculty grades:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
