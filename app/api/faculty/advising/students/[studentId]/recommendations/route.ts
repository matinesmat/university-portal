import { NextResponse } from 'next/server'
import { buildAdvisingPlan } from '@/lib/advising/plan-engine'
import { requireAdvisorForStudent } from '@/lib/auth/require-advisor'

type Body = {
  courseIds: string[]
  advisorNote?: string
}

export async function GET(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireAdvisorForStudent(request, params.studentId)
    if (!auth.ok) return auth.response

    const { data, error } = await auth.ctx.adminClient
      .from('advising_course_recommendations')
      .select('*')
      .eq('student_id', params.studentId)
      .eq('advisor_id', auth.ctx.user.id)
      .order('created_at', { ascending: false })

    if (error) {
      if (error.message.includes('advising_course_recommendations')) {
        return NextResponse.json(
          { error: 'Run database/advising-recommendations.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ recommendations: data || [] })
  } catch (err) {
    console.error('GET student recommendations:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireAdvisorForStudent(request, params.studentId)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as Body
    if (!Array.isArray(body.courseIds) || body.courseIds.length === 0) {
      return NextResponse.json({ error: 'courseIds array is required' }, { status: 400 })
    }

    const plan = await buildAdvisingPlan(auth.ctx.adminClient, params.studentId)
    if (!plan) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const allowedIds = new Set(
      (plan.nextSemesterSuggested.length > 0 ? plan.nextSemesterSuggested : plan.suggested)
        .filter((s) => !s.alreadyEnrolled && !s.pendingRecommendation && s.prerequisitesMet)
        .map((s) => s.offeredCourseId)
    )

    const invalid = body.courseIds.filter((id) => !allowedIds.has(id))
    if (invalid.length > 0) {
      return NextResponse.json(
        {
          error:
            'One or more courses are not eligible for recommendation (check prerequisites, availability, or existing enrollment).',
          invalidCourseIds: invalid,
        },
        { status: 400 }
      )
    }

    const rows = body.courseIds.map((courseId) => ({
      advisor_id: auth.ctx.user.id,
      student_id: params.studentId,
      course_id: courseId,
      status: 'pending',
      target_semester_number: plan.targetSemesterNumber,
      advisor_note: body.advisorNote?.trim() || null,
      plan_snapshot: {
        suggestedAt: new Date().toISOString(),
        gpa: plan.warnings.gpa,
        passedCount: plan.summary.passedCount,
        courseIds: body.courseIds,
      },
      updated_at: new Date().toISOString(),
    }))

    const { data, error } = await auth.ctx.adminClient
      .from('advising_course_recommendations')
      .insert(rows)
      .select('*')

    if (error) {
      if (error.message.includes('advising_course_recommendations')) {
        return NextResponse.json(
          { error: 'Run database/advising-recommendations.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    await auth.ctx.adminClient.from('advisor_academic_notes').insert([
      {
        advisor_id: auth.ctx.user.id,
        student_id: params.studentId,
        note_type: 'course_suggestion',
        content:
          body.advisorNote?.trim() ||
          `Submitted ${body.courseIds.length} course recommendation(s) to registration office for approval.`,
        metadata: { recommendationIds: (data || []).map((r) => r.id) },
      },
    ])

    return NextResponse.json({
      success: true,
      message: 'Recommendations submitted to registration office for approval.',
      recommendations: data,
    })
  } catch (err) {
    console.error('POST student recommendations:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
