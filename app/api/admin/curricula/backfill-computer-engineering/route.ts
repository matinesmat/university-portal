import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { backfillComputerEngineeringCurriculum } from '@/lib/advising/ce-curriculum-plan'

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json().catch(() => ({}))) as {
      departmentId?: string
      publishOfferings?: boolean
    }

    const result = await backfillComputerEngineeringCurriculum(auth.ctx.adminClient, {
      departmentId: body.departmentId,
      publishOfferings: body.publishOfferings ?? true,
    })

    return NextResponse.json({
      success: true,
      message: `CE curriculum synced: ${result.totalPlanCourses} plan courses (${result.planCoursesAdded} added), ${result.coursesPublished} published for advising.`,
      result,
    })
  } catch (err) {
    console.error('POST backfill CE curriculum:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 400 }
    )
  }
}
