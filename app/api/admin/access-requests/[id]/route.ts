import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

type PatchBody = {
  status?: 'approved' | 'rejected'
  adminNotes?: string
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as PatchBody
    const status = body.status

    if (status !== 'approved' && status !== 'rejected') {
      return NextResponse.json({ error: 'Status must be approved or rejected' }, { status: 400 })
    }

    const { data: existing, error: fetchError } = await auth.ctx.adminClient
      .from('access_requests')
      .select('*')
      .eq('id', params.id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Access request not found' }, { status: 404 })
    }

    const now = new Date().toISOString()
    const { data: updated, error } = await auth.ctx.adminClient
      .from('access_requests')
      .update({
        status,
        admin_notes: body.adminNotes?.trim() || existing.admin_notes || null,
        reviewed_by: auth.ctx.user.id,
        reviewed_at: now,
      })
      .eq('id', params.id)
      .select('*, department:departments(id, name, code, faculty_id)')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, request: updated })
  } catch (err) {
    console.error('PATCH /api/admin/access-requests/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
