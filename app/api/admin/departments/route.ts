import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { assignDepartmentHead } from '@/lib/departments/assign-head'
import type { Department, Faculty, UserProfile } from '@/lib/supabase/types'

export type CreateDepartmentBody = {
  facultyId: string
  name: string
  code: string
  description?: string
  headUserId?: string | null
}

async function enrichDepartments(adminClient: SupabaseClient, rows: Department[]) {
  if (rows.length === 0) return []

  const facultyIds = [...new Set(rows.map((d) => d.faculty_id))]
  const headIds = [...new Set(rows.map((d) => d.head_user_id).filter(Boolean))] as string[]

  const [{ data: faculties }, { data: heads }] = await Promise.all([
    adminClient.from('faculties').select('*').in('id', facultyIds),
    headIds.length > 0
      ? adminClient.from('user_profiles').select('*').in('id', headIds)
      : Promise.resolve({ data: [] }),
  ])

  const facultyMap = new Map((faculties || []).map((f) => [f.id, f as Faculty]))
  const headMap = new Map((heads || []).map((h) => [h.id, h as UserProfile]))

  return rows.map((d) => ({
    ...d,
    faculty: facultyMap.get(d.faculty_id),
    head: d.head_user_id ? headMap.get(d.head_user_id) : undefined,
  }))
}

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const facultyId = new URL(request.url).searchParams.get('facultyId')

    let query = auth.ctx.adminClient.from('departments').select('*').order('name')
    if (facultyId) query = query.eq('faculty_id', facultyId)

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const departments = await enrichDepartments(
      auth.ctx.adminClient,
      (data || []) as Department[]
    )

    return NextResponse.json({ departments })
  } catch (err) {
    console.error('GET /api/admin/departments:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as CreateDepartmentBody

    if (!body.facultyId) {
      return NextResponse.json({ error: 'Faculty is required' }, { status: 400 })
    }
    if (!body.name?.trim()) {
      return NextResponse.json({ error: 'Department name is required' }, { status: 400 })
    }
    if (!body.code?.trim()) {
      return NextResponse.json({ error: 'Department code is required' }, { status: 400 })
    }

    const { data: faculty } = await auth.ctx.adminClient
      .from('faculties')
      .select('id')
      .eq('id', body.facultyId)
      .single()

    if (!faculty) {
      return NextResponse.json({ error: 'Faculty not found' }, { status: 400 })
    }

    const code = body.code.trim().toUpperCase()
    const { data: duplicate } = await auth.ctx.adminClient
      .from('departments')
      .select('id')
      .eq('code', code)
      .maybeSingle()

    if (duplicate) {
      return NextResponse.json({ error: 'A department with this code already exists' }, { status: 400 })
    }

    const { data: created, error } = await auth.ctx.adminClient
      .from('departments')
      .insert([
        {
          faculty_id: body.facultyId,
          name: body.name.trim(),
          code,
          description: body.description?.trim() || null,
        },
      ])
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    if (body.headUserId) {
      const headResult = await assignDepartmentHead(
        auth.ctx.adminClient,
        created.id as string,
        body.headUserId
      )
      if (!headResult.ok) {
        return NextResponse.json({ error: headResult.error }, { status: 400 })
      }
    }

    const [enriched] = await enrichDepartments(auth.ctx.adminClient, [
      created as Department,
    ])

    return NextResponse.json({ success: true, department: enriched })
  } catch (err) {
    console.error('POST /api/admin/departments:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
