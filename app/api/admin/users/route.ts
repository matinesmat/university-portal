import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AcademicLevel, UserRole, FacultyRole } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const role = new URL(request.url).searchParams.get('role') as UserRole | null
    const activeOnly = new URL(request.url).searchParams.get('active') === 'true'

    let query = auth.ctx.adminClient.from('user_profiles').select('*').order('last_name')
    if (role) query = query.eq('role', role)
    if (activeOnly) query = query.eq('is_active', true)

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ users: data || [] })
  } catch (err) {
    console.error('GET /api/admin/users:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export type CreateUserBody = {
  role: 'student' | 'faculty'
  email: string
  password: string
  firstName: string
  lastName: string
  phone?: string
  studentId?: string
  employeeId?: string
  departmentId?: string
  facultyRole?: FacultyRole
  title?: string
  officeLocation?: string
  officeHours?: string
  academicLevel?: AcademicLevel
  currentSemester?: number
  admissionYear?: number
}

function validateBody(body: CreateUserBody): string | null {
  if (!body.email?.trim()) return 'Email is required'
  if (!body.password || body.password.length < 8) return 'Password must be at least 8 characters'
  if (!body.firstName?.trim() || !body.lastName?.trim()) return 'First and last name are required'
  if (body.role !== 'student' && body.role !== 'faculty') return 'Role must be student or faculty'
  if (body.role === 'student' && !body.studentId?.trim()) return 'Student ID is required'
  if (body.role === 'faculty' && !body.employeeId?.trim()) return 'Employee ID is required'
  return null
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx

    const body = (await request.json()) as CreateUserBody
    const validationError = validateBody(body)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const email = body.email.trim().toLowerCase()

    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        first_name: body.firstName.trim(),
        last_name: body.lastName.trim(),
        role: body.role,
        created_by: 'admin',
      },
    })

    if (authError) {
      const message =
        authError.message === 'Database error creating new user'
          ? 'Database error creating new user. Run database/fix-admin-create-user.sql in Supabase SQL Editor, then try again.'
          : authError.message
      return NextResponse.json({ error: message }, { status: 400 })
    }

    if (!authData.user) {
      return NextResponse.json({ error: 'Failed to create auth user' }, { status: 500 })
    }

    const role: UserRole = body.role
    const profileRow: Record<string, unknown> = {
      id: authData.user.id,
      email,
      first_name: body.firstName.trim(),
      last_name: body.lastName.trim(),
      role,
      phone: body.phone?.trim() || null,
      department_id: body.departmentId || null,
      is_active: true,
      is_verified: true,
    }

    if (role === 'student') {
      profileRow.student_id = body.studentId!.trim()
      profileRow.academic_level = body.academicLevel || 'undergraduate'
      profileRow.current_semester = body.currentSemester ?? 1
      profileRow.admission_year = body.admissionYear ?? new Date().getFullYear()
    } else {
      profileRow.employee_id = body.employeeId!.trim()
      profileRow.faculty_role = body.facultyRole || 'instructor'
      profileRow.title = body.title?.trim() || null
      profileRow.office_location = body.officeLocation?.trim() || null
      profileRow.office_hours = body.officeHours?.trim() || null
    }

    const { error: insertError } = await adminClient
      .from('user_profiles')
      .upsert([profileRow], { onConflict: 'id' })

    if (insertError) {
      await adminClient.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      user: {
        id: authData.user.id,
        email,
        role,
        first_name: profileRow.first_name,
        last_name: profileRow.last_name,
      },
    })
  } catch (err) {
    console.error('POST /api/admin/users:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
