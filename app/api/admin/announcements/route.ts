import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import {
  createAnnouncementLog,
  dispatchNotifications,
  getAudienceUserIds,
  type NotificationAudience,
} from '@/lib/notifications/dispatch'
import type { Announcement } from '@/lib/supabase/types'

export type SendAnnouncementBody = {
  title: string
  message: string
  audience: NotificationAudience
  type?: string
}

const VALID_AUDIENCES: NotificationAudience[] = ['all', 'students', 'faculty']

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { data, error } = await auth.ctx.adminClient
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      if (error.message.includes('announcements')) {
        return NextResponse.json(
          { error: 'Run database/announcements-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ announcements: (data || []) as Announcement[] })
  } catch (err) {
    console.error('GET /api/admin/announcements:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const body = (await request.json()) as SendAnnouncementBody

    if (!body.title?.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }
    if (!body.message?.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }
    if (!body.audience || !VALID_AUDIENCES.includes(body.audience)) {
      return NextResponse.json({ error: 'Invalid audience' }, { status: 400 })
    }

    const { adminClient, user } = auth.ctx
    const userIds = await getAudienceUserIds(adminClient, body.audience)

    const notificationType = body.type?.trim() || 'announcement'
    const announcement = await createAnnouncementLog(adminClient, {
      title: body.title.trim(),
      message: body.message.trim(),
      audience: body.audience,
      notificationType,
      createdBy: user.id,
      recipientCount: 0,
    })

    const { sent, errors } = await dispatchNotifications(adminClient, userIds, {
      title: body.title.trim(),
      message: body.message.trim(),
      type: notificationType,
      metadata: { announcementId: announcement.id },
    })

    await adminClient
      .from('announcements')
      .update({ recipient_count: sent })
      .eq('id', announcement.id)

    return NextResponse.json({
      success: true,
      sent,
      totalRecipients: userIds.length,
      announcement: { ...announcement, recipient_count: sent },
      warnings: errors.length > 0 ? errors : undefined,
    })
  } catch (err) {
    console.error('POST /api/admin/announcements:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
