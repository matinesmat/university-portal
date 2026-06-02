import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { loadStudentAcademicRecord } from '@/lib/academic/load-record'
import { buildTranscriptHtml } from '@/lib/academic/transcript-html'

export async function GET(
  request: Request,
  { params }: { params: { studentId: string } }
) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const record = await loadStudentAcademicRecord(auth.ctx.adminClient, params.studentId)
    if (!record) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    }

    const generatedAt = new Date().toLocaleString('en-US', {
      dateStyle: 'long',
      timeStyle: 'short',
    })

    const html = buildTranscriptHtml(
      record.student,
      record.department,
      record.transcript,
      generatedAt
    )

    const url = new URL(request.url)
    const format = url.searchParams.get('format')

    if (format === 'json') {
      return NextResponse.json({
        html,
        student: record.student,
        transcript: record.transcript,
        generatedAt,
      })
    }

    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="transcript-${record.student.student_id || record.student.id}.html"`,
      },
    })
  } catch (err) {
    console.error('GET transcript:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
