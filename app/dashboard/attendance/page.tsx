'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { studentFetch } from '@/lib/auth/client-session'
import {
  STATUS_LABELS,
  STATUS_STYLES,
  type AttendanceSummary,
} from '@/lib/attendance/stats'
import type { AttendanceRecord, AttendanceStatus, Course } from '@/lib/supabase/types'
import {
  ClipboardCheck,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  Filter,
} from 'lucide-react'

type CourseAttendance = {
  course: Course
  summary: AttendanceSummary
  records: AttendanceRecord[]
}

type AttendancePayload = {
  courses: CourseAttendance[]
  overall: AttendanceSummary
}

export default function StudentAttendancePage() {
  const router = useRouter()
  const [data, setData] = useState<AttendancePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all')

  useEffect(() => {
    studentFetch('/api/student/attendance')
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/auth/login')
            return
          }
          throw new Error(json.error || 'Failed to load attendance')
        }
        setData(json as AttendancePayload)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [router])

  const selected = useMemo(() => {
    if (!data) return null
    if (selectedCourseId === 'all') return null
    return data.courses.find((c) => c.course.id === selectedCourseId) || null
  }, [data, selectedCourseId])

  const displaySummary = selected?.summary ?? data?.overall
  const displayRecords = useMemo(() => {
    const records = selected?.records ?? data?.courses.flatMap((c) => c.records) ?? []
    const sorted = [...records].sort(
      (a, b) => new Date(b.attendance_date).getTime() - new Date(a.attendance_date).getTime()
    )
    if (statusFilter === 'all') return sorted
    return sorted.filter((r) => r.status === statusFilter)
  }, [selected, data, statusFilter])

  const courseLabelById = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of data?.courses || []) {
      map.set(c.course.id, `${c.course.code} — ${c.course.name}`)
    }
    return map
  }, [data])

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-slate-500" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-6 flex gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>{error}</p>
        </div>
      </div>
    )
  }

  const noCourses = !data?.courses.length

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-8 h-8 text-primary-600" />
          My Attendance
        </h1>
        <p className="text-slate-600 mt-1">
          View attendance records per course — present, absent, late, and excused history.
        </p>
      </div>

      {noCourses ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <ClipboardCheck className="w-14 h-14 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">No enrolled courses</h3>
          <p className="text-slate-600 text-sm">
            Attendance will appear here once you are enrolled in courses and teachers mark attendance.
          </p>
        </div>
      ) : (
        <>
          {displaySummary && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <SummaryCard
                label="Attendance %"
                value={`${displaySummary.percentage}%`}
                icon={ClipboardCheck}
                highlight
              />
              <SummaryCard label="Present" value={displaySummary.present} icon={CheckCircle2} />
              <SummaryCard label="Absent" value={displaySummary.absent} icon={XCircle} />
              <SummaryCard label="Late" value={displaySummary.late} icon={Clock} />
              <SummaryCard label="Excused" value={displaySummary.excused} icon={Shield} />
              <SummaryCard label="Total sessions" value={displaySummary.total} icon={Filter} />
            </div>
          )}

          {/* Per-course cards */}
          {selectedCourseId === 'all' && (
            <div>
              <h2 className="text-lg font-semibold text-slate-900 mb-3">By course</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data!.courses.map(({ course, summary }) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setSelectedCourseId(course.id)}
                    className="text-left bg-white rounded-xl border border-slate-200 p-4 hover:border-primary-400 hover:shadow-sm transition-all"
                  >
                    <p className="font-semibold text-primary-700">{course.code}</p>
                    <p className="text-sm text-slate-700 truncate">{course.name}</p>
                    <div className="mt-3 flex items-end justify-between">
                      <span className="text-2xl font-bold text-slate-900">{summary.percentage}%</span>
                      <span className="text-xs text-slate-500">
                        {summary.present}P · {summary.absent}A · {summary.late}L
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          summary.percentage >= 75 ? 'bg-green-500' : summary.percentage >= 50 ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(100, summary.percentage)}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 bg-white rounded-xl border border-slate-200 p-4">
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm min-w-[200px]"
            >
              <option value="all">All courses</option>
              {data!.courses.map(({ course }) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="all">All statuses</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="late">Late</option>
              <option value="excused">Excused</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h2 className="font-semibold text-slate-900">Attendance history</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Percentage counts present, late, and excused as attended sessions.
              </p>
            </div>
            {displayRecords.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No attendance records yet for this selection.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="text-left p-3 font-semibold text-slate-600">Date</th>
                      {selectedCourseId === 'all' && (
                        <th className="text-left p-3 font-semibold text-slate-600">Course</th>
                      )}
                      <th className="text-center p-3 font-semibold text-slate-600">Status</th>
                      <th className="text-left p-3 font-semibold text-slate-600">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/50">
                        <td className="p-3 text-slate-800 whitespace-nowrap">
                          {new Date(rec.attendance_date).toLocaleDateString(undefined, {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        {selectedCourseId === 'all' && (
                          <td className="p-3 text-slate-700 text-xs max-w-[200px] truncate">
                            {courseLabelById.get(rec.course_id) || '—'}
                          </td>
                        )}
                        <td className="p-3 text-center">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[rec.status]}`}
                          >
                            {STATUS_LABELS[rec.status]}
                          </span>
                        </td>
                        <td className="p-3 text-slate-500 text-xs">{rec.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  highlight,
}: {
  label: string
  value: string | number
  icon: typeof CheckCircle2
  highlight?: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${highlight ? 'border-primary-200 bg-primary-50' : 'border-slate-200 bg-white'}`}
    >
      <div className="flex items-center gap-2 text-slate-600 mb-1">
        <Icon className="w-4 h-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className={`text-2xl font-bold ${highlight ? 'text-primary-700' : 'text-slate-900'}`}>{value}</p>
    </div>
  )
}
