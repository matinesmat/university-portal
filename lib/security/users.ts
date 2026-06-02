import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserRole } from '@/lib/supabase/types'

export async function countActiveAdmins(adminClient: SupabaseClient): Promise<number> {
  const { count, error } = await adminClient
    .from('user_profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('is_active', true)

  if (error) throw new Error(error.message)
  return count || 0
}

export function validateRoleChangeBody(body: {
  role?: UserRole
  studentId?: string
  employeeId?: string
}): string | null {
  if (!body.role || !['student', 'faculty', 'admin'].includes(body.role)) {
    return 'Valid role is required (student, faculty, admin)'
  }
  if (body.role === 'student' && !body.studentId?.trim()) {
    return 'Student ID is required when assigning student role'
  }
  if (body.role === 'faculty' && !body.employeeId?.trim()) {
    return 'Employee ID is required when assigning faculty role'
  }
  return null
}
