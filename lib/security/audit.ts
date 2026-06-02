import type { SupabaseClient } from '@supabase/supabase-js'

export type AuditLogInput = {
  actorId: string
  actorEmail?: string
  action: string
  entityType?: string
  entityId?: string
  targetUserId?: string
  details?: Record<string, unknown>
  ipAddress?: string | null
}

export function getClientIp(request: Request): string | null {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || null
  return request.headers.get('x-real-ip')
}

export async function logAudit(
  adminClient: SupabaseClient,
  input: AuditLogInput
): Promise<void> {
  const { error } = await adminClient.from('audit_logs').insert([
    {
      actor_id: input.actorId,
      actor_email: input.actorEmail || null,
      action: input.action,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
      target_user_id: input.targetUserId || null,
      details: input.details || {},
      ip_address: input.ipAddress || null,
    },
  ])

  if (error) {
    console.error('Failed to write audit log:', error.message)
  }
}
