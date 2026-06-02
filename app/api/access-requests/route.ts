import { NextResponse } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase/client'

type SubmitBody = {
  firstName?: string
  lastName?: string
  email?: string
  requestedRole?: string
  departmentId?: string
  message?: string
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubmitBody

    const firstName = body.firstName?.trim()
    const lastName = body.lastName?.trim()
    const email = body.email?.trim().toLowerCase()
    const requestedRole = body.requestedRole?.trim()
    const message = body.message?.trim() || null
    const departmentId = body.departmentId?.trim() || null

    if (!firstName || !lastName) {
      return NextResponse.json({ error: 'First and last name are required' }, { status: 400 })
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 })
    }
    if (requestedRole !== 'student' && requestedRole !== 'faculty') {
      return NextResponse.json({ error: 'Role must be student or faculty' }, { status: 400 })
    }

    const adminClient = createAdminSupabaseClient()

    const { data: existingProfile } = await adminClient
      .from('user_profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    if (existingProfile) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in or contact the registration office.' },
        { status: 400 }
      )
    }

    const { data: pending } = await adminClient
      .from('access_requests')
      .select('id')
      .eq('email', email)
      .eq('status', 'pending')
      .maybeSingle()

    if (pending) {
      return NextResponse.json(
        { error: 'You already have a pending access request. The registration office will review it soon.' },
        { status: 400 }
      )
    }

    if (departmentId) {
      const { data: dept } = await adminClient
        .from('departments')
        .select('id')
        .eq('id', departmentId)
        .maybeSingle()
      if (!dept) {
        return NextResponse.json({ error: 'Invalid department selected' }, { status: 400 })
      }
    }

    const { data: inserted, error } = await adminClient
      .from('access_requests')
      .insert([
        {
          first_name: firstName,
          last_name: lastName,
          email,
          requested_role: requestedRole,
          department_id: departmentId,
          message,
          status: 'pending',
        },
      ])
      .select('*')
      .single()

    if (error) {
      if (error.message.includes('access_requests')) {
        return NextResponse.json(
          { error: 'Access requests table not found. Run database/access-requests.sql in Supabase.' },
          { status: 500 }
        )
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: 'Your access request was submitted. The registration office will review it and contact you.',
      request: inserted,
    })
  } catch (err) {
    console.error('POST /api/access-requests:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
