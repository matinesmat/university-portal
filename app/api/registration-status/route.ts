import { NextResponse } from 'next/server'
import { getApiAuthContext } from '@/lib/auth/api-auth'
import { isSemesterRegistrationActive } from '@/lib/semester/registration-window'
import type { AcademicSemester } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const { supabase, user } = await getApiAuthContext(request)
    if (!supabase || !user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const { data, error } = await supabase
      .from('academic_semesters')
      .select('*')
      .order('academic_year', { ascending: false })

    if (error) {
      return NextResponse.json(
        { registrationOpen: false, semesters: [], message: 'Semester calendar not configured' },
        { status: 200 }
      )
    }

    const semesters = (data || []) as AcademicSemester[]
    const active = semesters.filter(isSemesterRegistrationActive)
    const current = semesters.find((s) => s.is_current)

    return NextResponse.json({
      registrationOpen: active.length > 0,
      activeSemesters: active,
      currentSemester: current || null,
      semesters,
    })
  } catch (err) {
    console.error('GET /api/registration-status:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
