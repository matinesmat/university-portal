import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import {
  createAnnouncementLog,
  dispatchNotifications,
  getAudienceUserIds,
} from '@/lib/notifications/dispatch'
import {
  formatSemesterLabel,
  isSemesterRegistrationActive,
} from '@/lib/semester/registration-window'
import type { AcademicSemester } from '@/lib/supabase/types'

function formatDate(iso: string | undefined | null): string {
  if (!iso) return 'TBA'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user } = auth.ctx

    const { data: semesters, error: semError } = await adminClient
      .from('academic_semesters')
      .select('*')
      .eq('registration_open', true)
      .order('academic_year', { ascending: false })

    if (semError) {
      return NextResponse.json({ error: semError.message }, { status: 400 })
    }

    const openSemesters = ((semesters || []) as AcademicSemester[]).filter(
      isSemesterRegistrationActive
    )

    if (openSemesters.length === 0) {
      return NextResponse.json(
        {
          error:
            'No semester has registration open within its start/end dates. Open registration in Semester Management first.',
        },
        { status: 400 }
      )
    }

    const lines = openSemesters.map((s) => {
      const label = formatSemesterLabel(s)
      const end = formatDate(s.registration_end)
      return `• ${label}: register by ${end}`
    })

    const title = 'Course registration reminder'
    const message = [
      'Registration is open for the following term(s):',
      '',
      ...lines,
      '',
      'Log in to the portal to browse subjects and complete your enrollment before the deadline.',
    ].join('\n')

    const userIds = await getAudienceUserIds(adminClient, 'students')

    const announcement = await createAnnouncementLog(adminClient, {
      title,
      message,
      audience: 'students',
      notificationType: 'registration_reminder',
      createdBy: user.id,
      recipientCount: 0,
    })

    const { sent, errors } = await dispatchNotifications(adminClient, userIds, {
      title,
      message,
      type: 'registration_reminder',
      metadata: {
        announcementId: announcement.id,
        semesterIds: openSemesters.map((s) => s.id),
      },
    })

    await adminClient
      .from('announcements')
      .update({ recipient_count: sent })
      .eq('id', announcement.id)

    return NextResponse.json({
      success: true,
      sent,
      totalRecipients: userIds.length,
      semesters: openSemesters.map((s) => ({
        id: s.id,
        label: formatSemesterLabel(s),
        registrationEnd: s.registration_end,
      })),
      warnings: errors.length > 0 ? errors : undefined,
    })
  } catch (err) {
    console.error('POST /api/admin/announcements/registration-reminder:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
