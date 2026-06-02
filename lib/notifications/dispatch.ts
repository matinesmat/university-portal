import type { SupabaseClient } from '@supabase/supabase-js'

export type NotificationAudience = 'all' | 'students' | 'faculty'

export type DispatchPayload = {
  title: string
  message: string
  type: string
  metadata?: Record<string, unknown>
}

const CHUNK_SIZE = 100

export async function getAudienceUserIds(
  adminClient: SupabaseClient,
  audience: NotificationAudience
): Promise<string[]> {
  let query = adminClient
    .from('user_profiles')
    .select('id')
    .eq('is_active', true)

  if (audience === 'students') query = query.eq('role', 'student')
  else if (audience === 'faculty') query = query.eq('role', 'faculty')
  else query = query.in('role', ['student', 'faculty'])

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data || []).map((r) => r.id as string)
}

export async function dispatchNotifications(
  adminClient: SupabaseClient,
  userIds: string[],
  payload: DispatchPayload
): Promise<{ sent: number; errors: string[] }> {
  if (userIds.length === 0) {
    return { sent: 0, errors: [] }
  }

  const errors: string[] = []
  let sent = 0

  for (let i = 0; i < userIds.length; i += CHUNK_SIZE) {
    const slice = userIds.slice(i, i + CHUNK_SIZE)
    const rows = slice.map((userId) => ({
      user_id: userId,
      type: payload.type,
      title: payload.title,
      message: payload.message,
      is_read: false,
      is_email_sent: false,
      metadata: payload.metadata || null,
    }))

    const { error } = await adminClient.from('notifications').insert(rows)
    if (error) {
      errors.push(error.message)
      if (error.message.includes('notifications')) {
        throw new Error(
          'Notifications table not found. Ensure notifications exists in Supabase.'
        )
      }
    } else {
      sent += slice.length
    }
  }

  return { sent, errors }
}

export async function createAnnouncementLog(
  adminClient: SupabaseClient,
  params: {
    title: string
    message: string
    audience: NotificationAudience
    notificationType: string
    createdBy: string
    recipientCount: number
  }
) {
  const { data, error } = await adminClient
    .from('announcements')
    .insert([
      {
        title: params.title,
        message: params.message,
        audience: params.audience,
        notification_type: params.notificationType,
        created_by: params.createdBy,
        recipient_count: params.recipientCount,
      },
    ])
    .select('*')
    .single()

  if (error) {
    if (error.message.includes('announcements')) {
      throw new Error('Run database/announcements-management.sql in Supabase first.')
    }
    throw new Error(error.message)
  }

  return data
}
