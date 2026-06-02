import { NextResponse } from 'next/server'
import { requireAssignedCourse, requireFaculty } from '@/lib/auth/faculty-api'
import { dispatchNotifications } from '@/lib/notifications/dispatch'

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

    const { data, error } = await adminClient
      .from('course_announcements')
      .select('*')
      .eq('course_id', params.id)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      if (error.message.includes('course_announcements')) {
        return NextResponse.json(
          { error: 'Run database/faculty-abilities.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ announcements: data || [] })
  } catch (err) {
    console.error('GET course announcements:', err)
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

    const body = (await request.json()) as {
      title: string
      message: string
      type?: 'update' | 'warning' | 'general'
    }

    if (!body.title?.trim() || !body.message?.trim()) {
      return NextResponse.json({ error: 'Title and message are required' }, { status: 400 })
    }

    const course = courseCheck.course
    const announcementType = body.type || 'update'

    const { data: enrollmentRows } = await adminClient
      .from('enrollments')
      .select('student_id')
      .eq('course_id', params.id)
      .eq('status', 'approved')

    const studentIds = [...new Set((enrollmentRows || []).map((e) => e.student_id as string))]

    const { data: announcement, error: annError } = await adminClient
      .from('course_announcements')
      .insert([
        {
          course_id: params.id,
          author_id: user.id,
          title: body.title.trim(),
          message: body.message.trim(),
          announcement_type: announcementType,
          recipient_count: studentIds.length,
        },
      ])
      .select('*')
      .single()

    if (annError) {
      return NextResponse.json(
        { error: annError.message.includes('course_announcements') ? 'Run database/faculty-abilities.sql first.' : annError.message },
        { status: 400 }
      )
    }

    const notifType =
      announcementType === 'warning' ? 'academic_warning' : 'course_announcement'

    const { sent } = await dispatchNotifications(adminClient, studentIds, {
      title: `[${course.code}] ${body.title.trim()}`,
      message: body.message.trim(),
      type: notifType,
      metadata: { courseId: params.id, announcementId: announcement.id },
    })

    await adminClient
      .from('course_announcements')
      .update({ recipient_count: sent })
      .eq('id', announcement.id)

    return NextResponse.json({ success: true, sent, announcement })
  } catch (err) {
    console.error('POST course announcements:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
