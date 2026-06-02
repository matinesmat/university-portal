import { NextResponse } from 'next/server'
import { requireFaculty } from '@/lib/auth/faculty-api'
import type { Course } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx

    const { data, error } = await adminClient
      .from('courses')
      .select('*')
      .eq('instructor_id', user.id)
      .order('code')

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ courses: (data || []) as Course[] })
  } catch (err) {
    console.error('GET /api/faculty/courses:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
