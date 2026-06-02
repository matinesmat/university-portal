import { createClient } from '@supabase/supabase-js'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { User } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

function getEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) throw new Error('Missing Supabase environment variables')
  return { url, anonKey }
}

/**
 * Resolve the logged-in user for API routes.
 * Supports Bearer token (browser localStorage session) and auth cookies.
 */
export async function getApiAuthContext(
  request: Request
): Promise<{ supabase: SupabaseClient | null; user: User | null }> {
  const { url, anonKey } = getEnv()
  const authHeader = request.headers.get('Authorization')
  const bearerToken =
    authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  if (bearerToken) {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(bearerToken)

    if (error || !user) {
      return { supabase: null, user: null }
    }

    const authedClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${bearerToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    return { supabase: authedClient, user }
  }

  const supabase = createServerSupabaseClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.user) {
    return { supabase: null, user: null }
  }

  return { supabase, user: session.user }
}
