import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import type { AccessRequest } from '@/lib/supabase/types'

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const status = new URL(request.url).searchParams.get('status')

    let query = auth.ctx.adminClient
      .from('access_requests')
      .select('*, department:departments(id, name, code, faculty_id)')
      .order('created_at', { ascending: false })

    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      query = query.eq('status', status)
    }

    const { data, error } = await query
    if (error) {
      if (error.message.includes('access_requests')) {
        return NextResponse.json(
          { error: 'Access requests table not found. Run database/access-requests.sql in Supabase.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const requests = (data || []) as AccessRequest[]
    const pendingCount = requests.filter((r) => r.status === 'pending').length

    return NextResponse.json({ requests, pendingCount })
  } catch (err) {
    console.error('GET /api/admin/access-requests:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
