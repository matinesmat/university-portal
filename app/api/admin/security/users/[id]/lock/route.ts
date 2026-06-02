import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { getClientIp, logAudit } from '@/lib/security/audit'
import { countActiveAdmins } from '@/lib/security/users'

type LockBody = {
  locked: boolean
  reason?: string
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient, user: actor } = auth.ctx
    const targetId = params.id
    const body = (await request.json()) as LockBody

    if (typeof body.locked !== 'boolean') {
      return NextResponse.json({ error: 'locked (boolean) is required' }, { status: 400 })
    }

    if (targetId === actor.id && body.locked) {
      return NextResponse.json({ error: 'You cannot lock your own account' }, { status: 400 })
    }

    const { data: existing, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('id, role, email, first_name, last_name, is_active')
      .eq('id', targetId)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (body.locked && existing.role === 'admin' && existing.is_active) {
      const adminCount = await countActiveAdmins(adminClient)
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: 'Cannot lock the last active registration office account' },
          { status: 400 }
        )
      }
    }

    const now = new Date().toISOString()
    const profileUpdates: Record<string, unknown> = {
      is_active: !body.locked,
      updated_at: now,
      account_locked_at: body.locked ? now : null,
      lock_reason: body.locked ? body.reason?.trim() || null : null,
    }

    const { data: updated, error: updateError } = await adminClient
      .from('user_profiles')
      .update(profileUpdates)
      .eq('id', targetId)
      .select('*')
      .single()

    if (updateError) {
      if (updateError.message.includes('account_locked_at')) {
        return NextResponse.json(
          { error: 'Run database/security-management.sql in Supabase first.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    if (body.locked) {
      await adminClient.auth.admin.updateUserById(targetId, {
        ban_duration: '876000h',
      })
    } else {
      await adminClient.auth.admin.updateUserById(targetId, {
        ban_duration: 'none',
      })
    }

    const { data: actorProfile } = await adminClient
      .from('user_profiles')
      .select('email')
      .eq('id', actor.id)
      .single()

    await logAudit(adminClient, {
      actorId: actor.id,
      actorEmail: actorProfile?.email,
      action: body.locked ? 'user.locked' : 'user.unlocked',
      entityType: 'user',
      entityId: targetId,
      targetUserId: targetId,
      details: {
        reason: body.reason?.trim() || null,
        targetEmail: existing.email,
        targetName: `${existing.first_name} ${existing.last_name}`,
      },
      ipAddress: getClientIp(request),
    })

    return NextResponse.json({ success: true, user: updated })
  } catch (err) {
    console.error('PATCH security lock:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
