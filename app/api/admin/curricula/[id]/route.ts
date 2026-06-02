import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { CurriculumSemesterPlan, CurriculumPlanCourse, Course } from '@/lib/supabase/types'
import type { CreateCurriculumBody } from '../route'

export type UpdateCurriculumBody = Partial<CreateCurriculumBody>

async function loadCurriculumDetail(adminClient: SupabaseClient, id: string) {
  const { data: curriculum, error } = await adminClient.from('curricula').select('*').eq('id', id).single()

  if (error || !curriculum) return { error: 'Curriculum not found', status: 404 as const }

  const { data: plans } = await adminClient
    .from('curriculum_semester_plans')
    .select('*')
    .eq('curriculum_id', id)
    .order('semester_number')

  const semesterPlans = (plans || []) as CurriculumSemesterPlan[]
  const planIds = semesterPlans.map((p) => p.id)
  let planCourses: CurriculumPlanCourse[] = []

  if (planIds.length > 0) {
    const { data: pc } = await adminClient
      .from('curriculum_plan_courses')
      .select('*')
      .in('semester_plan_id', planIds)
      .order('sort_order')

    planCourses = (pc || []) as CurriculumPlanCourse[]
  }

  const courseIds = [...new Set(planCourses.map((pc) => pc.course_id))]
  let courses: Course[] = []
  if (courseIds.length > 0) {
    const { data: c } = await adminClient.from('courses').select('*').in('id', courseIds)
    courses = (c || []) as Course[]
  }

  const courseMap = new Map(courses.map((c) => [c.id, c]))

  const semesters = semesterPlans.map((plan) => ({
    ...plan,
    courses: planCourses
      .filter((pc) => pc.semester_plan_id === plan.id)
      .map((pc) => ({
        ...pc,
        course: courseMap.get(pc.course_id),
      })),
  }))

  return { curriculum, semesters }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const result = await loadCurriculumDetail(auth.ctx.adminClient, params.id)
    if ('error' in result && result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json(result)
  } catch (err) {
    console.error('GET /api/admin/curricula/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const body = (await request.json()) as UpdateCurriculumBody

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (body.name !== undefined) updates.name = body.name.trim()
    if (body.code !== undefined) updates.code = body.code.trim().toUpperCase()
    if (body.departmentId !== undefined) updates.department_id = body.departmentId
    if (body.academicLevel !== undefined) updates.academic_level = body.academicLevel
    if (body.description !== undefined) updates.description = body.description?.trim() || null
    if (body.totalSemesters !== undefined) updates.total_semesters = body.totalSemesters
    if (body.isActive !== undefined) updates.is_active = body.isActive

    const { data: updated, error } = await adminClient
      .from('curricula')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, curriculum: updated })
  } catch (err) {
    console.error('PATCH /api/admin/curricula/[id]:', err)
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

    const { error } = await auth.ctx.adminClient.from('curricula').delete().eq('id', params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE /api/admin/curricula/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
