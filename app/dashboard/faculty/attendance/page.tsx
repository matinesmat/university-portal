'use client'

import { useCallback, useEffect, useState } from 'react'
import { facultyFetch } from '@/lib/auth/client-session'
import type { AttendanceRecord, AttendanceStatus, Course, Enrollment, UserProfile } from '@/lib/supabase/types'
import { ClipboardCheck, Loader2 } from 'lucide-react'

type EnrollmentRow = Enrollment & { student?: UserProfile }

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'late', 'excused']

export default function FacultyAttendancePage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [students, setStudents] = useState<EnrollmentRow[]>([])
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({})
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    facultyFetch('/api/faculty/courses')
      .then((r) => r.json())
      .then((d) => {
        setCourses(d.courses || [])
        if (d.courses?.[0]) setCourseId(d.courses[0].id)
      })
  }, [])

  const load = useCallback(async () => {
    if (!courseId) return
    setLoading(true)
    const [courseRes, attRes] = await Promise.all([
      facultyFetch(`/api/faculty/courses/${courseId}`),
      facultyFetch(`/api/faculty/courses/${courseId}/attendance?date=${date}`),
    ])
    const courseData = await courseRes.json()
    const attData = await attRes.json()
    const enrollments = (courseData.enrollments || []) as EnrollmentRow[]
    setStudents(enrollments.filter((e) => e.status === 'approved' || e.status === 'completed'))
    setRecords(attData.records || [])
    const m: Record<string, AttendanceStatus> = {}
    for (const e of enrollments) {
      const rec = (attData.records || []).find(
        (r: AttendanceRecord) => r.student_id === e.student_id
      )
      m[e.student_id] = rec?.status || 'present'
    }
    setMarks(m)
    setLoading(false)
  }, [courseId, date])

  useEffect(() => {
    if (courseId) load()
  }, [courseId, date, load])

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}/attendance`, {
        method: 'POST',
        body: JSON.stringify({
          date,
          records: students.map((e) => ({
            studentId: e.student_id,
            status: marks[e.student_id] || 'present',
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      setMessage('Attendance saved.')
      load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const absentCount = records.filter((r) => r.status === 'absent').length
  const presentCount = records.filter((r) => r.status === 'present').length

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="h-7 w-7" />
          Attendance
        </h1>
        <p className="text-slate-600 text-sm mt-1">Mark daily attendance for your course sections.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save attendance'}
        </button>
      </div>

      {message && (
        <div className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg px-4 py-2">
          {message}
        </div>
      )}

      {!loading && records.length > 0 && (
        <p className="text-sm text-slate-600">
          Report for {date}: {presentCount} present, {absentCount} absent (saved entries)
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : (
        <ul className="bg-white rounded-xl border divide-y">
          {students.map((e) => (
            <li key={e.id} className="flex items-center justify-between p-4 gap-4">
              <div>
                <p className="font-medium text-slate-900">
                  {e.student?.first_name} {e.student?.last_name}
                </p>
                <p className="text-xs text-slate-500">{e.student?.student_id}</p>
              </div>
              <select
                value={marks[e.student_id] || 'present'}
                onChange={(ev) =>
                  setMarks((m) => ({ ...m, [e.student_id]: ev.target.value as AttendanceStatus }))
                }
                className={`border rounded-lg px-3 py-1.5 text-sm capitalize ${
                  marks[e.student_id] === 'absent' ? 'border-red-300 bg-red-50 text-red-800' : ''
                }`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </li>
          ))}
          {students.length === 0 && (
            <li className="p-8 text-center text-slate-500 text-sm">No approved enrollments.</li>
          )}
        </ul>
      )}
    </div>
  )
}
