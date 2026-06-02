import { NextResponse } from 'next/server'
import { requireFaculty } from '@/lib/auth/faculty-api'
import { canAssignAdvisees } from '@/lib/auth/faculty-roles'
import { isAdvisorForStudent } from '@/lib/advising/verify-advisee'

type AdvisorResult = Awaited<ReturnType<typeof requireFaculty>>

export async function requireAdvisor(request: Request): Promise<AdvisorResult> {
  const auth = await requireFaculty(request)
  if (!auth.ok) return auth

  const { supabase, user } = auth.ctx

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('faculty_role')
    .eq('id', user.id)
    .single()

  if (!canAssignAdvisees(profile?.faculty_role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Your account is not configured as an advisor. Contact the registration office.' },
        { status: 403 }
      ),
    }
  }

  return auth
}

export async function requireAdvisorForStudent(
  request: Request,
  studentId: string
): Promise<AdvisorResult> {
  const auth = await requireAdvisor(request)
  if (!auth.ok) return auth

  const isAssigned = await isAdvisorForStudent(auth.ctx.adminClient, auth.ctx.user.id, studentId)
  if (!isAssigned) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'This student is not assigned to you as an advisee' },
        { status: 403 }
      ),
    }
  }

  return auth
}
