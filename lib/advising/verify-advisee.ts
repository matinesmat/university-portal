import type { SupabaseClient } from '@supabase/supabase-js'

export async function isAdvisorForStudent(
  adminClient: SupabaseClient,
  advisorId: string,
  studentId: string
): Promise<boolean> {
  const { data } = await adminClient
    .from('advisor_assignments')
    .select('id')
    .eq('advisor_id', advisorId)
    .eq('student_id', studentId)
    .maybeSingle()

  return !!data
}
