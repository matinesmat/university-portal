import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { PERMISSION_KEYS, type PermissionKey } from '@/lib/security/constants'
import { getClientIp, logAudit } from '@/lib/security/audit'
import {
  fetchUserPermissionOverrides,
  resolveEffectivePermissions,
  saveUserPermissionOverrides,
} from '@/lib/security/permissions'
import type { UserRole } from '@/lib/supabase/types'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const userId = params.id

    const { data: profile, error } = await adminClient
      .from('user_profiles')
      .select('id, role, email, first_name, last_name')
      .eq('id', userId)
      .single()

    if (error || !profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const overrides = await fetchUserPermissionOverrides(adminClient, userId)
    const permissions = resolveEffectivePermissions(profile.role as UserRole, overrides)

    return NextResponse.json({
      user: profile,
      permissions,
      overrides,
    })
  } catch (err) {
    console.error('GET security permissions:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}

type PutBody = {
  permissions: { key: PermissionKey; granted: boolean | null }[]
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user: actor } = auth.ctx
    const userId = params.id
    const body = (await request.json()) as PutBody

    if (!Array.isArray(body.permissions)) {
      return NextResponse.json({ error: 'permissions array is required' }, { status: 400 })
    }

    for (const item of body.permissions) {
      if (!PERMISSION_KEYS.includes(item.key)) {
        return NextResponse.json({ error: `Invalid permission: ${item.key}` }, { status: 400 })
      }
    }

    const { data: profile, error } = await adminClient
      .from('user_profiles')
      .select('id, role, email, first_name, last_name')
      .eq('id', userId)
      .single()

    if (error || !profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const previousOverrides = await fetchUserPermissionOverrides(adminClient, userId)
    await saveUserPermissionOverrides(adminClient, userId, actor.id, body.permissions)

    const overrides = await fetchUserPermissionOverrides(adminClient, userId)
    const permissions = resolveEffectivePermissions(profile.role as UserRole, overrides)

    const { data: actorProfile } = await adminClient
      .from('user_profiles')
      .select('email')
      .eq('id', actor.id)
      .single()

    await logAudit(adminClient, {
      actorId: actor.id,
      actorEmail: actorProfile?.email,
      action: 'user.permissions_updated',
      entityType: 'user',
      entityId: userId,
      targetUserId: userId,
      details: {
        targetEmail: profile.email,
        previousOverrideCount: previousOverrides.length,
        newOverrideCount: overrides.length,
        changes: body.permissions,
      },
      ipAddress: getClientIp(request),
    })

    return NextResponse.json({ success: true, permissions, overrides })
  } catch (err) {
    console.error('PUT security permissions:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
