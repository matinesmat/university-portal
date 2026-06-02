import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

export async function PATCH(
  request: Request,
  { params }: { params: { planId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as {
      semesterNumber?: number
      title?: string
      notes?: string | null
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (body.semesterNumber !== undefined) updates.semester_number = body.semesterNumber
    if (body.title !== undefined) updates.title = body.title?.trim() || null
    if (body.notes !== undefined) updates.notes = body.notes?.trim() || null

    const { data: updated, error } = await auth.ctx.adminClient
      .from('curriculum_semester_plans')
      .update(updates)
      .eq('id', params.planId)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, semesterPlan: updated })
  } catch (err) {
    console.error('PATCH semester-plan:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { planId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { error } = await auth.ctx.adminClient
      .from('curriculum_semester_plans')
      .delete()
      .eq('id', params.planId)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE semester-plan:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
