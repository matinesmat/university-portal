import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { CreateCourseBody } from '../route'

export type UpdateCourseBody = Partial<CreateCourseBody>

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const courseId = params.id
    const body = (await request.json()) as UpdateCourseBody

    const { data: existing, error: fetchError } = await adminClient
      .from('courses')
      .select('id, code')
      .eq('id', courseId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    if (body.code?.trim()) {
      const code = body.code.trim().toUpperCase()
      const { data: duplicate } = await adminClient
        .from('courses')
        .select('id')
        .eq('code', code)
        .neq('id', courseId)
        .maybeSingle()

      if (duplicate) {
        return NextResponse.json({ error: 'A course with this code already exists' }, { status: 400 })
      }
    }

    if (body.credits !== undefined && (body.credits < 1 || body.credits > 30)) {
      return NextResponse.json({ error: 'Credit hours must be between 1 and 30' }, { status: 400 })
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.code !== undefined) updates.code = body.code.trim().toUpperCase()
    if (body.name !== undefined) updates.name = body.name.trim()
    if (body.description !== undefined) updates.description = body.description?.trim() || null
    if (body.credits !== undefined) updates.credits = body.credits
    if (body.academicLevel !== undefined) updates.academic_level = body.academicLevel
    if (body.status !== undefined) updates.status = body.status
    if (body.maxEnrollment !== undefined) updates.max_enrollment = body.maxEnrollment
    if (body.minEnrollment !== undefined) updates.min_enrollment = body.minEnrollment
    if (body.semesterType !== undefined) updates.semester_type = body.semesterType
    if (body.academicYear !== undefined) updates.academic_year = body.academicYear
    if (body.semesterNumber !== undefined) updates.semester_number = body.semesterNumber
    if (body.prerequisitesRequired !== undefined) {
      updates.prerequisites_required = body.prerequisitesRequired
    }
    if (body.instructorId !== undefined) {
      if (body.instructorId) {
        const { data: instructor } = await adminClient
          .from('user_profiles')
          .select('id, role')
          .eq('id', body.instructorId)
          .single()

        if (!instructor || instructor.role !== 'faculty') {
          return NextResponse.json({ error: 'Invalid instructor' }, { status: 400 })
        }
      }
      updates.instructor_id = body.instructorId || null
    }

    if (body.departmentId !== undefined) {
      const { data: department, error: deptError } = await adminClient
        .from('departments')
        .select('id, faculty_id')
        .eq('id', body.departmentId)
        .single()

      if (deptError || !department) {
        return NextResponse.json({ error: 'Department not found' }, { status: 400 })
      }
      updates.department_id = body.departmentId
      updates.faculty_id = department.faculty_id
    }

    const { data: updated, error: updateError } = await adminClient
      .from('courses')
      .update(updates)
      .eq('id', courseId)
      .select('*')
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, course: updated })
  } catch (err) {
    console.error('PATCH /api/admin/courses/[id]:', err)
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

    const { adminClient } = auth.ctx
    const courseId = params.id

    const { data: existing, error: fetchError } = await adminClient
      .from('courses')
      .select('id')
      .eq('id', courseId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 })
    }

    const { count } = await adminClient
      .from('enrollments')
      .select('*', { count: 'exact', head: true })
      .eq('course_id', courseId)
      .neq('status', 'dropped')

    if (count && count > 0) {
      const { error: archiveError } = await adminClient
        .from('courses')
        .update({ status: 'archived', updated_at: new Date().toISOString() })
        .eq('id', courseId)

      if (archiveError) {
        return NextResponse.json({ error: archiveError.message }, { status: 400 })
      }
      return NextResponse.json({
        success: true,
        archived: true,
        message: 'Course has enrollments and was archived instead of deleted.',
      })
    }

    await adminClient.from('timetables').delete().eq('course_id', courseId)

    const { error: deleteError } = await adminClient.from('courses').delete().eq('id', courseId)

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, deleted: true })
  } catch (err) {
    console.error('DELETE /api/admin/courses/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
