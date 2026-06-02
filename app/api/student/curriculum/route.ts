import { NextResponse } from 'next/server'
import { requireStudent } from '@/lib/auth/student-api'
import { buildAdvisingPlan } from '@/lib/advising/plan-engine'

export async function GET(request: Request) {
  try {
    const auth = await requireStudent(request)
    if (!auth.ok) return auth.response

    const plan = await buildAdvisingPlan(auth.ctx.adminClient, auth.ctx.user.id)
    if (!plan) {
      return NextResponse.json({ error: 'Student profile not found' }, { status: 404 })
    }

    return NextResponse.json({ plan })
  } catch (err) {
    console.error('GET /api/student/curriculum:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
