'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  getFaculties,
  getDepartmentsByFaculty,
  getAllDepartments,
} from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import { FACULTY_ROLES, canAssignAdvisees } from '@/lib/auth/faculty-roles'
import type { Faculty, Department, UserProfile, FacultyRole } from '@/lib/supabase/types'
import {
  X,
  Pencil,
  KeyRound,
  UserPlus,
  Trash2,
  Loader2,
  Search,
  User,
  Users,
} from 'lucide-react'

interface EditFacultyModalProps {
  open: boolean
  teacher: UserProfile | null
  onClose: () => void
  onSaved: () => void
}

type AdviseeRow = { id: string; student_id: string; student?: UserProfile }
type Tab = 'profile' | 'advisees' | 'security'

function studentFullName(s?: UserProfile) {
  if (!s) return '—'
  const name = [s.first_name, s.last_name].filter(Boolean).join(' ').trim()
  return name || s.email || '—'
}

export default function EditFacultyModal({ open, teacher, onClose, onSaved }: EditFacultyModalProps) {
  const [tab, setTab] = useState<Tab>('profile')
  const [loading, setLoading] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [adviseeLoading, setAdviseeLoading] = useState(false)
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [allDepartments, setAllDepartments] = useState<Department[]>([])
  const [allStudents, setAllStudents] = useState<UserProfile[]>([])
  const [advisees, setAdvisees] = useState<AdviseeRow[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    employeeId: '',
    facultyId: '',
    departmentId: '',
    facultyRole: 'instructor' as FacultyRole,
    title: '',
    officeLocation: '',
    officeHours: '',
    isActive: true,
  })

  const deptMap = useMemo(() => new Map(allDepartments.map((d) => [d.id, d.name])), [allDepartments])

  const loadAdvisees = async (advisorId: string) => {
    setAdviseeLoading(true)
    try {
      const res = await adminFetch(`/api/admin/users/${advisorId}/advisees`)
      const data = await res.json()
      if (res.ok) setAdvisees(data.assignments || [])
    } catch {
      setAdvisees([])
    } finally {
      setAdviseeLoading(false)
    }
  }

  const loadStudents = async () => {
    setStudentsLoading(true)
    try {
      const res = await adminFetch('/api/admin/users?role=student&active=true')
      const data = await res.json()
      if (res.ok) setAllStudents(data.users || [])
    } catch {
      setAllStudents([])
    } finally {
      setStudentsLoading(false)
    }
  }

  useEffect(() => {
    if (open) {
      setTab('profile')
      setStudentSearch('')
      getFaculties().then(setFaculties)
      getAllDepartments().then(setAllDepartments)
      loadStudents()
    }
  }, [open])

  useEffect(() => {
    if (!teacher || !open) return

    const init = async () => {
      const depts = await getAllDepartments()
      setAllDepartments(depts)
      const currentDept = teacher.department_id
        ? depts.find((d) => d.id === teacher.department_id)
        : undefined

      setForm({
        firstName: teacher.first_name,
        lastName: teacher.last_name,
        phone: teacher.phone || '',
        employeeId: teacher.employee_id || '',
        facultyId: currentDept?.faculty_id || '',
        departmentId: teacher.department_id || '',
        facultyRole: (teacher.faculty_role as FacultyRole) || 'instructor',
        title: teacher.title || '',
        officeLocation: teacher.office_location || '',
        officeHours: teacher.office_hours || '',
        isActive: teacher.is_active,
      })
      setSelectedStudentId('')
      setStudentSearch('')
      setNewPassword('')
      setError(null)
      setSuccess(null)

      if (currentDept?.faculty_id) {
        setDepartments(await getDepartmentsByFaculty(currentDept.faculty_id))
      }
      if (canAssignAdvisees(teacher.faculty_role)) await loadAdvisees(teacher.id)
      else setAdvisees([])
    }

    init()
  }, [teacher, open])

  useEffect(() => {
    if (form.facultyId) getDepartmentsByFaculty(form.facultyId).then(setDepartments)
    else setDepartments([])
  }, [form.facultyId])

  useEffect(() => {
    if (teacher && open && canAssignAdvisees(form.facultyRole)) {
      loadAdvisees(teacher.id)
    } else if (!canAssignAdvisees(form.facultyRole)) {
      setAdvisees([])
    }
  }, [teacher, open, form.facultyRole])

  const handleClose = () => {
    setError(null)
    setSuccess(null)
    onClose()
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teacher) return
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const res = await adminFetch(`/api/admin/users/${teacher.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone || null,
          employeeId: form.employeeId,
          departmentId: form.departmentId || null,
          facultyRole: form.facultyRole,
          title: form.title || null,
          officeLocation: form.officeLocation || null,
          officeHours: form.officeHours || null,
          isActive: form.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update teacher')
      setSuccess('Teacher profile saved.')
      onSaved()
      if (canAssignAdvisees(form.facultyRole)) await loadAdvisees(teacher.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update teacher')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async () => {
    if (!teacher || newPassword.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    setError(null)
    setSuccess(null)
    setResetting(true)

    try {
      const res = await adminFetch(`/api/admin/users/${teacher.id}/reset-password`, {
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

  const handleAssignAdvisee = async () => {
    if (!teacher || !selectedStudentId) return
    setError(null)
    setAdviseeLoading(true)
    try {
      const res = await adminFetch(`/api/admin/users/${teacher.id}/advisees`, {
        method: 'POST',
        body: JSON.stringify({ studentId: selectedStudentId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to assign student')
      setSelectedStudentId('')
      setStudentSearch('')
      setSuccess(data.reassigned ? 'Student reassigned to this advisor.' : 'Student assigned as advisee.')
      await loadAdvisees(teacher.id)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign advisee')
    } finally {
      setAdviseeLoading(false)
    }
  }

  const handleRemoveAdvisee = async (studentId: string) => {
    if (!teacher) return
    if (!confirm('Remove this student from this advisor?')) return
    setAdviseeLoading(true)
    try {
      const res = await adminFetch(
        `/api/admin/users/${teacher.id}/advisees?studentId=${encodeURIComponent(studentId)}`,
        { method: 'DELETE' }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove assignment')
      setSuccess('Advisee removed.')
      await loadAdvisees(teacher.id)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove advisee')
    } finally {
      setAdviseeLoading(false)
    }
  }

  const assignedStudentIds = new Set(advisees.map((a) => a.student_id))
  const availableStudents = allStudents.filter((s) => !assignedStudentIds.has(s.id))
  const isAdvisorRole = canAssignAdvisees(form.facultyRole)

  const searchLower = studentSearch.trim().toLowerCase()
  const filteredAvailable = useMemo(() => {
    if (!searchLower) return availableStudents
    return availableStudents.filter((s) => {
      const hay = [
        s.first_name,
        s.last_name,
        s.student_id,
        s.email,
        deptMap.get(s.department_id || ''),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(searchLower)
    })
  }, [availableStudents, searchLower, deptMap])

  if (!open || !teacher) return null

  const formatStudentOption = (s: UserProfile) => {
    const id = s.student_id || '—'
    const dept = s.department_id ? deptMap.get(s.department_id) : null
    return `${studentFullName(s)} · ${id}${dept ? ` · ${dept}` : ''}`
  }

  const tabs: { id: Tab; label: string; icon: typeof User; badge?: number }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'advisees', label: 'Advisees', icon: Users, badge: advisees.length },
    { id: 'security', label: 'Security', icon: KeyRound },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b bg-slate-50/80 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Pencil className="w-5 h-5 text-slate-700" />
              <h2 className="text-xl font-semibold text-slate-900">Edit teacher</h2>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              {studentFullName(teacher as UserProfile)} · {teacher.email}
            </p>
          </div>
          <button type="button" onClick={handleClose} className="p-2 hover:bg-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 pt-4 border-b shrink-0">
          {tabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 -mb-px transition-colors ${
                tab === id
                  ? 'border-primary-600 text-primary-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {badge != null && badge > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-slate-200 text-slate-700">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Alerts */}
        <div className="px-6 pt-4 shrink-0 space-y-2">
          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-lg">
              {error}
            </p>
          )}
          {success && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-lg">
              {success}
            </p>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {tab === 'profile' && (
            <form id="teacher-profile-form" onSubmit={handleSave} className="space-y-4 max-w-2xl">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">First name</label>
                  <input
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Last name</label>
                  <input
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Employee ID</label>
                  <input
                    required
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Faculty role</label>
                <select
                  value={form.facultyRole}
                  onChange={(e) => setForm({ ...form, facultyRole: e.target.value as FacultyRole })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {FACULTY_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Advisor roles can manage advisees on the Advisees tab.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="e.g. Professor"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Faculty</label>
                  <select
                    value={form.facultyId}
                    onChange={(e) => setForm({ ...form, facultyId: e.target.value, departmentId: '' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">Select faculty</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                {form.facultyId && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
                    <select
                      value={form.departmentId}
                      onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Office location</label>
                  <input
                    value={form.officeLocation}
                    onChange={(e) => setForm({ ...form, officeLocation: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Office hours</label>
                  <input
                    value={form.officeHours}
                    onChange={(e) => setForm({ ...form, officeHours: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg cursor-pointer bg-slate-50/50">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4"
                />
                <span className="text-sm font-medium text-slate-700">Account active</span>
              </label>
            </form>
          )}

          {tab === 'advisees' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-slate-600" />
                  Assign advisees
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Link students to this advisor for academic advising. This is separate from course
                  enrollment — advisees appear under <strong>My Advisees</strong>, not Class Roster.
                </p>
              </div>

              {!isAdvisorRole ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
                  Set this teacher&apos;s role to <strong>Advisor</strong> or{' '}
                  <strong>Instructor &amp; Advisor</strong> on the Profile tab and save, then return here
                  to assign students.
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Add student
                    </p>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="search"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search by name, student ID, email, or department..."
                        className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                      />
                    </div>
                    {studentsLoading ? (
                      <div className="flex items-center gap-2 text-sm text-slate-500 py-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading students...
                      </div>
                    ) : allStudents.length === 0 ? (
                      <p className="text-sm text-amber-800">
                        No active students found. Add students under Admin → Students first.
                      </p>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(e.target.value)}
                          className="flex-1 px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white min-w-0"
                        >
                          <option value="">
                            {filteredAvailable.length === 0
                              ? 'No matching students available'
                              : 'Select student to assign...'}
                          </option>
                          {filteredAvailable.map((s) => (
                            <option key={s.id} value={s.id}>
                              {formatStudentOption(s)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleAssignAdvisee}
                          disabled={adviseeLoading || !selectedStudentId}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50 shrink-0"
                        >
                          {adviseeLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <UserPlus className="w-4 h-4" />
                          )}
                          Assign
                        </button>
                      </div>
                    )}
                    {availableStudents.length === 0 && advisees.length > 0 && !studentsLoading && (
                      <p className="text-xs text-slate-600">
                        All active students are already assigned to this advisor. Remove one below to
                        free a slot, or add new students in Admin → Students.
                      </p>
                    )}
                    {searchLower && filteredAvailable.length > 0 && (
                      <p className="text-xs text-slate-500">
                        {filteredAvailable.length} student(s) match your search
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-slate-900">
                        Assigned advisees ({advisees.length})
                      </h4>
                    </div>

                    {adviseeLoading && advisees.length === 0 ? (
                      <div className="flex justify-center py-12 border border-slate-200 rounded-xl">
                        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                      </div>
                    ) : advisees.length === 0 ? (
                      <div className="text-center py-12 border border-dashed border-slate-300 rounded-xl bg-slate-50/50">
                        <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-600 font-medium">No advisees assigned yet</p>
                        <p className="text-xs text-slate-500 mt-1">
                          Use the form above to assign students to this advisor.
                        </p>
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto min-h-[280px] max-h-[360px] overflow-y-auto">
                          <table className="w-full text-sm">
                            <thead className="bg-slate-100 border-b sticky top-0">
                              <tr>
                                <th className="text-left p-3 font-medium text-slate-700">Name</th>
                                <th className="text-left p-3 font-medium text-slate-700">Student ID</th>
                                <th className="text-left p-3 font-medium text-slate-700 hidden sm:table-cell">
                                  Email
                                </th>
                                <th className="text-left p-3 font-medium text-slate-700 hidden md:table-cell">
                                  Department
                                </th>
                                <th className="text-left p-3 font-medium text-slate-700 hidden lg:table-cell">
                                  Sem.
                                </th>
                                <th className="text-right p-3 font-medium text-slate-700 w-20">
                                  Remove
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {advisees.map((a) => {
                                const s = a.student
                                return (
                                  <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                                    <td className="p-3 font-medium text-slate-900">
                                      {studentFullName(s)}
                                    </td>
                                    <td className="p-3 text-slate-600 font-mono text-xs">
                                      {s?.student_id || '—'}
                                    </td>
                                    <td className="p-3 text-slate-600 text-xs hidden sm:table-cell">
                                      {s?.email || '—'}
                                    </td>
                                    <td className="p-3 text-slate-600 hidden md:table-cell">
                                      {s?.department_id
                                        ? deptMap.get(s.department_id) || '—'
                                        : '—'}
                                    </td>
                                    <td className="p-3 text-slate-600 hidden lg:table-cell">
                                      {s?.current_semester ?? '—'}
                                    </td>
                                    <td className="p-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAdvisee(a.student_id)}
                                        disabled={adviseeLoading}
                                        title="Remove advisee"
                                        className="inline-flex items-center justify-center p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-4 max-w-xl">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-slate-600" />
                  Reset password
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Set a new password for this teacher account (minimum 8 characters).
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  minLength={8}
                  placeholder="New password (min 8)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1 px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={handleResetPassword}
                  disabled={resetting || newPassword.length < 8}
                  className="px-5 py-2.5 bg-slate-800 text-white rounded-lg text-sm font-medium disabled:opacity-50 shrink-0"
                >
                  {resetting ? 'Resetting...' : 'Reset password'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t bg-slate-50 flex justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-5 py-2.5 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-white"
          >
            Close
          </button>
          {tab === 'profile' && (
            <button
              type="submit"
              form="teacher-profile-form"
              disabled={loading}
              className="px-5 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save profile'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
