'use client'

import { useEffect, useState } from 'react'
import {
  getFaculties,
  getDepartmentsByFaculty,
  getAllDepartments,
  getUsersByRole,
} from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import { COURSE_STATUSES } from '@/lib/auth/course-status'
import type {
  Course,
  Faculty,
  Department,
  UserProfile,
  AcademicLevel,
  CourseStatus,
  SemesterType,
} from '@/lib/supabase/types'
import { X, BookOpen } from 'lucide-react'

interface CourseFormModalProps {
  open: boolean
  course: Course | null
  onClose: () => void
  onSaved: () => void
}

function defaultForm() {
  return {
    code: '',
    name: '',
    description: '',
    credits: 3,
    facultyId: '',
    departmentId: '',
    academicLevel: 'undergraduate' as AcademicLevel,
    status: 'draft' as CourseStatus,
    maxEnrollment: 30,
    minEnrollment: '',
    semesterType: 'fall' as SemesterType,
    academicYear: new Date().getFullYear(),
    semesterNumber: 1,
    instructorId: '',
    prerequisitesRequired: false,
  }
}

export default function CourseFormModal({ open, course, onClose, onSaved }: CourseFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [teachers, setTeachers] = useState<UserProfile[]>([])
  const [form, setForm] = useState(defaultForm())

  useEffect(() => {
    if (open) {
      getFaculties().then(setFaculties)
      getUsersByRole('faculty').then(setTeachers)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const init = async () => {
      if (!course) {
        setForm(defaultForm())
        setError(null)
        return
      }
      const allDepts = await getAllDepartments()
      const dept = allDepts.find((d) => d.id === course.department_id)
      setForm({
        code: course.code,
        name: course.name,
        description: course.description || '',
        credits: course.credits,
        facultyId: dept?.faculty_id || course.faculty_id || '',
        departmentId: course.department_id,
        academicLevel: course.academic_level,
        status: course.status,
        maxEnrollment: course.max_enrollment,
        minEnrollment: course.min_enrollment?.toString() || '',
        semesterType: course.semester_type,
        academicYear: course.academic_year,
        semesterNumber: course.semester_number,
        instructorId: course.instructor_id || '',
        prerequisitesRequired: course.prerequisites_required,
      })
      setError(null)
      if (dept?.faculty_id) setDepartments(await getDepartmentsByFaculty(dept.faculty_id))
    }
    init()
  }, [course, open])

  useEffect(() => {
    if (form.facultyId) getDepartmentsByFaculty(form.facultyId).then(setDepartments)
    else setDepartments([])
  }, [form.facultyId])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const payload = {
      code: form.code,
      name: form.name,
      description: form.description || undefined,
      credits: form.credits,
      departmentId: form.departmentId,
      academicLevel: form.academicLevel,
      status: form.status,
      maxEnrollment: form.maxEnrollment,
      minEnrollment: form.minEnrollment ? Number(form.minEnrollment) : undefined,
      semesterType: form.semesterType,
      academicYear: form.academicYear,
      semesterNumber: form.semesterNumber,
      instructorId: form.instructorId || null,
      prerequisitesRequired: form.prerequisitesRequired,
    }
    try {
      const res = course
        ? await adminFetch(`/api/admin/courses/${course.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await adminFetch('/api/admin/courses', { method: 'POST', body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save course')
      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save course')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white z-10">
            <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-xl font-semibold">{course ? 'Edit course' : 'Create course'}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {error && <p className="md:col-span-2 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">{error}</p>}
          <input required placeholder="Course code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="px-3 py-2 border rounded-lg md:col-span-1" />
          <input required type="number" min={1} max={30} placeholder="Credit hours" value={form.credits} onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })} className="px-3 py-2 border rounded-lg" />
          <input required placeholder="Course name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 border rounded-lg md:col-span-2" />
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 border rounded-lg md:col-span-2 min-h-[72px]" />
          <select required value={form.facultyId} onChange={(e) => setForm({ ...form, facultyId: e.target.value, departmentId: '' })} className="px-3 py-2 border rounded-lg">
            <option value="">Faculty</option>
            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <select required value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="px-3 py-2 border rounded-lg" disabled={!form.facultyId}>
            <option value="">Department</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={form.instructorId} onChange={(e) => setForm({ ...form, instructorId: e.target.value })} className="px-3 py-2 border rounded-lg md:col-span-2">
            <option value="">No instructor</option>
            {teachers.filter((t) => t.is_active).map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
          </select>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CourseStatus })} className="px-3 py-2 border rounded-lg">
            {COURSE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={form.academicLevel} onChange={(e) => setForm({ ...form, academicLevel: e.target.value as AcademicLevel })} className="px-3 py-2 border rounded-lg">
            <option value="undergraduate">Undergraduate</option>
            <option value="graduate">Graduate</option>
            <option value="doctoral">Doctoral</option>
          </select>
          <select value={form.semesterType} onChange={(e) => setForm({ ...form, semesterType: e.target.value as SemesterType })} className="px-3 py-2 border rounded-lg">
            <option value="fall">Fall</option>
            <option value="spring">Spring</option>
            <option value="summer">Summer</option>
          </select>
          <input type="number" min={2000} max={2100} value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: Number(e.target.value) })} className="px-3 py-2 border rounded-lg" />
          <input type="number" min={1} value={form.maxEnrollment} onChange={(e) => setForm({ ...form, maxEnrollment: Number(e.target.value) })} className="px-3 py-2 border rounded-lg" placeholder="Max enrollment" />
          <input type="number" min={0} value={form.minEnrollment} onChange={(e) => setForm({ ...form, minEnrollment: e.target.value })} className="px-3 py-2 border rounded-lg" placeholder="Min enrollment (optional)" />
          <label className="md:col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.prerequisitesRequired} onChange={(e) => setForm({ ...form, prerequisitesRequired: e.target.checked })} />
            Prerequisites required
          </label>
          <div className="md:col-span-2 flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border rounded-lg">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-primary-600 text-white rounded-lg disabled:opacity-50">
              {loading ? 'Saving...' : course ? 'Save changes' : 'Create course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

