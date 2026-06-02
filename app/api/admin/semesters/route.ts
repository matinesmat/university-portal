import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AcademicSemester, SemesterType } from '@/lib/supabase/types'

export type CreateSemesterBody = {
  name: string
  academicYear: number
  semesterType: SemesterType
  semesterNumber?: number
  termStart?: string | null
  termEnd?: string | null
  registrationStart?: string | null
  registrationEnd?: string | null
  registrationOpen?: boolean
  isCurrent?: boolean
  notes?: string
}

const VALID_TYPES: SemesterType[] = ['fall', 'spring', 'summer']

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { data, error } = await auth.ctx.adminClient
      .from('academic_semesters')
      .select('*')
      .order('academic_year', { ascending: false })
      .order('semester_type')

    if (error) {
      if (error.message.includes('academic_semesters')) {
        return NextResponse.json(
          { error: 'Run database/semester-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ semesters: (data || []) as AcademicSemester[] })
  } catch (err) {
    console.error('GET /api/admin/semesters:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as CreateSemesterBody

    if (!body.name?.trim()) {
      return NextResponse.json({ error: 'Semester name is required' }, { status: 400 })
    }
    if (!body.academicYear || body.academicYear < 2000) {
      return NextResponse.json({ error: 'Valid academic year is required' }, { status: 400 })
    }
    if (!body.semesterType || !VALID_TYPES.includes(body.semesterType)) {
      return NextResponse.json({ error: 'Invalid semester type' }, { status: 400 })
    }

    const { adminClient } = auth.ctx

    if (body.isCurrent) {
      await adminClient
        .from('academic_semesters')
        .update({ is_current: false, updated_at: new Date().toISOString() })
        .eq('is_current', true)
    }

    const { data: created, error } = await adminClient
      .from('academic_semesters')
      .insert([
        {
          name: body.name.trim(),
          academic_year: body.academicYear,
          semester_type: body.semesterType,
          semester_number: body.semesterNumber ?? 1,
          term_start: body.termStart || null,
          term_end: body.termEnd || null,
          registration_start: body.registrationStart || null,
          registration_end: body.registrationEnd || null,
          registration_open: body.registrationOpen ?? false,
          is_current: body.isCurrent ?? false,
          notes: body.notes?.trim() || null,
        },
      ])
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, semester: created })
  } catch (err) {
    console.error('POST /api/admin/semesters:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
