import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { CreateFacultyBody } from '../route'

export type UpdateFacultyBody = Partial<CreateFacultyBody>

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as UpdateFacultyBody
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }

    if (body.name !== undefined) updates.name = body.name.trim()
    if (body.description !== undefined) updates.description = body.description?.trim() || null
    if (body.deanName !== undefined) updates.dean_name = body.deanName?.trim() || null
    if (body.deanEmail !== undefined) updates.dean_email = body.deanEmail?.trim() || null

    if (body.code !== undefined) {
      const code = body.code.trim().toUpperCase()
      const { data: duplicate } = await auth.ctx.adminClient
        .from('faculties')
        .select('id')
        .eq('code', code)
        .neq('id', params.id)
        .maybeSingle()
      if (duplicate) {
        return NextResponse.json({ error: 'A faculty with this code already exists' }, { status: 400 })
      }
      updates.code = code
    }

    const { data: updated, error } = await auth.ctx.adminClient
      .from('faculties')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    if (!updated) {
      return NextResponse.json({ error: 'Faculty not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, faculty: updated })
  } catch (err) {
    console.error('PATCH /api/admin/faculties/[id]:', err)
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

    const { count } = await auth.ctx.adminClient
      .from('departments')
      .select('id', { count: 'exact', head: true })
      .eq('faculty_id', params.id)

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Cannot delete faculty with existing departments. Remove departments first.' },
        { status: 400 }
      )
    }

    const { error } = await auth.ctx.adminClient.from('faculties').delete().eq('id', params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE /api/admin/faculties/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
