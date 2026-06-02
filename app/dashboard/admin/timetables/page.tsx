'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  getAllCoursesAdmin,
  getAllTimetablesWithCourses,
  createTimetableEntry,
  deleteTimetableEntry,
} from '@/lib/supabase/queries'
import type { Course, Timetable, DayOfWeek } from '@/lib/supabase/types'
import { detectTimetableConflicts } from '@/lib/timetable/conflicts'
import { Calendar, Loader2, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react'

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' },
]

export default function AdminTimetablesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [entries, setEntries] = useState<Array<Timetable & { course: Course }>>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [filterCourseId, setFilterCourseId] = useState('')
  const [form, setForm] = useState({
    courseId: '',
    dayOfWeek: 'monday' as DayOfWeek,
    startTime: '09:00',
    endTime: '10:30',
    building: '',
    roomNumber: '',
  })

  const load = useCallback(async () => {
    const [c, t] = await Promise.all([getAllCoursesAdmin(), getAllTimetablesWithCourses()])
    setCourses(c)
    setEntries(t)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const coursesById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses])

  const previewConflicts = useMemo(() => {
    if (!form.courseId) return []
    return detectTimetableConflicts(
      {
        course_id: form.courseId,
        day_of_week: form.dayOfWeek,
        start_time: form.startTime,
        end_time: form.endTime,
        room_number: form.roomNumber,
        building: form.building,
      },
      entries,
      coursesById
    )
  }, [form, entries, coursesById])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.courseId || !form.building.trim() || !form.roomNumber.trim()) {
      setMessage({ type: 'error', text: 'Course, building, and room are required for classroom assignment.' })
      return
    }
    if (previewConflicts.length > 0) {
      setMessage({ type: 'error', text: previewConflicts.map((c) => c.message).join(' ') })
      return
    }

    setSaving(true)
    setMessage(null)

    const result = await createTimetableEntry({
      course_id: form.courseId,
      day_of_week: form.dayOfWeek,
      start_time: form.startTime,
      end_time: form.endTime,
      building: form.building.trim(),
      room_number: form.roomNumber.trim(),
    })

    if (result.success) {
      setMessage({
        type: 'success',
        text: 'Schedule created. Students and teachers will see this slot for the assigned course.',
      })
      setForm((f) => ({ ...f, building: '', roomNumber: '' }))
      await load()
    } else {
      setMessage({ type: 'error', text: result.error || 'Failed to add slot' })
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this timetable slot?')) return
    const result = await deleteTimetableEntry(id)
    if (result.success) {
      setMessage({ type: 'success', text: 'Slot deleted.' })
      await load()
    } else {
      setMessage({ type: 'error', text: result.error || 'Failed to delete' })
    }
  }

  const filtered = filterCourseId
    ? entries.filter((e) => e.course_id === filterCourseId)
    : entries

  const formatTime = (t: string) => t?.slice(0, 5) ?? t
  const selectedCourse = courses.find((c) => c.id === form.courseId)

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center gap-3">
        <Calendar className="w-8 h-8 text-slate-700" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Schedule Management</h1>
          <p className="text-slate-600">
            Create class schedules, assign classrooms and times, with automatic conflict checks.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Class schedules', desc: 'One or more weekly slots per course' },
          { title: 'Classrooms', desc: 'Building + room for each slot' },
          { title: 'Conflict prevention', desc: 'Room, course & instructor overlap blocked' },
        ].map((item) => (
          <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="font-semibold text-slate-900">{item.title}</p>
            <p className="text-sm text-slate-600 mt-1">{item.desc}</p>
          </div>
        ))}
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm flex items-start gap-2 ${
            message.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          )}
          {message.text}
        </div>
      )}

      <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <Plus className="w-5 h-5" /> Create class schedule
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-sm font-medium text-slate-700 mb-1">Course / class *</label>
            <select
              required
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              <option value="">Select course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} ({c.semester_type} {c.academic_year})
                </option>
              ))}
            </select>
            {selectedCourse && (
              <p className="text-xs text-slate-500 mt-1">
                Instructor assigned: {selectedCourse.instructor_id ? 'Yes (checked for conflicts)' : 'None'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Day *</label>
            <select
              value={form.dayOfWeek}
              onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value as DayOfWeek })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            >
              {DAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Start time *</label>
            <input
              type="time"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">End time *</label>
            <input
              type="time"
              required
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Building *</label>
            <input
              type="text"
              required
              placeholder="e.g. Main Hall"
              value={form.building}
              onChange={(e) => setForm({ ...form, building: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Classroom / room *</label>
            <input
              type="text"
              required
              placeholder="e.g. 101"
              value={form.roomNumber}
              onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {previewConflicts.length > 0 && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
            <p className="text-sm font-medium text-amber-900 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" /> Conflicts detected — cannot save until resolved:
            </p>
            <ul className="text-sm text-amber-800 list-disc ml-5">
              {previewConflicts.map((c, i) => (
                <li key={i}>{c.message}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="submit"
          disabled={saving || !form.courseId || previewConflicts.length > 0}
          className="px-6 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save schedule slot'}
        </button>
      </form>

      <div className="flex items-center gap-4">
        <label className="text-sm font-medium text-slate-700">Filter by course</label>
        <select
          value={filterCourseId}
          onChange={(e) => setFilterCourseId(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left p-4 font-semibold">Course</th>
              <th className="text-left p-4 font-semibold">Day</th>
              <th className="text-left p-4 font-semibold">Time</th>
              <th className="text-left p-4 font-semibold">Classroom</th>
              <th className="w-20"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-4">
                  <span className="font-medium">{row.course.code}</span>
                  <span className="text-slate-600 block text-xs">{row.course.name}</span>
                </td>
                <td className="p-4 capitalize">{row.day_of_week}</td>
                <td className="p-4">
                  {formatTime(row.start_time)} – {formatTime(row.end_time)}
                </td>
                <td className="p-4 text-slate-600">
                  {[row.building, row.room_number].filter(Boolean).join(', ') || '—'}
                </td>
                <td className="p-4">
                  <button
                    type="button"
                    onClick={() => handleDelete(row.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    title="Delete slot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">No schedule slots yet.</p>
        )}
      </div>
    </div>
  )
}
