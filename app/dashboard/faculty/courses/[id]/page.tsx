'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { facultyFetch } from '@/lib/auth/client-session'
import type { Course, Enrollment, Timetable, UserProfile } from '@/lib/supabase/types'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Loader2,
  Save,
  Users,
  FileText,
} from 'lucide-react'

type EnrollmentRow = Enrollment & { student?: UserProfile }

type Tab = 'overview' | 'content' | 'timetable' | 'students'

const DAY_ORDER = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

export default function FacultyCourseDetailPage() {
  const params = useParams()
  const courseId = params.id as string

  const [course, setCourse] = useState<Course | null>(null)
  const [timetable, setTimetable] = useState<Timetable[]>([])
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<Tab>('overview')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [description, setDescription] = useState('')
  const [courseContent, setCourseContent] = useState('')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load course')
      setCourse(data.course)
      setTimetable(data.timetable || [])
      setEnrollments(data.enrollments || [])
      setDescription(data.course?.description || '')
      setCourseContent(data.course?.course_content || '')
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load course')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    load()
  }, [load])

  const saveContent = async () => {
    setSaving(true)
    try {
      const res = await facultyFetch(`/api/faculty/courses/${courseId}`, {
        method: 'PATCH',
        body: JSON.stringify({ description, courseContent }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save')
      setCourse(data.course)
      showMsg('success', 'Course content saved.')
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  const sortedTimetable = [...timetable].sort(
    (a, b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week)
  )

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <p className="text-slate-600">Course not found or not assigned to you.</p>
        <Link href="/dashboard/faculty/courses" className="text-primary-600 text-sm mt-4 inline-block">
          ← Back to My Courses
        </Link>
      </div>
    )
  }

  const tabs: { id: Tab; label: string; icon: typeof BookOpen }[] = [
    { id: 'overview', label: 'Overview', icon: BookOpen },
    { id: 'content', label: 'Course content', icon: FileText },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'students', label: 'Students', icon: Users },
  ]

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <Link
        href="/dashboard/faculty/courses"
        className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        My Courses
      </Link>

      <div>
        <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-1 rounded">
          {course.code}
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-2">{course.name}</h1>
        <p className="text-slate-600 text-sm mt-1 capitalize">
          {course.semester_type} {course.academic_year} · {course.credits} credits · {course.status}
        </p>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
              tab === id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Enrollment</p>
              <p className="font-medium text-slate-900">
                {course.current_enrollment} / {course.max_enrollment} students
              </p>
            </div>
            <div>
              <p className="text-slate-500">Schedule slots</p>
              <p className="font-medium text-slate-900">{timetable.length} session(s)</p>
            </div>
          </div>
          {course.description && (
            <div>
              <p className="text-sm text-slate-500 mb-1">Description</p>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{course.description}</p>
            </div>
          )}
          <p className="text-xs text-slate-500 border-t border-slate-100 pt-4">
            Course structure, credits, and instructor assignment are managed by the registration office
            only.
          </p>
        </div>
      )}

      {tab === 'content' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <p className="text-sm text-slate-600">
            Optional: update the course summary and materials visible to students (does not change
            course code, credits, or enrollment limits).
          </p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Course summary</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              placeholder="Brief description of the course..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Course materials & notes
            </label>
            <textarea
              value={courseContent}
              onChange={(e) => setCourseContent(e.target.value)}
              rows={8}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
              placeholder="Syllabus outline, weekly topics, links, reading list..."
            />
          </div>
          <button
            type="button"
            onClick={saveContent}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save content
          </button>
        </div>
      )}

      {tab === 'timetable' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {sortedTimetable.length === 0 ? (
            <p className="p-8 text-center text-slate-500 text-sm">
              No timetable published for this course yet. The registration office sets the schedule.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left p-4 font-semibold text-slate-700">Day</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Time</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Location</th>
                </tr>
              </thead>
              <tbody>
                {sortedTimetable.map((slot) => (
                  <tr key={slot.id} className="border-b border-slate-100">
                    <td className="p-4 capitalize text-slate-800">{slot.day_of_week}</td>
                    <td className="p-4 text-slate-600">
                      {slot.start_time} – {slot.end_time}
                    </td>
                    <td className="p-4 text-slate-600">
                      {[slot.building, slot.room_number].filter(Boolean).join(', ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">
            <Link href="/dashboard/schedule" className="text-primary-600 hover:underline">
              View full teaching schedule
            </Link>
          </p>
        </div>
      )}

      {tab === 'students' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {enrollments.length === 0 ? (
            <p className="p-8 text-center text-slate-500 text-sm">No students enrolled yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left p-4 font-semibold text-slate-700">Student</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Student ID</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Email</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Status</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100">
                    <td className="p-4 font-medium text-slate-900">
                      {e.student?.first_name} {e.student?.last_name}
                    </td>
                    <td className="p-4 text-slate-600">{e.student?.student_id || '—'}</td>
                    <td className="p-4 text-slate-600">{e.student?.email}</td>
                    <td className="p-4">
                      <span className="capitalize px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">
                        {e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">
            To enroll new students, use{' '}
            <Link href="/dashboard/enrollments" className="text-primary-600 hover:underline">
              Enroll Students
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  )
}
