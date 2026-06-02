'use client'

import { useCallback, useEffect, useState } from 'react'
import { getAllDepartments } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import {
  DEFAULT_CREDIT_HOUR_RATE,
  REPORT_LABELS,
  type ReportType,
} from '@/lib/reports/constants'
import type { Department } from '@/lib/supabase/types'
import {
  BarChart3,
  Loader2,
  Download,
  FileText,
  Users,
  ClipboardList,
  Building2,
  GraduationCap,
  DollarSign,
  RefreshCw,
} from 'lucide-react'

const REPORT_TYPES: ReportType[] = [
  'students',
  'enrollments',
  'departments',
  'graduation',
  'financial',
]

const REPORT_ICONS: Record<ReportType, typeof Users> = {
  overview: BarChart3,
  students: Users,
  enrollments: ClipboardList,
  departments: Building2,
  graduation: GraduationCap,
  financial: DollarSign,
}

export default function AdminReportsPage() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [overview, setOverview] = useState<Record<string, number> | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState<ReportType | null>(null)
  const [preview, setPreview] = useState<{ type: ReportType; data: Record<string, unknown> } | null>(
    null
  )
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [creditRate, setCreditRate] = useState(DEFAULT_CREDIT_HOUR_RATE)

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const loadOverview = useCallback(async () => {
    const res = await adminFetch('/api/admin/reports?type=overview')
    const data = await res.json()
    if (res.ok && data.report) {
      setOverview(data.report as Record<string, number>)
    }
  }, [])

  useEffect(() => {
    Promise.all([getAllDepartments(), loadOverview()]).then(([depts]) => {
      setDepartments(depts)
      setLoading(false)
    })
  }, [loadOverview])

  const buildParams = (type: ReportType, format: string) => {
    const params = new URLSearchParams({ type, format })
    if (departmentFilter && type !== 'departments') {
      params.set('departmentId', departmentFilter)
    }
    if (type === 'financial') {
      params.set('creditHourRate', String(creditRate))
    }
    return params.toString()
  }

  const generateReport = async (type: ReportType) => {
    setGenerating(type)
    try {
      const res = await adminFetch(`/api/admin/reports?${buildParams(type, 'json')}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to generate report')
      setPreview({ type, data: data.report })
      showMsg('success', `${REPORT_LABELS[type]} generated.`)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to generate')
    } finally {
      setGenerating(null)
    }
  }

  const downloadReport = async (type: ReportType, format: 'csv' | 'html') => {
    setGenerating(type)
    try {
      const res = await adminFetch(`/api/admin/reports?${buildParams(type, format)}`)
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Download failed')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      if (format === 'html') {
        window.open(url, '_blank', 'noopener,noreferrer')
      } else {
        const a = document.createElement('a')
        a.href = url
        a.download = `${type}-report.csv`
        a.click()
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Download failed')
    } finally {
      setGenerating(null)
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Analytics</h1>
            <p className="text-slate-600">
              Student, enrollment, department, graduation, and financial reports
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadOverview()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh overview
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'Students', value: overview.students },
            { label: 'Faculty', value: overview.faculty },
            { label: 'Courses', value: overview.publishedCourses },
            { label: 'Enrollments', value: overview.totalEnrollments },
            { label: 'Active enrollments', value: overview.activeEnrollments },
          ].map((item) => (
            <div key={item.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-600">{item.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{item.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="text-xs text-slate-600 block mb-1">Filter by department</label>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm min-w-[200px]"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-600 block mb-1">Credit hour rate ($)</label>
          <input
            type="number"
            min={0}
            value={creditRate}
            onChange={(e) => setCreditRate(Number(e.target.value))}
            className="px-3 py-2 border rounded-lg text-sm w-28"
          />
        </div>
        <p className="text-xs text-slate-500 pb-2">Used for financial summary estimates</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_TYPES.map((type) => {
          const Icon = REPORT_ICONS[type]
          const busy = generating === type
          return (
            <div key={type} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-slate-100">
                  <Icon className="w-5 h-5 text-slate-700" />
                </div>
                <h2 className="font-semibold text-slate-900">{REPORT_LABELS[type]}</h2>
              </div>
              <p className="text-xs text-slate-600 min-h-[40px]">
                {type === 'students' && 'Enrollment counts, active/inactive, by department and level.'}
                {type === 'enrollments' && 'Status breakdown, top courses, department distribution.'}
                {type === 'departments' && 'Students, faculty, courses, and enrollments per department.'}
                {type === 'graduation' && 'Graduation status, approved graduates, CGPA by student.'}
                {type === 'financial' &&
                  'Estimated tuition from approved enrollments × credit hours × rate.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => generateReport(type)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-primary-600 text-white rounded-lg disabled:opacity-50"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                  Generate
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => downloadReport(type, 'csv')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border rounded-lg disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => downloadReport(type, 'html')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border rounded-lg disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" /> Print
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {preview && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
            <h2 className="font-semibold">{REPORT_LABELS[preview.type]} — preview</h2>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="p-4 space-y-4 max-h-[480px] overflow-auto">
            <pre className="text-xs bg-slate-50 border rounded-lg p-3 overflow-x-auto">
              {JSON.stringify(preview.data.summary ?? preview.data, null, 2)}
            </pre>
            {Array.isArray(preview.data.rows) && preview.data.rows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      {Object.keys(preview.data.rows[0] as object).map((h) => (
                        <th key={h} className="text-left p-2 border-b">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(preview.data.rows as Record<string, unknown>[])
                      .slice(0, 25)
                      .map((row, i) => (
                        <tr key={i} className="border-b border-slate-100">
                          {Object.values(row).map((v, j) => (
                            <td key={j} className="p-2">
                              {String(v ?? '—')}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
                {(preview.data.rows as unknown[]).length > 25 && (
                  <p className="text-xs text-slate-500 mt-2">
                    Showing 25 of {(preview.data.rows as unknown[]).length} rows. Download CSV for
                    full data.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
