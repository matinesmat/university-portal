import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { data: rows, error } = await auth.ctx.adminClient
      .from('prerequisites')
      .select('*')
      .eq('course_id', params.id)

    if (error) {
      if (error.message.includes('prerequisites')) {
        return NextResponse.json(
          { error: 'Run database/curriculum-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const prereqIds = (rows || []).map((r) => r.prerequisite_course_id)
    let courses: unknown[] = []
    if (prereqIds.length > 0) {
      const { data } = await auth.ctx.adminClient.from('courses').select('*').in('id', prereqIds)
      courses = data || []
    }

    const courseMap = new Map((courses as { id: string }[]).map((c) => [c.id, c]))

    return NextResponse.json({
      prerequisites: (rows || []).map((r) => ({
        ...r,
        prerequisite_course: courseMap.get(r.prerequisite_course_id),
      })),
    })
  } catch (err) {
    console.error('GET prerequisites:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const courseId = params.id
    const body = (await request.json()) as {
      prerequisiteCourseId: string
      isMandatory?: boolean
      minimumGrade?: string
    }

    if (!body.prerequisiteCourseId) {
      return NextResponse.json({ error: 'Prerequisite course is required' }, { status: 400 })
    }

    if (body.prerequisiteCourseId === courseId) {
      return NextResponse.json({ error: 'A course cannot be its own prerequisite' }, { status: 400 })
    }

    const { data: created, error } = await auth.ctx.adminClient
      .from('prerequisites')
      .insert([
        {
          course_id: courseId,
          prerequisite_course_id: body.prerequisiteCourseId,
          is_mandatory: body.isMandatory ?? true,
          minimum_grade: body.minimumGrade || 'D',
        },
      ])
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    await auth.ctx.adminClient
      .from('courses')
      .update({ prerequisites_required: true })
      .eq('id', courseId)

    return NextResponse.json({ success: true, prerequisite: created })
  } catch (err) {
    console.error('POST prerequisites:', err)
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

    const prereqId = new URL(request.url).searchParams.get('prerequisiteId')
    if (!prereqId) {
      return NextResponse.json({ error: 'prerequisiteId query parameter is required' }, { status: 400 })
    }

    const { error } = await auth.ctx.adminClient.from('prerequisites').delete().eq('id', prereqId)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    const { count } = await auth.ctx.adminClient
      .from('prerequisites')
      .select('*', { count: 'exact', head: true })
      .eq('course_id', params.id)

    if (!count) {
      await auth.ctx.adminClient
        .from('courses')
        .update({ prerequisites_required: false })
        .eq('id', params.id)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('DELETE prerequisites:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
