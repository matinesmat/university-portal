import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { getClientIp, logAudit } from '@/lib/security/audit'
import { countActiveAdmins, validateRoleChangeBody } from '@/lib/security/users'
import type { UserRole } from '@/lib/supabase/types'

type RoleBody = {
  role: UserRole
  studentId?: string
  employeeId?: string
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user: actor } = auth.ctx
    const targetId = params.id
    const body = (await request.json()) as RoleBody

    const validationError = validateRoleChangeBody(body)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    if (targetId === actor.id) {
      return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 })
    }

    const { data: existing, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('id, role, email, first_name, last_name, student_id, employee_id, is_active, faculty_role')
      .eq('id', targetId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const previousRole = existing.role as UserRole
    const newRole = body.role

    if (previousRole === newRole) {
      return NextResponse.json({ error: 'User already has this role' }, { status: 400 })
    }

    if (previousRole === 'admin' && newRole !== 'admin') {
      const adminCount = await countActiveAdmins(adminClient)
      if (adminCount <= 1 && existing.is_active) {
        return NextResponse.json(
          { error: 'Cannot remove the last active registration office account' },
          { status: 400 }
        )
      }
    }

    const updates: Record<string, unknown> = {
      role: newRole,
      updated_at: new Date().toISOString(),
    }

    if (newRole === 'student') {
      updates.student_id = body.studentId!.trim()
      updates.employee_id = null
      updates.faculty_role = null
      updates.title = null
      updates.office_location = null
      updates.office_hours = null
    } else if (newRole === 'faculty') {
      updates.employee_id = body.employeeId!.trim()
      updates.student_id = null
      updates.academic_level = null
      updates.current_semester = null
      if (!existing.faculty_role) updates.faculty_role = 'instructor'
    } else {
      updates.student_id = null
      updates.employee_id = null
    }

    if (newRole === 'student' && body.studentId?.trim()) {
      const { data: dup } = await adminClient
        .from('user_profiles')
        .select('id')
        .eq('student_id', body.studentId.trim())
        .neq('id', targetId)
        .maybeSingle()
      if (dup) {
        return NextResponse.json({ error: 'Student ID already in use' }, { status: 400 })
      }
    }

    if (newRole === 'faculty' && body.employeeId?.trim()) {
      const { data: dup } = await adminClient
        .from('user_profiles')
        .select('id')
        .eq('employee_id', body.employeeId.trim())
        .neq('id', targetId)
        .maybeSingle()
      if (dup) {
        return NextResponse.json({ error: 'Employee ID already in use' }, { status: 400 })
      }
    }

    const { data: updated, error: updateError } = await adminClient
      .from('user_profiles')
      .update(updates)
      .eq('id', targetId)
      .select('*')
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    await adminClient.auth.admin.updateUserById(targetId, {
      user_metadata: { role: newRole },
    })

    const { data: actorProfile } = await adminClient
      .from('user_profiles')
      .select('email')
      .eq('id', actor.id)
      .single()

    await logAudit(adminClient, {
      actorId: actor.id,
      actorEmail: actorProfile?.email,
      action: 'user.role_changed',
      entityType: 'user',
      entityId: targetId,
      targetUserId: targetId,
      details: {
        previousRole,
        newRole,
        targetEmail: existing.email,
        targetName: `${existing.first_name} ${existing.last_name}`,
      },
      ipAddress: getClientIp(request),
    })

    return NextResponse.json({ success: true, user: updated })
  } catch (err) {
    console.error('PATCH security role:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
