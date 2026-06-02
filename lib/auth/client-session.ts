import { createSupabaseClient } from '@/lib/supabase/client'

export async function getClientAccessToken(): Promise<string | null> {
  const supabase = createSupabaseClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  return session?.access_token ?? null
}

async function authenticatedFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await getClientAccessToken()
  if (!token) {
    throw new Error('Not authenticated. Please sign in again.')
  }

  return fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  })
}

export async function adminFetch(path: string, init?: RequestInit): Promise<Response> {
  return authenticatedFetch(path, init)
}

export async function facultyFetch(path: string, init?: RequestInit): Promise<Response> {
  return authenticatedFetch(path, init)
}

export async function studentFetch(path: string, init?: RequestInit): Promise<Response> {
  return authenticatedFetch(path, init)
}
