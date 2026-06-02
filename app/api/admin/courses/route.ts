import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AcademicLevel, CourseStatus, SemesterType } from '@/lib/supabase/types'

export type CreateCourseBody = {
  code: string
  name: string
  description?: string
  credits: number
  departmentId: string
  academicLevel?: AcademicLevel
  status?: CourseStatus
  maxEnrollment?: number
  minEnrollment?: number
  semesterType?: SemesterType
  academicYear?: number
  semesterNumber?: number
  instructorId?: string | null
  prerequisitesRequired?: boolean
}

function validateCourseBody(body: CreateCourseBody, partial = false): string | null {
  if (!partial) {
    if (!body.code?.trim()) return 'Course code is required'
    if (!body.name?.trim()) return 'Course name is required'
    if (!body.departmentId) return 'Department is required'
  }
  if (body.code !== undefined && !body.code.trim()) return 'Course code is required'
  if (body.name !== undefined && !body.name.trim()) return 'Course name is required'
  if (body.credits !== undefined && (body.credits < 1 || body.credits > 30)) {
    return 'Credit hours must be between 1 and 30'
  }
  return null
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx
    const body = (await request.json()) as CreateCourseBody
    const validationError = validateCourseBody(body)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    const { data: department, error: deptError } = await adminClient
      .from('departments')
      .select('id, faculty_id')
      .eq('id', body.departmentId)
      .single()

    if (deptError || !department) {
      return NextResponse.json({ error: 'Department not found' }, { status: 400 })
    }

    const code = body.code.trim().toUpperCase()

    const { data: existing } = await adminClient
      .from('courses')
      .select('id')
      .eq('code', code)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ error: 'A course with this code already exists' }, { status: 400 })
    }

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

    const row = {
      code,
      name: body.name.trim(),
      description: body.description?.trim() || null,
      credits: body.credits,
      department_id: body.departmentId,
      faculty_id: department.faculty_id,
      academic_level: body.academicLevel || 'undergraduate',
      status: body.status || 'draft',
      max_enrollment: body.maxEnrollment ?? 30,
      min_enrollment: body.minEnrollment ?? null,
      current_enrollment: 0,
      semester_type: body.semesterType || 'fall',
      academic_year: body.academicYear ?? new Date().getFullYear(),
      semester_number: body.semesterNumber ?? 1,
      instructor_id: body.instructorId || null,
      prerequisites_required: body.prerequisitesRequired ?? false,
      created_by: user.id,
    }

    const { data: created, error: insertError } = await adminClient
      .from('courses')
      .insert([row])
      .select('*')
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, course: created })
  } catch (err) {
    console.error('POST /api/admin/courses:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
