import type { SupabaseClient } from '@supabase/supabase-js'

export async function logGradeChange(
  adminClient: SupabaseClient,
  params: {
    enrollmentId: string
    changedBy: string
    fieldName: string
    oldValue: string | null
    newValue: string | null
  }
) {
  if (params.oldValue === params.newValue) return

  await adminClient.from('grade_history').insert([
    {
      enrollment_id: params.enrollmentId,
      changed_by: params.changedBy,
      field_name: params.fieldName,
      old_value: params.oldValue,
      new_value: params.newValue,
    },
  ])
}
