import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { RequirementType } from '@/lib/supabase/types'

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as {
      requirementType?: RequirementType
      sortOrder?: number
    }

    const updates: Record<string, unknown> = {}
    if (body.requirementType !== undefined) updates.requirement_type = body.requirementType
    if (body.sortOrder !== undefined) updates.sort_order = body.sortOrder

    const { data: updated, error } = await auth.ctx.adminClient
      .from('curriculum_plan_courses')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, planCourse: updated })
  } catch (err) {
    console.error('PATCH plan-course:', err)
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

    const { error } = await auth.ctx.adminClient
      .from('curriculum_plan_courses')
      .delete()
      .eq('id', params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE plan-course:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
