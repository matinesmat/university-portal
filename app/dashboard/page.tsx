'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase/client'
import { getDashboardPathForRole } from '@/lib/auth/roles'
import type { UserRole } from '@/lib/supabase/types'

export default function DashboardRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    const redirect = async () => {
      const supabase = createSupabaseClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session) {
        router.replace('/auth/login')
        return
      }

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('role')
        .eq('id', session.user.id)
        .single()

      router.replace(getDashboardPathForRole(profile?.role as UserRole))
    }
    redirect()
  }, [router])

  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 border-t-slate-800" />
    </div>
  )
}
