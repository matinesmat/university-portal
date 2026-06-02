import { NextResponse } from 'next/server'
import { requireRegistrationOffice } from '@/lib/auth/admin-api'
import { generateReport } from '@/lib/reports/aggregate'
import { REPORT_LABELS, type ReportType } from '@/lib/reports/constants'
import { reportToCsv, reportToHtml } from '@/lib/reports/export'

const VALID_TYPES: ReportType[] = [
  'overview',
  'students',
  'enrollments',
  'departments',
  'graduation',
  'financial',
]

export async function GET(request: Request) {
  try {
    const auth = await requireRegistrationOffice(request)
    if (!auth.ok) return auth.response

    const url = new URL(request.url)
    const type = (url.searchParams.get('type') || 'overview') as ReportType
    const format = url.searchParams.get('format') || 'json'
    const departmentId = url.searchParams.get('departmentId') || undefined
    const creditHourRate = url.searchParams.get('creditHourRate')
      ? Number(url.searchParams.get('creditHourRate'))
      : undefined

    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json({ error: 'Invalid report type' }, { status: 400 })
    }

    const data = await generateReport(auth.ctx.adminClient, type, {
      departmentId,
      creditHourRate,
    })

    if (!data) {
      return NextResponse.json({ error: 'Unknown report type' }, { status: 400 })
    }

    const payload = { type, ...data } as Record<string, unknown>

    if (format === 'csv') {
      const csv = reportToCsv(type, payload)
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${type}-report.csv"`,
        },
      })
    }

    if (format === 'html') {
      const html = reportToHtml(type, payload)
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `inline; filename="${type}-report.html"`,
        },
      })
    }

    return NextResponse.json({ report: payload, label: REPORT_LABELS[type] })
  } catch (err) {
    console.error('GET /api/admin/reports:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
