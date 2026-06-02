import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AcademicLevel, FacultyRole } from '@/lib/supabase/types'

type UpdateUserBody = {
  firstName?: string
  lastName?: string
  phone?: string | null
  studentId?: string
  employeeId?: string
  departmentId?: string | null
  academicLevel?: AcademicLevel
  currentSemester?: number
  admissionYear?: number
  facultyRole?: FacultyRole | null
  title?: string | null
  officeLocation?: string | null
  officeHours?: string | null
  isActive?: boolean
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const userId = params.id
    const body = (await request.json()) as UpdateUserBody

    const { data: existing, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('id, role, email, student_id, employee_id')
      .eq('id', userId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (existing.role !== 'student' && existing.role !== 'faculty') {
      return NextResponse.json({ error: 'This account cannot be updated here' }, { status: 400 })
    }

    if (existing.role === 'student' && body.studentId?.trim()) {
      const { data: duplicate } = await adminClient
        .from('user_profiles')
        .select('id')
        .eq('student_id', body.studentId.trim())
        .neq('id', userId)
        .maybeSingle()

      if (duplicate) {
        return NextResponse.json({ error: 'This student number is already assigned' }, { status: 400 })
      }
    }

    if (existing.role === 'faculty' && body.employeeId?.trim()) {
      const { data: duplicate } = await adminClient
        .from('user_profiles')
        .select('id')
        .eq('employee_id', body.employeeId.trim())
        .neq('id', userId)
        .maybeSingle()

      if (duplicate) {
        return NextResponse.json({ error: 'This employee ID is already assigned' }, { status: 400 })
      }
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }

    if (body.firstName !== undefined) {
      if (!body.firstName.trim()) return NextResponse.json({ error: 'First name is required' }, { status: 400 })
      updates.first_name = body.firstName.trim()
    }
    if (body.lastName !== undefined) {
      if (!body.lastName.trim()) return NextResponse.json({ error: 'Last name is required' }, { status: 400 })
      updates.last_name = body.lastName.trim()
    }
    if (body.phone !== undefined) updates.phone = body.phone?.trim() || null
    if (body.departmentId !== undefined) updates.department_id = body.departmentId || null
    if (body.isActive !== undefined) updates.is_active = body.isActive

    if (existing.role === 'student') {
      if (body.studentId !== undefined) {
        if (!body.studentId.trim()) return NextResponse.json({ error: 'Student number is required' }, { status: 400 })
        updates.student_id = body.studentId.trim()
      }
      if (body.academicLevel !== undefined) updates.academic_level = body.academicLevel
      if (body.currentSemester !== undefined) updates.current_semester = body.currentSemester
      if (body.admissionYear !== undefined) updates.admission_year = body.admissionYear
    }

    if (existing.role === 'faculty') {
      if (body.employeeId !== undefined) {
        if (!body.employeeId.trim()) return NextResponse.json({ error: 'Employee ID is required' }, { status: 400 })
        updates.employee_id = body.employeeId.trim()
      }
      if (body.facultyRole !== undefined) updates.faculty_role = body.facultyRole
      if (body.title !== undefined) updates.title = body.title?.trim() || null
      if (body.officeLocation !== undefined) updates.office_location = body.officeLocation?.trim() || null
      if (body.officeHours !== undefined) updates.office_hours = body.officeHours?.trim() || null
    }

    const { data: updated, error: updateError } = await adminClient
      .from('user_profiles')
      .update(updates)
      .eq('id', userId)
      .select('*')
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    if (updates.first_name || updates.last_name) {
      await adminClient.auth.admin.updateUserById(userId, {
        user_metadata: {
          first_name: updates.first_name ?? undefined,
          last_name: updates.last_name ?? undefined,
        },
      })
    }

    return NextResponse.json({ success: true, user: updated })
  } catch (err) {
    console.error('PATCH /api/admin/users/[id]:', err)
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
    const userId = params.id

    const { data: existing, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('id, role')
      .eq('id', userId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (existing.role !== 'faculty') {
      return NextResponse.json({ error: 'Only teacher accounts can be removed here' }, { status: 400 })
    }

    await adminClient.from('advisor_assignments').delete().eq('advisor_id', userId)
    await adminClient.from('courses').update({ instructor_id: null }).eq('instructor_id', userId)

    const { error: updateError } = await adminClient
      .from('user_profiles')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', userId)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, message: 'Teacher removed (deactivated)' })
  } catch (err) {
    console.error('DELETE /api/admin/users/[id]:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
