'use client'

import { useEffect, useState } from 'react'
import { getFaculties, getDepartmentsByFaculty, getAllDepartments } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import type { Faculty, Department, UserProfile } from '@/lib/supabase/types'
import { X, Loader2, Pencil, KeyRound } from 'lucide-react'

interface EditStudentModalProps {
  open: boolean
  student: UserProfile | null
  onClose: () => void
  onSaved: () => void
}

export default function EditStudentModal({ open, student, onClose, onSaved }: EditStudentModalProps) {
  const [loading, setLoading] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [newPassword, setNewPassword] = useState('')
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    studentId: '',
    facultyId: '',
    departmentId: '',
    academicLevel: 'undergraduate' as 'undergraduate' | 'graduate' | 'doctoral',
    currentSemester: 1,
    admissionYear: new Date().getFullYear(),
    isActive: true,
  })

  useEffect(() => {
    if (open) getFaculties().then(setFaculties)
  }, [open])

  useEffect(() => {
    if (!student || !open) return

    const init = async () => {
      const allDepts = await getAllDepartments()
      const currentDept = student.department_id
        ? allDepts.find((d) => d.id === student.department_id)
        : undefined

      setForm({
        firstName: student.first_name,
        lastName: student.last_name,
        phone: student.phone || '',
        studentId: student.student_id || '',
        facultyId: currentDept?.faculty_id || '',
        departmentId: student.department_id || '',
        academicLevel: student.academic_level || 'undergraduate',
        currentSemester: student.current_semester ?? 1,
        admissionYear: student.admission_year ?? new Date().getFullYear(),
        isActive: student.is_active,
      })
      setNewPassword('')
      setError(null)
      setSuccess(null)

      if (currentDept?.faculty_id) {
        const depts = await getDepartmentsByFaculty(currentDept.faculty_id)
        setDepartments(depts)
      }
    }

    init()
  }, [student, open])

  useEffect(() => {
    if (form.facultyId) getDepartmentsByFaculty(form.facultyId).then(setDepartments)
    else setDepartments([])
  }, [form.facultyId])

  const handleClose = () => {
    setError(null)
    setSuccess(null)
    onClose()
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!student) return
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const res = await adminFetch(`/api/admin/users/${student.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone || null,
          studentId: form.studentId,
          departmentId: form.departmentId || null,
          academicLevel: form.academicLevel,
          currentSemester: form.currentSemester,
          admissionYear: form.admissionYear,
          isActive: form.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update student')
      setSuccess('Student information saved.')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update student')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async () => {
    if (!student || newPassword.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    setError(null)
    setSuccess(null)
    setResetting(true)

    try {
      const res = await adminFetch(`/api/admin/users/${student.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to reset password')
      setNewPassword('')
      setSuccess('Password reset successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password')
    } finally {
      setResetting(false)
    }
  }

  if (!open || !student) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <Pencil className="w-5 h-5" />
            <h2 className="text-xl font-semibold">Edit student</h2>
          </div>
          <button type="button" onClick={handleClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">{error}</p>
          )}
          {success && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded-lg">{success}</p>
          )}

          <p className="text-sm text-slate-600">{student.email}</p>

          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="First name"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              className="px-3 py-2 border rounded-lg"
            />
            <input
              required
              placeholder="Last name"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              className="px-3 py-2 border rounded-lg"
            />
          </div>

          <input
            placeholder="Phone (optional)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg"
          />

          <input
            required
            placeholder="Student number"
            value={form.studentId}
            onChange={(e) => setForm({ ...form, studentId: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg"
          />

          <select
            value={form.facultyId}
            onChange={(e) => setForm({ ...form, facultyId: e.target.value, departmentId: '' })}
            className="w-full px-3 py-2 border rounded-lg"
          >
            <option value="">Select faculty</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          {form.facultyId && (
            <select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="">Select department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={form.academicLevel}
            onChange={(e) =>
              setForm({ ...form, academicLevel: e.target.value as typeof form.academicLevel })
            }
            className="w-full px-3 py-2 border rounded-lg"
          >
            <option value="undergraduate">Undergraduate</option>
            <option value="graduate">Graduate</option>
            <option value="doctoral">Doctoral</option>
          </select>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={1}
              max={12}
              placeholder="Semester"
              value={form.currentSemester}
              onChange={(e) => setForm({ ...form, currentSemester: Number(e.target.value) })}
              className="px-3 py-2 border rounded-lg"
            />
            <input
              type="number"
              min={2000}
              max={2100}
              placeholder="Admission year"
              value={form.admissionYear}
              onChange={(e) => setForm({ ...form, admissionYear: Number(e.target.value) })}
              className="px-3 py-2 border rounded-lg"
            />
          </div>

          <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="w-4 h-4"
            />
            <span className="text-sm font-medium text-slate-700">Account active</span>
          </label>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={handleClose} className="flex-1 py-2 border rounded-lg">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 bg-primary-600 text-white rounded-lg disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>

        <div className="px-6 pb-6 border-t pt-4">
          <div className="flex items-center gap-2 mb-3">
            <KeyRound className="w-4 h-4 text-slate-600" />
            <h3 className="font-medium text-slate-900">Reset password</h3>
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              minLength={8}
              placeholder="New password (min 8)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="flex-1 px-3 py-2 border rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={handleResetPassword}
              disabled={resetting || newPassword.length < 8}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm disabled:opacity-50"
            >
              {resetting ? 'Resetting...' : 'Reset'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
