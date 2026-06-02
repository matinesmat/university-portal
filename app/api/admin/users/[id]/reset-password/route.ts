import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'

type ResetPasswordBody = {
  newPassword: string
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const { adminClient } = auth.ctx
    const userId = params.id
    const body = (await request.json()) as ResetPasswordBody

    if (!body.newPassword || body.newPassword.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
    }

    const { data: profile, error: fetchError } = await adminClient
      .from('user_profiles')
      .select('role')
      .eq('id', userId)
      .single()

    if (fetchError || !profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (profile.role !== 'student' && profile.role !== 'faculty') {
      return NextResponse.json({ error: 'Password reset is not available for this account type' }, { status: 400 })
    }

    const { error: resetError } = await adminClient.auth.admin.updateUserById(userId, {
      password: body.newPassword,
    })

    if (resetError) {
      return NextResponse.json({ error: resetError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('POST /api/admin/users/[id]/reset-password:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
