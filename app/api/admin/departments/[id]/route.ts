import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { assignDepartmentHead } from '@/lib/departments/assign-head'
import type { CreateDepartmentBody } from '../route'
import type { Department, Faculty, UserProfile } from '@/lib/supabase/types'

export type UpdateDepartmentBody = Partial<CreateDepartmentBody>

async function enrichOne(
  adminClient: SupabaseClient,
  row: Department
): Promise<Department> {
  const [{ data: faculty }, headRes] = await Promise.all([
    adminClient.from('faculties').select('*').eq('id', row.faculty_id).maybeSingle(),
    row.head_user_id
      ? adminClient.from('user_profiles').select('*').eq('id', row.head_user_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  return {
    ...row,
    faculty: (faculty as Faculty) || undefined,
    head: (headRes.data as UserProfile) || undefined,
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as UpdateDepartmentBody
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }

    if (body.name !== undefined) updates.name = body.name.trim()
    if (body.description !== undefined) updates.description = body.description?.trim() || null

    if (body.code !== undefined) {
      const code = body.code.trim().toUpperCase()
      const { data: duplicate } = await auth.ctx.adminClient
        .from('departments')
        .select('id')
        .eq('code', code)
        .neq('id', params.id)
        .maybeSingle()
      if (duplicate) {
        return NextResponse.json({ error: 'A department with this code already exists' }, { status: 400 })
      }
      updates.code = code
    }

    if (body.facultyId !== undefined) {
      const { data: faculty } = await auth.ctx.adminClient
        .from('faculties')
        .select('id')
        .eq('id', body.facultyId)
        .single()
      if (!faculty) {
        return NextResponse.json({ error: 'Faculty not found' }, { status: 400 })
      }
      updates.faculty_id = body.facultyId
    }

    const { data: updated, error } = await auth.ctx.adminClient
      .from('departments')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    if (!updated) {
      return NextResponse.json({ error: 'Department not found' }, { status: 404 })
    }

    if (body.headUserId !== undefined) {
      const headResult = await assignDepartmentHead(
        auth.ctx.adminClient,
        params.id,
        body.headUserId
      )
      if (!headResult.ok) {
        return NextResponse.json({ error: headResult.error }, { status: 400 })
      }
    }

    const { data: fresh } = await auth.ctx.adminClient
      .from('departments')
      .select('*')
      .eq('id', params.id)
      .single()

    const department = await enrichOne(auth.ctx.adminClient, fresh as Department)

    return NextResponse.json({ success: true, department })
  } catch (err) {
    console.error('PATCH /api/admin/departments/[id]:', err)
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

    const { adminClient } = auth.ctx

    const [{ count: courseCount }, { count: studentCount }] = await Promise.all([
      adminClient
        .from('courses')
        .select('id', { count: 'exact', head: true })
        .eq('department_id', params.id),
      adminClient
        .from('user_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('department_id', params.id),
    ])

    if ((courseCount ?? 0) > 0 || (studentCount ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            'Cannot delete department with linked courses or students. Reassign them first.',
        },
        { status: 400 }
      )
    }

    const { error } = await adminClient.from('departments').delete().eq('id', params.id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE /api/admin/departments/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
