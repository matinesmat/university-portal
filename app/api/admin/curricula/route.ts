import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AcademicLevel } from '@/lib/supabase/types'

export type CreateCurriculumBody = {
  departmentId: string
  name: string
  code: string
  academicLevel?: AcademicLevel
  description?: string
  totalSemesters?: number
  isActive?: boolean
}

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const departmentId = new URL(request.url).searchParams.get('departmentId')

    let query = adminClient.from('curricula').select('*').order('name')
    if (departmentId) query = query.eq('department_id', departmentId)

    const { data, error } = await query

    if (error) {
      if (error.message.includes('curricula')) {
        return NextResponse.json(
          { error: 'Run database/curriculum-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ curricula: data || [] })
  } catch (err) {
    console.error('GET /api/admin/curricula:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const body = (await request.json()) as CreateCurriculumBody

    if (!body.departmentId || !body.name?.trim() || !body.code?.trim()) {
      return NextResponse.json({ error: 'Department, name, and code are required' }, { status: 400 })
    }

    const { data: department, error: deptError } = await adminClient
      .from('departments')
      .select('id')
      .eq('id', body.departmentId)
      .single()

    if (deptError || !department) {
      return NextResponse.json({ error: 'Department not found' }, { status: 400 })
    }

    const code = body.code.trim().toUpperCase()

    const { data: created, error: insertError } = await adminClient
      .from('curricula')
      .insert([
        {
          department_id: body.departmentId,
          name: body.name.trim(),
          code,
          academic_level: body.academicLevel || 'undergraduate',
          description: body.description?.trim() || null,
          total_semesters: body.totalSemesters ?? 8,
          is_active: body.isActive ?? true,
        },
      ])
      .select('*')
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, curriculum: created })
  } catch (err) {
    console.error('POST /api/admin/curricula:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
