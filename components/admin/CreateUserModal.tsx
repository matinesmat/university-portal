'use client'

import { useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import { getFaculties, getDepartmentsByFaculty } from '@/lib/supabase/queries'
import { FACULTY_ROLES } from '@/lib/auth/faculty-roles'
import type { Faculty, Department, FacultyRole } from '@/lib/supabase/types'
import { X, Loader2, UserPlus } from 'lucide-react'

type CreateRole = 'student' | 'faculty'

export type CreateUserInitialValues = {
  email?: string
  firstName?: string
  lastName?: string
  departmentId?: string
  facultyId?: string
  role?: CreateRole
}

interface CreateUserModalProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
  /** When true, only allows creating student accounts (no role toggle). */
  studentOnly?: boolean
  facultyOnly?: boolean
  /** Pre-fill form when approving an access request */
  initialValues?: CreateUserInitialValues
}

export default function CreateUserModal({
  open,
  onClose,
  onCreated,
  studentOnly,
  facultyOnly,
  initialValues,
}: CreateUserModalProps) {
  const [role, setRole] = useState<CreateRole>('student')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    studentId: '',
    employeeId: '',
    facultyId: '',
    departmentId: '',
    academicLevel: 'undergraduate' as 'undergraduate' | 'graduate' | 'doctoral',
    currentSemester: 1,
    admissionYear: new Date().getFullYear(),
    facultyRole: 'instructor' as FacultyRole,
    title: '',
  })

  useEffect(() => {
    if (!open) return
    getFaculties().then(setFaculties)
    if (facultyOnly) setRole('faculty')
    else if (studentOnly) setRole('student')
    else if (initialValues?.role) setRole(initialValues.role)
    else setRole('student')

    if (initialValues) {
      setForm({
        email: initialValues.email || '',
        password: '',
        firstName: initialValues.firstName || '',
        lastName: initialValues.lastName || '',
        studentId: '',
        employeeId: '',
        facultyId: initialValues.facultyId || '',
        departmentId: initialValues.departmentId || '',
        academicLevel: 'undergraduate',
        currentSemester: 1,
        admissionYear: new Date().getFullYear(),
        facultyRole: 'instructor',
        title: '',
      })
      setError(null)
    }
  }, [open, facultyOnly, studentOnly, initialValues])

  useEffect(() => {
    if (form.facultyId) getDepartmentsByFaculty(form.facultyId).then(setDepartments)
    else setDepartments([])
  }, [form.facultyId])

  const resetForm = () => {
    setForm({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      studentId: '',
      employeeId: '',
      facultyId: '',
      departmentId: '',
      academicLevel: 'undergraduate',
      currentSemester: 1,
      admissionYear: new Date().getFullYear(),
      facultyRole: 'instructor',
      title: '',
    })
    setError(null)
    setRole(facultyOnly ? 'faculty' : studentOnly ? 'student' : 'student')
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await adminFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          role,
          email: form.email,
          password: form.password,
          firstName: form.firstName,
          lastName: form.lastName,
          studentId: role === 'student' ? form.studentId : undefined,
          employeeId: role === 'faculty' ? form.employeeId : undefined,
          departmentId: form.departmentId || undefined,
          academicLevel: role === 'student' ? form.academicLevel : undefined,
          currentSemester: role === 'student' ? form.currentSemester : undefined,
          admissionYear: role === 'student' ? form.admissionYear : undefined,
          facultyRole: role === 'faculty' ? form.facultyRole : undefined,
          title: role === 'faculty' ? form.title || undefined : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create user')
      resetForm()
      onCreated()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            <h2 className="text-xl font-semibold">
              {studentOnly ? 'Add student' : facultyOnly ? 'Add teacher' : 'Create user'}
            </h2>
          </div>
          <button type="button" onClick={handleClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">{error}</p>}
          {!studentOnly && !facultyOnly && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setRole('student')} className={`flex-1 py-2 rounded-lg text-sm border ${role === 'student' ? 'bg-slate-900 text-white' : ''}`}>Student</button>
              <button type="button" onClick={() => setRole('faculty')} className={`flex-1 py-2 rounded-lg text-sm border ${role === 'faculty' ? 'bg-slate-900 text-white' : ''}`}>Teacher</button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="First name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <input required placeholder="Last name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="px-3 py-2 border rounded-lg" />
          </div>
          <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
          <input type="password" required minLength={8} placeholder="Password (min 8)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
          <select value={form.facultyId} onChange={(e) => setForm({ ...form, facultyId: e.target.value, departmentId: '' })} className="w-full px-3 py-2 border rounded-lg">
            <option value="">Faculty (optional)</option>
            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          {form.facultyId && (
            <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
              <option value="">Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          {role === 'student' ? (
            <>
              <input required placeholder="Student number" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <select value={form.academicLevel} onChange={(e) => setForm({ ...form, academicLevel: e.target.value as typeof form.academicLevel })} className="w-full px-3 py-2 border rounded-lg">
                <option value="undergraduate">Undergraduate</option>
                <option value="graduate">Graduate</option>
                <option value="doctoral">Doctoral</option>
              </select>
            </>
          ) : (
            <>
              <input required placeholder="Employee ID" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              <select value={form.facultyRole} onChange={(e) => setForm({ ...form, facultyRole: e.target.value as FacultyRole })} className="w-full px-3 py-2 border rounded-lg">
                {FACULTY_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <input placeholder="Title (e.g. Professor)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
            </>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={handleClose} className="flex-1 py-2 border rounded-lg">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2 bg-primary-600 text-white rounded-lg disabled:opacity-50">
              {loading ? 'Creating...' : studentOnly ? 'Add student' : facultyOnly ? 'Add teacher' : 'Create account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
