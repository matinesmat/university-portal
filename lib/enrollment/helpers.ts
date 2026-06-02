import type { SupabaseClient } from '@supabase/supabase-js'
import type { EnrollmentStatus } from '@/lib/supabase/types'

export const ACTIVE_ENROLLMENT_STATUSES: EnrollmentStatus[] = ['pending', 'approved', 'completed']

export async function countActiveEnrollments(
  adminClient: SupabaseClient,
  courseId: string,
  excludeEnrollmentId?: string
): Promise<number> {
  let query = adminClient
    .from('enrollments')
    .select('id', { count: 'exact', head: true })
    .eq('course_id', courseId)
    .in('status', ACTIVE_ENROLLMENT_STATUSES)

  if (excludeEnrollmentId) {
    query = query.neq('id', excludeEnrollmentId)
  }

  const { count, error } = await query
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function getCourseCapacity(
  adminClient: SupabaseClient,
  courseId: string
): Promise<{ maxEnrollment: number; activeCount: number; seatsLeft: number }> {
  const { data: course, error } = await adminClient
    .from('courses')
    .select('max_enrollment')
    .eq('id', courseId)
    .single()

  if (error || !course) throw new Error('Course not found')

  const activeCount = await countActiveEnrollments(adminClient, courseId)
  const maxEnrollment = course.max_enrollment as number
  return {
    maxEnrollment,
    activeCount,
    seatsLeft: Math.max(0, maxEnrollment - activeCount),
  }
}

export async function assertEnrollmentCapacity(
  adminClient: SupabaseClient,
  courseId: string,
  overrideLimit: boolean,
  excludeEnrollmentId?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (overrideLimit) return { ok: true }

  const { maxEnrollment, activeCount } = await getCourseCapacity(adminClient, courseId)
  const count =
    excludeEnrollmentId != null
      ? await countActiveEnrollments(adminClient, courseId, excludeEnrollmentId)
      : activeCount

  if (count >= maxEnrollment) {
    return {
      ok: false,
      error: `Course is full (${maxEnrollment} seats). Enable "Override limit" to enroll anyway.`,
    }
  }
  return { ok: true }
}

export async function syncCourseEnrollmentCount(
  adminClient: SupabaseClient,
  courseId: string
): Promise<void> {
  const activeCount = await countActiveEnrollments(adminClient, courseId)
  const { error } = await adminClient
    .from('courses')
    .update({
      current_enrollment: activeCount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', courseId)

  if (error) throw new Error(error.message)
}
