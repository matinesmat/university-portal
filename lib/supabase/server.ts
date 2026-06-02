import { createRouteHandlerClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'
import type { Database } from './database.types'

/** Supabase client for Route Handlers / Server Components (uses session cookies). */
export function createServerSupabaseClient() {
  return createRouteHandlerClient<Database>({ cookies })
}
