'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { createSupabaseClient } from '@/lib/supabase/client'
import {
  getAllCoursesAdmin,
  getUsersByRole,
  getAllDepartments,
  assignStudentToCourse,
} from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import { getCourseStatusLabel, isCourseOpen } from '@/lib/auth/course-status'
import type { Course, Department, UserProfile } from '@/lib/supabase/types'
import CourseFormModal from '@/components/admin/CourseFormModal'
import {
  Loader2,
  BookOpen,
  Plus,
  Pencil,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [teachers, setTeachers] = useState<UserProfile[]>([])
  const [students, setStudents] = useState<UserProfile[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [userId, setUserId] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editCourse, setEditCourse] = useState<Course | null>(null)
  const [showEnrollSection, setShowEnrollSection] = useState(false)
  const [enrollCourseId, setEnrollCourseId] = useState('')
  const [enrollStudentId, setEnrollStudentId] = useState('')
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const supabase = createSupabaseClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (session) setUserId(session.user.id)

    const [courseData, teacherData, studentData, deptData] = await Promise.all([
      getAllCoursesAdmin(),
      getUsersByRole('faculty'),
      getUsersByRole('student'),
      getAllDepartments(),
    ])
    setCourses(courseData)
    setTeachers(teacherData)
    setStudents(studentData)
    setDepartments(deptData)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const departmentMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return courses.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false
      if (departmentFilter && c.department_id !== departmentFilter) return false
      if (!q) return true
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
      )
    })
  }, [courses, search, departmentFilter, statusFilter])

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const handleToggleOpen = async (course: Course) => {
    setTogglingId(course.id)
    try {
      const newStatus = isCourseOpen(course.status) ? 'draft' : 'published'
      const res = await adminFetch(`/api/admin/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status')
      showMsg('success', `${course.code} is now ${newStatus === 'published' ? 'open' : 'closed'}.`)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async (course: Course) => {
    if (!confirm(`Delete ${course.code}? Courses with enrollments are archived instead.`)) return
    setDeletingId(course.id)
    try {
      const res = await adminFetch(`/api/admin/courses/${course.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      showMsg('success', data.message || (data.archived ? 'Course archived.' : 'Course deleted.'))
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollCourseId || !enrollStudentId || !userId) return
    const result = await assignStudentToCourse(enrollStudentId, enrollCourseId, userId)
    if (result.success) {
      showMsg('success', 'Student enrolled in course.')
      setEnrollCourseId('')
      setEnrollStudentId('')
      load()
    } else {
      showMsg('error', result.error || 'Enrollment failed')
    }
  }

  if (loading && courses.length === 0) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Course Management</h1>
            <p className="text-slate-600">
              Create courses, set credits, assign instructors, and open or close registration
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Create course
        </button>
      </div>

      {message && (
        <div
          className={`mb-4 p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            placeholder="Search by code or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg bg-white"
          />
        </div>
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[180px]"
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[160px]"
        >
          <option value="">All statuses</option>
          <option value="published">Open</option>
          <option value="draft">Closed</option>
          <option value="archived">Archived</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left p-4 font-semibold text-slate-700">Code</th>
                <th className="text-left p-4 font-semibold text-slate-700">Name</th>
                <th className="text-left p-4 font-semibold text-slate-700">Credits</th>
                <th className="text-left p-4 font-semibold text-slate-700">Instructor</th>
                <th className="text-left p-4 font-semibold text-slate-700">Department</th>
                <th className="text-left p-4 font-semibold text-slate-700">Status</th>
                <th className="text-right p-4 font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const instructor = c.instructor_id ? teacherMap.get(c.instructor_id) : null
                return (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-4 font-mono font-medium">{c.code}</td>
                  <td className="p-4">
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-slate-500 capitalize">{c.semester_type} {c.academic_year}</div>
                  </td>
                  <td className="p-4">{c.credits}</td>
                  <td className="p-4 text-xs">{instructor ? `${instructor.first_name} ${instructor.last_name}` : '—'}</td>
                  <td className="p-4 text-xs">{departmentMap.get(c.department_id)?.name || '—'}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${isCourseOpen(c.status) ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'}`}>
                      {getCourseStatusLabel(c.status)}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2 flex-wrap">
                      <button type="button" onClick={() => setEditCourse(c)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button type="button" disabled={togglingId === c.id} onClick={() => handleToggleOpen(c)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50">
                        {isCourseOpen(c.status) ? <ToggleRight className="w-3.5 h-3.5 text-green-600" /> : <ToggleLeft className="w-3.5 h-3.5 text-slate-400" />}
                        {isCourseOpen(c.status) ? 'Close' : 'Open'}
                      </button>
                      <button type="button" disabled={deletingId === c.id} onClick={() => handleDelete(c)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50">
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">No courses match your filters.</p>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">Showing {filtered.length} of {courses.length} courses</p>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowEnrollSection(!showEnrollSection)}
          className="w-full flex items-center justify-between p-4 text-left font-medium text-slate-900 hover:bg-slate-50"
        >
          Assign student to course
          {showEnrollSection ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>
        {showEnrollSection && (
          <form onSubmit={handleEnroll} className="p-4 pt-0 grid grid-cols-1 md:grid-cols-3 gap-4 border-t">
            <select value={enrollStudentId} onChange={(e) => setEnrollStudentId(e.target.value)} required className="px-3 py-2 border rounded-lg">
              <option value="">Select student</option>
              {students.filter((s) => s.is_active).map((s) => (
                <option key={s.id} value={s.id}>{s.first_name} {s.last_name} ({s.student_id})</option>
              ))}
            </select>
            <select value={enrollCourseId} onChange={(e) => setEnrollCourseId(e.target.value)} required className="px-3 py-2 border rounded-lg">
              <option value="">Select course</option>
              {courses.filter((c) => isCourseOpen(c.status)).map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
            <button type="submit" className="bg-primary-600 text-white py-2 rounded-lg font-medium hover:bg-primary-700">Assign enrollment</button>
          </form>
        )}
      </div>

      <CourseFormModal open={showCreateModal} course={null} onClose={() => setShowCreateModal(false)} onSaved={() => { showMsg('success', 'Course created.'); load() }} />
      <CourseFormModal open={Boolean(editCourse)} course={editCourse} onClose={() => setEditCourse(null)} onSaved={() => { showMsg('success', 'Course updated.'); load() }} />
    </div>
  )
}
