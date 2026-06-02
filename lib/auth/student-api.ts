import { NextResponse } from 'next/server'
import { getApiAuthContext } from '@/lib/auth/api-auth'
import { createAdminSupabaseClient } from '@/lib/supabase/client'
import type { SupabaseClient, User } from '@supabase/supabase-js'

type StudentContext = {
  supabase: SupabaseClient
  user: User
  adminClient: SupabaseClient
}

type StudentResult =
  | { ok: true; ctx: StudentContext }
  | { ok: false; response: NextResponse }

export async function requireStudent(request: Request): Promise<StudentResult> {
  const { supabase, user } = await getApiAuthContext(request)

  if (!supabase || !user) {
    return { ok: false, response: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) }
  }

  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (error || profile?.role !== 'student' || !profile?.is_active) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Only active students can access this resource' }, { status: 403 }),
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
