import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { RequirementType } from '@/lib/supabase/types'

export async function POST(
  request: Request,
  { params }: { params: { planId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as {
      courseId: string
      requirementType?: RequirementType
      sortOrder?: number
    }

    if (!body.courseId) {
      return NextResponse.json({ error: 'Course is required' }, { status: 400 })
    }

    const requirementType = body.requirementType === 'elective' ? 'elective' : 'required'

    const { data: created, error } = await auth.ctx.adminClient
      .from('curriculum_plan_courses')
      .insert([
        {
          semester_plan_id: params.planId,
          course_id: body.courseId,
          requirement_type: requirementType,
          sort_order: body.sortOrder ?? 0,
        },
      ])
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const { data: course } = await auth.ctx.adminClient
      .from('courses')
      .select('*')
      .eq('id', body.courseId)
      .single()

    return NextResponse.json({ success: true, planCourse: { ...created, course } })
  } catch (err) {
    console.error('POST plan course:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
