import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'pending'

    let query = auth.ctx.adminClient
      .from('advising_course_recommendations')
      .select('*')
      .order('created_at', { ascending: false })

    if (status !== 'all') {
      query = query.eq('status', status)
    }

    const { data, error } = await query.limit(200)

    if (error) {
      if (error.message.includes('advising_course_recommendations')) {
        return NextResponse.json(
          { error: 'Run database/advising-recommendations.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const rows = data || []
    const studentIds = [...new Set(rows.map((r) => r.student_id as string))]
    const advisorIds = [...new Set(rows.map((r) => r.advisor_id as string))]
    const courseIds = [...new Set(rows.map((r) => r.course_id as string))]

    const [studentsRes, advisorsRes, coursesRes] = await Promise.all([
      studentIds.length
        ? auth.ctx.adminClient
            .from('user_profiles')
            .select('id, first_name, last_name, email, student_id')
            .in('id', studentIds)
        : Promise.resolve({ data: [] }),
      advisorIds.length
        ? auth.ctx.adminClient
            .from('user_profiles')
            .select('id, first_name, last_name, email')
            .in('id', advisorIds)
        : Promise.resolve({ data: [] }),
      courseIds.length
        ? auth.ctx.adminClient
            .from('courses')
            .select('id, code, name, credits, max_enrollment, current_enrollment, status')
            .in('id', courseIds)
        : Promise.resolve({ data: [] }),
    ])

    const studentMap = new Map((studentsRes.data || []).map((s) => [s.id, s]))
    const advisorMap = new Map((advisorsRes.data || []).map((a) => [a.id, a]))
    const courseMap = new Map((coursesRes.data || []).map((c) => [c.id, c]))

    const recommendations = rows.map((r) => ({
      ...r,
      student: studentMap.get(r.student_id as string),
      advisor: advisorMap.get(r.advisor_id as string),
      course: courseMap.get(r.course_id as string),
    }))

    return NextResponse.json({ recommendations })
  } catch (err) {
    console.error('GET admin advising recommendations:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
