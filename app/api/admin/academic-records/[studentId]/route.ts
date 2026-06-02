import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { loadStudentAcademicRecord } from '@/lib/academic/load-record'
import { suggestAcademicStanding } from '@/lib/academic/transcript'
import type { AcademicStanding, GraduationStatus } from '@/lib/supabase/types'

export type UpdateAcademicRecordBody = {
  academicStanding?: AcademicStanding
  graduationStatus?: GraduationStatus
  approveGraduation?: boolean
  markEligible?: boolean
  academicStandingNotes?: string
  graduationNotes?: string
}

const VALID_STANDINGS: AcademicStanding[] = [
  'good_standing',
  'probation',
  'warning',
  'suspension',
  'dean_list',
  'graduated',
]

const VALID_GRADUATION: GraduationStatus[] = [
  'not_eligible',
  'eligible',
  'pending_review',
  'approved',
  'denied',
]

export async function GET(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const record = await loadStudentAcademicRecord(auth.ctx.adminClient, params.studentId)
    if (!record) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const suggestedStanding = suggestAcademicStanding(record.transcript.cgpa)

    return NextResponse.json({ ...record, suggestedStanding })
  } catch (err) {
    console.error('GET /api/admin/academic-records/[studentId]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const body = (await request.json()) as UpdateAcademicRecordBody

    const { data: existing, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('id, role')
      .eq('id', params.studentId)
      .single()

    if (fetchError || !existing || existing.role !== 'student') {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.academicStanding !== undefined) {
      if (!VALID_STANDINGS.includes(body.academicStanding)) {
        return NextResponse.json({ error: 'Invalid academic standing' }, { status: 400 })
      }
      updates.academic_standing = body.academicStanding
    }

    if (body.graduationStatus !== undefined) {
      if (!VALID_GRADUATION.includes(body.graduationStatus)) {
        return NextResponse.json({ error: 'Invalid graduation status' }, { status: 400 })
      }
      updates.graduation_status = body.graduationStatus
    }

    if (body.markEligible) {
      updates.graduation_status = 'eligible'
    }

    if (body.approveGraduation) {
      updates.graduation_status = 'approved'
      updates.academic_standing = 'graduated'
      updates.graduation_approved_at = new Date().toISOString()
      updates.graduation_approved_by = user.id
    }

    if (body.academicStandingNotes !== undefined) {
      updates.academic_standing_notes = body.academicStandingNotes?.trim() || null
    }

    if (body.graduationNotes !== undefined) {
      updates.graduation_notes = body.graduationNotes?.trim() || null
    }

    const { data: updated, error } = await adminClient
      .from('user_profiles')
      .update(updates)
      .eq('id', params.studentId)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const record = await loadStudentAcademicRecord(adminClient, params.studentId)

    return NextResponse.json({
      success: true,
      student: updated,
      record,
    })
  } catch (err) {
    console.error('PATCH /api/admin/academic-records/[studentId]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
