'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { getUsersByRole, getAllDepartments, getAdvisorCountsByFaculty } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import { getFacultyRoleLabel } from '@/lib/auth/faculty-roles'
import type { Department, UserProfile } from '@/lib/supabase/types'
import CreateUserModal from '@/components/admin/CreateUserModal'
import EditFacultyModal from '@/components/admin/EditFacultyModal'
import {
  Loader2,
  Users,
  UserPlus,
  Pencil,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react'

export default function AdminFacultyPage() {
  const [teachers, setTeachers] = useState<UserProfile[]>([])
  const [adviseeCounts, setAdviseeCounts] = useState<Map<string, number>>(new Map())
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editTeacher, setEditTeacher] = useState<UserProfile | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [roleFilter, setRoleFilter] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [facultyData, deptData, counts] = await Promise.all([
      getUsersByRole('faculty'),
      getAllDepartments(),
      getAdvisorCountsByFaculty(),
    ])
    setTeachers(facultyData)
    setDepartments(deptData)
    setAdviseeCounts(counts)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const departmentMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return teachers.filter((t) => {
      if (statusFilter === 'active' && !t.is_active) return false
      if (statusFilter === 'inactive' && t.is_active) return false
      if (departmentFilter && t.department_id !== departmentFilter) return false
      if (roleFilter && t.faculty_role !== roleFilter) return false
      if (!q) return true
      const dept = t.department_id ? departmentMap.get(t.department_id)?.name : ''
      return (
        t.first_name.toLowerCase().includes(q) ||
        t.last_name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        (t.employee_id || '').toLowerCase().includes(q) ||
        (dept || '').toLowerCase().includes(q)
      )
    })
  }, [teachers, search, departmentFilter, roleFilter, statusFilter, departmentMap])

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const handleToggleActive = async (teacher: UserProfile) => {
    setTogglingId(teacher.id)
    try {
      const res = await adminFetch(`/api/admin/users/${teacher.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !teacher.is_active }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update status')
      showMsg(
        'success',
        `${teacher.first_name} ${teacher.last_name} is now ${teacher.is_active ? 'inactive' : 'active'}.`
      )
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to update status')
    } finally {
      setTogglingId(null)
    }
  }

  const handleRemove = async (teacher: UserProfile) => {
    if (
      !confirm(
        `Remove ${teacher.first_name} ${teacher.last_name}? They will be deactivated and unassigned from courses.`
      )
    ) {
      return
    }
    setRemovingId(teacher.id)
    try {
      const res = await adminFetch(`/api/admin/users/${teacher.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove teacher')
      showMsg('success', 'Teacher removed successfully.')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to remove teacher')
    } finally {
      setRemovingId(null)
    }
  }

  if (loading && teachers.length === 0) {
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
          <Users className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Faculty / Teacher Management</h1>
            <p className="text-slate-600">
              Create teachers, assign roles, manage advisers, and edit accounts
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
        >
          <UserPlus className="w-5 h-5" />
          Add teacher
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
            placeholder="Search by name, email, or employee ID..."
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
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-lg bg-white min-w-[160px]"
        >
          <option value="">All roles</option>
          <option value="instructor">Instructor</option>
          <option value="advisor">Advisor</option>
          <option value="instructor_advisor">Instructor & Advisor</option>
          <option value="department_head">Department Head</option>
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
                <th className="text-left p-4 font-semibold text-slate-700">Teacher</th>
                <th className="text-left p-4 font-semibold text-slate-700">Employee ID</th>
                <th className="text-left p-4 font-semibold text-slate-700">Department</th>
                <th className="text-left p-4 font-semibold text-slate-700">Role</th>
                <th className="text-left p-4 font-semibold text-slate-700">Advisees</th>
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
                  <td className="p-4 text-slate-700 font-mono">{s.employee_id || '—'}</td>
                  <td className="p-4 text-slate-600">
                    {s.department_id ? departmentMap.get(s.department_id)?.name || '—' : '—'}
                  </td>
                  <td className="p-4 text-slate-600">{getFacultyRoleLabel(s.faculty_role)}</td>
                  <td className="p-4 text-slate-600">{adviseeCounts.get(s.id) ?? 0}</td>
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
                        onClick={() => setEditTeacher(s)}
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
                      <button
                        type="button"
                        disabled={removingId === s.id}
                        onClick={() => handleRemove(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">No teachers match your filters.</p>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Showing {filtered.length} of {teachers.length} teachers
      </p>

      <CreateUserModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => {
          showMsg('success', 'Teacher created successfully.')
          load()
        }}
        facultyOnly
      />

      <EditFacultyModal
        open={Boolean(editTeacher)}
        teacher={editTeacher}
        onClose={() => setEditTeacher(null)}
        onSaved={load}
      />
    </div>
  )
}
