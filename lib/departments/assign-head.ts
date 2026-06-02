import type { SupabaseClient } from '@supabase/supabase-js'

export async function assignDepartmentHead(
  adminClient: SupabaseClient,
  departmentId: string,
  headUserId: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: department, error: deptError } = await adminClient
    .from('departments')
    .select('id, head_user_id')
    .eq('id', departmentId)
    .single()

  if (deptError || !department) {
    return { ok: false, error: 'Department not found' }
  }

  const previousHeadId = department.head_user_id as string | null

  if (!headUserId) {
    const { error } = await adminClient
      .from('departments')
      .update({
        head_user_id: null,
        head_name: null,
        head_email: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', departmentId)

    if (error) return { ok: false, error: error.message }
    return { ok: true }
  }

  const { data: headUser, error: userError } = await adminClient
    .from('user_profiles')
    .select('id, role, first_name, last_name, email, department_id, faculty_role')
    .eq('id', headUserId)
    .single()

  if (userError || !headUser || headUser.role !== 'faculty') {
    return { ok: false, error: 'Department head must be an active faculty member' }
  }

  const headName = `${headUser.first_name} ${headUser.last_name}`.trim()

  const { error: deptUpdateError } = await adminClient
    .from('departments')
    .update({
      head_user_id: headUserId,
      head_name: headName,
      head_email: headUser.email,
      updated_at: new Date().toISOString(),
    })
    .eq('id', departmentId)

  if (deptUpdateError) {
    if (deptUpdateError.message.includes('head_user_id')) {
      return {
        ok: false,
        error: 'Run database/department-management.sql in Supabase first.',
      }
    }
    return { ok: false, error: deptUpdateError.message }
  }

  await adminClient
    .from('user_profiles')
    .update({
      department_id: departmentId,
      faculty_role: 'department_head',
      updated_at: new Date().toISOString(),
    })
    .eq('id', headUserId)

  if (previousHeadId && previousHeadId !== headUserId) {
    const { data: prev } = await adminClient
      .from('user_profiles')
      .select('faculty_role')
      .eq('id', previousHeadId)
      .single()

    if (prev?.faculty_role === 'department_head') {
      await adminClient
        .from('user_profiles')
        .update({
          faculty_role: 'instructor',
          updated_at: new Date().toISOString(),
        })
        .eq('id', previousHeadId)
    }
  }

  return { ok: true }
}
