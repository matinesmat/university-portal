import { NextResponse } from 'next/server'
import { buildAdvisingPlan } from '@/lib/advising/plan-engine'
import { requireAdvisorForStudent } from '@/lib/auth/require-advisor'

export async function GET(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireAdvisorForStudent(request, params.studentId)
    if (!auth.ok) return auth.response

    const plan = await buildAdvisingPlan(auth.ctx.adminClient, params.studentId)
    if (!plan) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    return NextResponse.json({ plan })
  } catch (err) {
    console.error('GET advising plan:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
