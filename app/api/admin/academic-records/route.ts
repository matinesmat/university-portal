import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { UserProfile } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const url = new URL(request.url)
    const departmentId = url.searchParams.get('departmentId')
    const search = url.searchParams.get('search')?.trim().toLowerCase()
    const graduationStatus = url.searchParams.get('graduationStatus')
    const academicStanding = url.searchParams.get('academicStanding')

    let query = adminClient
      .from('user_profiles')
      .select('*')
      .eq('role', 'student')
      .order('last_name')

    if (departmentId) query = query.eq('department_id', departmentId)
    if (graduationStatus) query = query.eq('graduation_status', graduationStatus)
    if (academicStanding) query = query.eq('academic_standing', academicStanding)

    const { data, error } = await query

    if (error) {
      if (error.message.includes('academic_standing') || error.message.includes('graduation_status')) {
        return NextResponse.json(
          { error: 'Run database/academic-records-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    let students = (data || []) as UserProfile[]

    if (search) {
      students = students.filter((s) => {
        const haystack = [s.first_name, s.last_name, s.email, s.student_id]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(search)
      })
    }

    return NextResponse.json({ students })
  } catch (err) {
    console.error('GET /api/admin/academic-records:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
