import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import {
  ACTIVE_ENROLLMENT_STATUSES,
  assertEnrollmentCapacity,
  syncCourseEnrollmentCount,
} from '@/lib/enrollment/helpers'
import type { EnrollmentStatus } from '@/lib/supabase/types'

export type UpdateEnrollmentBody = {
  status?: EnrollmentStatus
  overrideLimit?: boolean
  notes?: string
}

const VALID_STATUSES: EnrollmentStatus[] = [
  'pending',
  'approved',
  'rejected',
  'dropped',
  'completed',
]

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const body = (await request.json()) as UpdateEnrollmentBody

    const { data: existing, error: fetchError } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('id', params.id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Enrollment not found' }, { status: 404 })
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.notes !== undefined) updates.notes = body.notes?.trim() || null
    if (body.overrideLimit !== undefined) updates.limit_override = body.overrideLimit

    const nextStatus = body.status
    const overrideLimit =
      body.overrideLimit !== undefined ? body.overrideLimit : Boolean(existing.limit_override)

    if (nextStatus !== undefined) {
      if (!VALID_STATUSES.includes(nextStatus)) {
        return NextResponse.json({ error: 'Invalid enrollment status' }, { status: 400 })
      }

      if (
        ACTIVE_ENROLLMENT_STATUSES.includes(nextStatus) &&
        !ACTIVE_ENROLLMENT_STATUSES.includes(existing.status as EnrollmentStatus)
      ) {
        const capacity = await assertEnrollmentCapacity(
          adminClient,
          existing.course_id as string,
          overrideLimit,
          params.id
        )
        if (!capacity.ok) {
          return NextResponse.json({ error: capacity.error }, { status: 400 })
        }
      }

      updates.status = nextStatus

      if (nextStatus === 'approved') {
        updates.approved_by = user.id
        updates.approved_at = new Date().toISOString()
        updates.dropped_at = null
      } else if (nextStatus === 'dropped') {
        updates.dropped_at = new Date().toISOString()
      } else if (nextStatus === 'rejected') {
        updates.dropped_at = null
      } else if (nextStatus === 'pending') {
        updates.approved_by = null
        updates.approved_at = null
        updates.dropped_at = null
      }
    } else if (
      body.overrideLimit === false &&
      ACTIVE_ENROLLMENT_STATUSES.includes(existing.status as EnrollmentStatus)
    ) {
      const capacity = await assertEnrollmentCapacity(
        adminClient,
        existing.course_id as string,
        false,
        params.id
      )
      if (!capacity.ok) {
        return NextResponse.json({ error: capacity.error }, { status: 400 })
      }
    }

    const { data: updated, error } = await adminClient
      .from('enrollments')
      .update(updates)
      .eq('id', params.id)
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    await syncCourseEnrollmentCount(adminClient, existing.course_id as string)

    return NextResponse.json({ success: true, enrollment: updated })
  } catch (err) {
    console.error('PATCH /api/admin/enrollments/[id]:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
