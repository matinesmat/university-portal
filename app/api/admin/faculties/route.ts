import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { Faculty } from '@/lib/supabase/types'

export type CreateFacultyBody = {
  name: string
  code: string
  description?: string
  deanName?: string
  deanEmail?: string
}

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { data, error } = await auth.ctx.adminClient
      .from('faculties')
      .select('*')
      .order('name')

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ faculties: (data || []) as Faculty[] })
  } catch (err) {
    console.error('GET /api/admin/faculties:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as CreateFacultyBody
    if (!body.name?.trim()) {
      return NextResponse.json({ error: 'Faculty name is required' }, { status: 400 })
    }
    if (!body.code?.trim()) {
      return NextResponse.json({ error: 'Faculty code is required' }, { status: 400 })
    }

    const code = body.code.trim().toUpperCase()
    const { data: duplicate } = await auth.ctx.adminClient
      .from('faculties')
      .select('id')
      .eq('code', code)
      .maybeSingle()

    if (duplicate) {
      return NextResponse.json({ error: 'A faculty with this code already exists' }, { status: 400 })
    }

    const { data: created, error } = await auth.ctx.adminClient
      .from('faculties')
      .insert([
        {
          name: body.name.trim(),
          code,
          description: body.description?.trim() || null,
          dean_name: body.deanName?.trim() || null,
          dean_email: body.deanEmail?.trim() || null,
        },
      ])
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true, faculty: created })
  } catch (err) {
    console.error('POST /api/admin/faculties:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
