import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'
import type { AttendanceRecord } from '@/lib/supabase/types'

type MarkBody = {
  date: string
  records: { studentId: string; status: 'present' | 'absent' | 'late' | 'excused'; notes?: string }[]
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const courseCheck = await requireAssignedCourse(adminClient, params.id, user.id)
    if (!courseCheck.ok) return courseCheck.response

    const { searchParams } = new URL(request.url)
    const date = searchParams.get('date')

    let query = adminClient
      .from('attendance_records')
      .select('*')
      .eq('course_id', params.id)
      .order('attendance_date', { ascending: false })

    if (date) query = query.eq('attendance_date', date)

    const { data, error } = await query.limit(500)

    if (error) {
      if (error.message.includes('attendance_records')) {
        return NextResponse.json(
          { error: 'Run database/faculty-abilities.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ records: (data || []) as AttendanceRecord[] })
  } catch (err) {
    console.error('GET faculty attendance:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireFaculty(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const courseCheck = await requireAssignedCourse(adminClient, params.id, user.id)
    if (!courseCheck.ok) return courseCheck.response

    const body = (await request.json()) as MarkBody
    if (!body.date || !Array.isArray(body.records)) {
      return NextResponse.json({ error: 'date and records are required' }, { status: 400 })
    }

    const rows = body.records.map((r) => ({
      course_id: params.id,
      student_id: r.studentId,
      attendance_date: body.date,
      status: r.status,
      notes: r.notes?.trim() || null,
      marked_by: user.id,
      updated_at: new Date().toISOString(),
    }))

    const { data, error } = await adminClient
      .from('attendance_records')
      .upsert(rows, { onConflict: 'course_id,student_id,attendance_date' })
      .select('*')

    if (error) {
      if (error.message.includes('attendance_records')) {
        return NextResponse.json(
          { error: 'Run database/faculty-abilities.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, records: data })
  } catch (err) {
    console.error('POST faculty attendance:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
