import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AuditLog } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const { searchParams } = new URL(request.url)
    const limit = Math.min(Number(searchParams.get('limit')) || 100, 500)
    const action = searchParams.get('action')?.trim()
    const targetUserId = searchParams.get('targetUserId')?.trim()

    let query = adminClient
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (action) query = query.eq('action', action)
    if (targetUserId) query = query.eq('target_user_id', targetUserId)

    const { data, error } = await query

    if (error) {
      if (error.message.includes('audit_logs')) {
        return NextResponse.json(
          { error: 'Run database/security-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ logs: (data || []) as AuditLog[] })
  } catch (err) {
    console.error('GET security audit:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
