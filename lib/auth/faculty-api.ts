import { NextResponse } from 'next/server'
import { getApiAuthContext } from '@/lib/auth/api-auth'
import { createAdminSupabaseClient } from '@/lib/supabase/client'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Course } from '@/lib/supabase/types'

type FacultyContext = {
  supabase: SupabaseClient
  user: User
  adminClient: SupabaseClient
}

type FacultyResult =
  | { ok: true; ctx: FacultyContext }
  | { ok: false; response: NextResponse }

export async function requireFaculty(request: Request): Promise<FacultyResult> {
  const { supabase, user } = await getApiAuthContext(request)

  if (!supabase || !user) {
    return { ok: false, response: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) }
  }

  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (error || profile?.role !== 'faculty' || !profile?.is_active) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Only active teachers can perform this action' }, { status: 403 }),
    }
  }

  try {
    const adminClient = createAdminSupabaseClient()
    return { ok: true, ctx: { supabase, user, adminClient } }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Server configuration error' }, { status: 500 }),
    }
  }
}

export async function requireAssignedCourse(
  adminClient: SupabaseClient,
  courseId: string,
  instructorId: string
): Promise<{ ok: true; course: Course } | { ok: false; response: NextResponse }> {
  const { data: course, error } = await adminClient
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .single()

  if (error || !course) {
    return { ok: false, response: NextResponse.json({ error: 'Course not found' }, { status: 404 }) }
  }

  if (course.instructor_id !== instructorId) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'This course is not assigned to you' }, { status: 403 }),
    }
  }

  return { ok: true, course: course as Course }
}
