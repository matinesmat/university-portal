import { NextResponse } from 'next/server'
import { getApiAuthContext } from '@/lib/auth/api-auth'
import { createAdminSupabaseClient } from '@/lib/supabase/client'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'

type AdminContext = {
  supabase: SupabaseClient
  user: User
  adminClient: SupabaseClient
}

type AdminContextResult =
  | { ok: true; ctx: AdminContext }
  | { ok: false; response: NextResponse }

export async function requireRegistrationOffice(request: Request): Promise<AdminContextResult> {
  const { supabase, user } = await getApiAuthContext(request)

  if (!supabase || !user) {
    return { ok: false, response: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) }
  }

  const { data: callerProfile, error: profileError } = await supabase
    .from('user_profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (profileError || callerProfile?.role !== 'admin' || !callerProfile?.is_active) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Only registration office can perform this action' }, { status: 403 }),
    }
  }

  try {
    const adminClient = createAdminSupabaseClient()
    return { ok: true, ctx: { supabase, user, adminClient } }
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            'Server missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local (never expose to the browser).',
        },
        { status: 500 }
      ),
    }
  }
}
