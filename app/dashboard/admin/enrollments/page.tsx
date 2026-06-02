'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAllCoursesAdmin, getUsersByRole } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import type { Course, Enrollment, EnrollmentStatus, UserProfile } from '@/lib/supabase/types'
import {
  Loader2,
  ClipboardList,
  UserPlus,
  CheckCircle,
  XCircle,
  Ban,
  Shield,
} from 'lucide-react'

type EnrollmentRow = Enrollment & { student?: UserProfile; course?: Course }

const STATUS_OPTIONS: { value: '' | EnrollmentStatus; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'dropped', label: 'Dropped' },
  { value: 'completed', label: 'Completed' },
]

const STATUS_STYLES: Record<EnrollmentStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  dropped: 'bg-slate-100 text-slate-600',
  completed: 'bg-blue-100 text-blue-800',
}

export default function AdminEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([])
  const [students, setStudents] = useState<UserProfile[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [statusFilter, setStatusFilter] = useState<'' | EnrollmentStatus>('')
  const [courseFilter, setCourseFilter] = useState('')
  const [search, setSearch] = useState('')

  const [showEnrollForm, setShowEnrollForm] = useState(false)
  const [enrollStudentId, setEnrollStudentId] = useState('')
  const [enrollCourseId, setEnrollCourseId] = useState('')
  const [enrollStatus, setEnrollStatus] = useState<'pending' | 'approved'>('approved')
  const [enrollOverride, setEnrollOverride] = useState(false)
  const [enrollNotes, setEnrollNotes] = useState('')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const loadMeta = useCallback(async () => {
    const [studentData, courseData] = await Promise.all([
      getUsersByRole('student'),
      getAllCoursesAdmin(),
    ])
    setStudents(studentData)
    setCourses(courseData)
  }, [])

  const loadEnrollments = useCallback(async () => {
    const params = new URLSearchParams()
    if (statusFilter) params.set('status', statusFilter)
    if (courseFilter) params.set('courseId', courseFilter)
    if (search.trim()) params.set('search', search.trim())

    const res = await adminFetch(`/api/admin/enrollments?${params.toString()}`)
    const data = await res.json()
    if (!res.ok) {
      showMsg('error', data.error || 'Failed to load enrollments')
      return
    }
    setEnrollments(data.enrollments || [])
  }, [statusFilter, courseFilter, search])

  useEffect(() => {
    loadMeta().then(() => setLoading(false))
  }, [loadMeta])

  useEffect(() => {
    if (!loading) loadEnrollments()
  }, [loading, loadEnrollments])

  const pendingCount = useMemo(
    () => enrollments.filter((e) => e.status === 'pending').length,
    [enrollments]
  )

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === enrollCourseId),
    [courses, enrollCourseId]
  )

  const handleManualEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollStudentId || !enrollCourseId) return

    try {
      const res = await adminFetch('/api/admin/enrollments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: enrollStudentId,
          courseId: enrollCourseId,
          status: enrollStatus,
          overrideLimit: enrollOverride,
          notes: enrollNotes || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to enroll student')

      showMsg('success', 'Student enrolled successfully.')
      setEnrollStudentId('')
      setEnrollCourseId('')
      setEnrollNotes('')
      setEnrollOverride(false)
      setShowEnrollForm(false)
      loadEnrollments()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to enroll')
    }
  }

  const patchEnrollment = async (
    id: string,
    body: { status?: EnrollmentStatus; overrideLimit?: boolean; notes?: string }
  ) => {
    setActingId(id)
    try {
      const res = await adminFetch(`/api/admin/enrollments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Update failed')
      showMsg('success', 'Enrollment updated.')
      loadEnrollments()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Update failed')
    } finally {
      setActingId(null)
    }
  }

  const handleApprove = (row: EnrollmentRow) => {
    patchEnrollment(row.id, {
      status: 'approved',
      overrideLimit: row.limit_override,
    })
  }

  const handleDrop = (row: EnrollmentRow) => {
    if (!confirm(`Drop ${row.student?.first_name} from ${row.course?.code}?`)) return
    patchEnrollment(row.id, { status: 'dropped' })
  }

  const handleReject = (row: EnrollmentRow) => {
    if (!confirm('Reject this enrollment request?')) return
    patchEnrollment(row.id, { status: 'rejected' })
  }

  const handleStatusChange = (row: EnrollmentRow, status: EnrollmentStatus) => {
    if (status === row.status) return
    if (status === 'dropped' && !confirm('Mark as dropped?')) return
    patchEnrollment(row.id, { status, overrideLimit: row.limit_override })
  }

  const toggleOverride = (row: EnrollmentRow) => {
    patchEnrollment(row.id, { overrideLimit: !row.limit_override })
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
          <ClipboardList className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Enrollment Management</h1>
            <p className="text-slate-600">
              Manual enrollment, approvals, drops, status changes, and capacity overrides
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowEnrollForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
        >
          <UserPlus className="w-5 h-5" />
          Enroll student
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

      {pendingCount > 0 && statusFilter !== 'pending' && (
        <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>{pendingCount} pending enrollment(s) in current view.</span>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className="text-sm font-medium underline"
          >
            Show pending only
          </button>
        </div>
      )}

      {showEnrollForm && (
        <form
          onSubmit={handleManualEnroll}
          className="bg-white rounded-xl border border-slate-200 p-4 space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Manual enrollment</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <select
              required
              value={enrollStudentId}
              onChange={(e) => setEnrollStudentId(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="">Select student</option>
              {students
                .filter((s) => s.is_active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name} ({s.student_id || s.email})
                  </option>
                ))}
            </select>
            <select
              required
              value={enrollCourseId}
              onChange={(e) => setEnrollCourseId(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="">Select course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} ({c.current_enrollment}/{c.max_enrollment})
                </option>
              ))}
            </select>
            <select
              value={enrollStatus}
              onChange={(e) => setEnrollStatus(e.target.value as 'pending' | 'approved')}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="approved">Approved (active)</option>
              <option value="pending">Pending approval</option>
            </select>
          </div>
          {selectedCourse && (
            <p className="text-xs text-slate-500">
              Seats: {selectedCourse.current_enrollment} / {selectedCourse.max_enrollment}
              {enrollOverride ? ' — limit override enabled' : ''}
            </p>
          )}
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={enrollOverride}
              onChange={(e) => setEnrollOverride(e.target.checked)}
              className="rounded border-slate-300"
            />
            Override enrollment limit (allow when course is full)
          </label>
          <textarea
            placeholder="Notes (optional)"
            value={enrollNotes}
            onChange={(e) => setEnrollNotes(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm min-h-[60px]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowEnrollForm(false)}
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700"
            >
              Enroll
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row gap-3">
        <input
          type="search"
          placeholder="Search student or course..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | EnrollmentStatus)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[160px]"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value || 'all'} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[200px]"
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => loadEnrollments()}
          className="px-4 py-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-sm font-medium"
        >
          Refresh
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left p-4 font-semibold text-slate-700">Student</th>
                <th className="text-left p-4 font-semibold text-slate-700">Course</th>
                <th className="text-left p-4 font-semibold text-slate-700">Seats</th>
                <th className="text-left p-4 font-semibold text-slate-700">Status</th>
                <th className="text-left p-4 font-semibold text-slate-700">Override</th>
                <th className="text-right p-4 font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((row) => {
                const busy = actingId === row.id
                const course = row.course
                const seats =
                  course != null
                    ? `${course.current_enrollment} / ${course.max_enrollment}`
                    : '—'
                return (
                  <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-medium">
                        {row.student?.first_name} {row.student?.last_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.student?.student_id || row.student?.email}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-mono font-medium">{row.course?.code}</div>
                      <div className="text-xs text-slate-600">{row.course?.name}</div>
                    </td>
                    <td className="p-4 text-xs text-slate-600">{seats}</td>
                    <td className="p-4">
                      <select
                        value={row.status}
                        disabled={busy}
                        onChange={(e) =>
                          handleStatusChange(row, e.target.value as EnrollmentStatus)
                        }
                        className={`px-2 py-1 rounded text-xs capitalize border-0 ${STATUS_STYLES[row.status]}`}
                      >
                        {STATUS_OPTIONS.filter((o) => o.value).map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleOverride(row)}
                        title="Toggle enrollment limit override"
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${
                          row.limit_override
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        {row.limit_override ? 'On' : 'Off'}
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1 flex-wrap">
                        {row.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApprove(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-green-200 text-green-700 rounded-lg hover:bg-green-50 disabled:opacity-50"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {row.status !== 'dropped' && row.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDrop(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Drop
                          </button>
                        )}
                        {row.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReject(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-red-200 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {enrollments.length === 0 && (
          <p className="p-8 text-center text-slate-500">No enrollments match your filters.</p>
        )}
      </div>
    </div>
  )
}
