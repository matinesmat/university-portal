import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { assertEnrollmentCapacity, syncCourseEnrollmentCount } from '@/lib/enrollment/helpers'

type PatchBody = {
  action: 'approve' | 'reject'
  reviewNote?: string
  overrideLimit?: boolean
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const body = (await request.json()) as PatchBody

    if (body.action !== 'approve' && body.action !== 'reject') {
      return NextResponse.json({ error: 'action must be approve or reject' }, { status: 400 })
    }

    const { data: rec, error: fetchErr } = await adminClient
      .from('advising_course_recommendations')
      .select('*')
      .eq('id', params.id)
      .single()

    if (fetchErr || !rec) {
      return NextResponse.json({ error: 'Recommendation not found' }, { status: 404 })
    }

    if (rec.status !== 'pending') {
      return NextResponse.json({ error: 'Recommendation already processed' }, { status: 400 })
    }

    const now = new Date().toISOString()

    if (body.action === 'reject') {
      const { data: updated, error } = await adminClient
        .from('advising_course_recommendations')
        .update({
          status: 'rejected',
          reviewed_by: user.id,
          reviewed_at: now,
          review_note: body.reviewNote?.trim() || null,
          updated_at: now,
        })
        .eq('id', params.id)
        .select('*')
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ success: true, recommendation: updated })
    }

    const capacity = await assertEnrollmentCapacity(
      adminClient,
      rec.course_id as string,
      !!body.overrideLimit
    )
    if (!capacity.ok) {
      return NextResponse.json({ error: capacity.error }, { status: 400 })
    }

    const { data: existing } = await adminClient
      .from('enrollments')
      .select('id, status')
      .eq('student_id', rec.student_id)
      .eq('course_id', rec.course_id)
      .maybeSingle()

    if (existing && existing.status !== 'dropped') {
      return NextResponse.json(
        { error: 'Student is already enrolled in this course' },
        { status: 400 }
      )
    }

    if (existing?.status === 'dropped') {
      await adminClient
        .from('enrollments')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: now,
          dropped_at: null,
          updated_at: now,
        })
        .eq('id', existing.id)
    } else {
      const { error: enrollErr } = await adminClient.from('enrollments').insert([
        {
          student_id: rec.student_id,
          course_id: rec.course_id,
          status: 'approved',
          approved_by: user.id,
          approved_at: now,
        },
      ])
      if (enrollErr) {
        return NextResponse.json({ error: enrollErr.message }, { status: 400 })
      }
    }

    await syncCourseEnrollmentCount(adminClient, rec.course_id as string)

    const { data: updated, error: updateErr } = await adminClient
      .from('advising_course_recommendations')
      .update({
        status: 'approved',
        reviewed_by: user.id,
        reviewed_at: now,
        review_note: body.reviewNote?.trim() || null,
        updated_at: now,
      })
      .eq('id', params.id)
      .select('*')
      .single()

    if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 })

    return NextResponse.json({
      success: true,
      message: 'Recommendation approved and student enrolled.',
      recommendation: updated,
    })
  } catch (err) {
    console.error('PATCH advising recommendation:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
