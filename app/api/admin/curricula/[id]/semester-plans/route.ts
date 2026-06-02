import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const curriculumId = params.id
    const body = (await request.json()) as {
      semesterNumber: number
      title?: string
      notes?: string
    }

    if (!body.semesterNumber || body.semesterNumber < 1) {
      return NextResponse.json({ error: 'Semester number is required' }, { status: 400 })
    }

    const { data: curriculum } = await adminClient
      .from('curricula')
      .select('id, total_semesters')
      .eq('id', curriculumId)
      .single()

    if (!curriculum) {
      return NextResponse.json({ error: 'Curriculum not found' }, { status: 404 })
    }

    if (body.semesterNumber > curriculum.total_semesters) {
      return NextResponse.json(
        { error: `Semester number cannot exceed ${curriculum.total_semesters}` },
        { status: 400 }
      )
    }

    const { data: created, error } = await adminClient
      .from('curriculum_semester_plans')
      .insert([
        {
          curriculum_id: curriculumId,
          semester_number: body.semesterNumber,
          title: body.title?.trim() || `Semester ${body.semesterNumber}`,
          notes: body.notes?.trim() || null,
        },
      ])
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, semesterPlan: created })
  } catch (err) {
    console.error('POST semester-plans:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
