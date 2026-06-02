'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { getUsersByRole, getAllDepartments } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import type { Department, UserProfile } from '@/lib/supabase/types'
import CreateUserModal from '@/components/admin/CreateUserModal'
import EditStudentModal from '@/components/admin/EditStudentModal'
import {
  Loader2,
  GraduationCap,
  UserPlus,
  Pencil,
  Search,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<UserProfile[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editStudent, setEditStudent] = useState<UserProfile | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [studentData, deptData] = await Promise.all([getUsersByRole('student'), getAllDepartments()])
    setStudents(studentData)
    setDepartments(deptData)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const departmentMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      if (statusFilter === 'active' && !s.is_active) return false
      if (statusFilter === 'inactive' && s.is_active) return false
      if (departmentFilter && s.department_id !== departmentFilter) return false
      if (!q) return true
      const dept = s.department_id ? departmentMap.get(s.department_id)?.name : ''
      return (
        s.first_name.toLowerCase().includes(q) ||
        s.last_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.student_id || '').toLowerCase().includes(q) ||
        (dept || '').toLowerCase().includes(q)
      )
    })
  }, [students, search, departmentFilter, statusFilter, departmentMap])

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const handleToggleActive = async (student: UserProfile) => {
    setTogglingId(student.id)
    try {
      const res = await adminFetch(`/api/admin/users/${student.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !student.is_active }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status')
      showMsg('success', `${student.first_name} ${student.last_name} is now ${student.is_active ? 'inactive' : 'active'}.`)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  if (loading && students.length === 0) {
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
          <GraduationCap className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Student Management</h1>
            <p className="text-slate-600">
              Add students, assign numbers, transfer departments, and manage accounts
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
        >
          <UserPlus className="w-5 h-5" />
          Add student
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
            placeholder="Search by name, email, or student number..."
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
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[140px]"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left p-4 font-semibold text-slate-700">Student</th>
                <th className="text-left p-4 font-semibold text-slate-700">Student no.</th>
                <th className="text-left p-4 font-semibold text-slate-700">Department</th>
                <th className="text-left p-4 font-semibold text-slate-700">Level</th>
                <th className="text-left p-4 font-semibold text-slate-700">Status</th>
                <th className="text-right p-4 font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-4">
                    <div className="font-medium text-slate-900">
                      {s.first_name} {s.last_name}
                    </div>
                    <div className="text-slate-500 text-xs mt-0.5">{s.email}</div>
                  </td>
                  <td className="p-4 text-slate-700 font-mono">{s.student_id || '—'}</td>
                  <td className="p-4 text-slate-600">
                    {s.department_id ? departmentMap.get(s.department_id)?.name || '—' : '—'}
                  </td>
                  <td className="p-4 text-slate-600 capitalize">{s.academic_level || '—'}</td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        s.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {s.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditStudent(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={togglingId === s.id}
                        onClick={() => handleToggleActive(s)}
                        title={s.is_active ? 'Deactivate account' : 'Activate account'}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50"
                      >
                        {s.is_active ? (
                          <ToggleRight className="w-3.5 h-3.5 text-green-600" />
                        ) : (
                          <ToggleLeft className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {s.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">No students match your filters.</p>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Showing {filtered.length} of {students.length} students
      </p>

      <CreateUserModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => {
          showMsg('success', 'Student created successfully.')
          load()
        }}
        studentOnly
      />

      <EditStudentModal
        open={Boolean(editStudent)}
        student={editStudent}
        onClose={() => setEditStudent(null)}
        onSaved={load}
      />
    </div>
  )
}
