import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { CreateSemesterBody } from '../route'
import type { SemesterType } from '@/lib/supabase/types'

export type UpdateSemesterBody = Partial<CreateSemesterBody> & {
  openRegistration?: boolean
  closeRegistration?: boolean
}

const VALID_TYPES: SemesterType[] = ['fall', 'spring', 'summer']

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as UpdateSemesterBody
    const { adminClient } = auth.ctx

    const { data: existing, error: fetchError } = await adminClient
      .from('academic_semesters')
      .select('*')
      .eq('id', params.id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Semester not found' }, { status: 404 })
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.name !== undefined) updates.name = body.name.trim()
    if (body.academicYear !== undefined) updates.academic_year = body.academicYear
    if (body.semesterNumber !== undefined) updates.semester_number = body.semesterNumber
    if (body.semesterType !== undefined) {
      if (!VALID_TYPES.includes(body.semesterType)) {
        return NextResponse.json({ error: 'Invalid semester type' }, { status: 400 })
      }
      updates.semester_type = body.semesterType
    }
    if (body.termStart !== undefined) updates.term_start = body.termStart || null
    if (body.termEnd !== undefined) updates.term_end = body.termEnd || null
    if (body.registrationStart !== undefined) {
      updates.registration_start = body.registrationStart || null
    }
    if (body.registrationEnd !== undefined) updates.registration_end = body.registrationEnd || null
    if (body.notes !== undefined) updates.notes = body.notes?.trim() || null

    if (body.openRegistration) updates.registration_open = true
    if (body.closeRegistration) updates.registration_open = false
    if (body.registrationOpen !== undefined) updates.registration_open = body.registrationOpen

    if (body.isCurrent !== undefined) {
      updates.is_current = body.isCurrent
      if (body.isCurrent) {
        await adminClient
          .from('academic_semesters')
          .update({ is_current: false, updated_at: new Date().toISOString() })
          .eq('is_current', true)
          .neq('id', params.id)
      }
    }

    const { data: updated, error } = await adminClient
      .from('academic_semesters')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, semester: updated })
  } catch (err) {
    console.error('PATCH /api/admin/semesters/[id]:', err)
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
      .from('academic_semesters')
      .delete()
      .eq('id', params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE /api/admin/semesters/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
