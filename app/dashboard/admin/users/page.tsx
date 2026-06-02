'use client'

import { useEffect, useState, useCallback } from 'react'
import { getAllUserProfiles } from '@/lib/supabase/queries'
import type { UserProfile } from '@/lib/supabase/types'
import { getRoleLabel } from '@/lib/auth/roles'
import CreateUserModal from '@/components/admin/CreateUserModal'
import { Loader2, Users, UserPlus } from 'lucide-react'

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [filter, setFilter] = useState<'all' | 'student' | 'faculty' | 'admin'>('all')
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    const data = await getAllUserProfiles()
    setUsers(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const filtered = filter === 'all' ? users : users.filter((u) => u.role === filter)

  const handleCreated = () => {
    setSuccessMessage('User created successfully.')
    loadUsers()
    setTimeout(() => setSuccessMessage(null), 5000)
  }

  if (loading && users.length === 0) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Users className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Users</h1>
            <p className="text-slate-600">All students, teachers, and registration office accounts</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
        >
          <UserPlus className="w-5 h-5" />
          Create user
        </button>
      </div>

      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 text-green-800 rounded-lg text-sm">
          {successMessage}
        </div>
      )}

      <div className="flex gap-2 mb-6 flex-wrap">
        {(['all', 'student', 'faculty', 'admin'] as const).map((r) => (
          <button
            key={r}
            onClick={() => setFilter(r)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              filter === r ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {r === 'all' ? 'All' : getRoleLabel(r)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left p-4 font-semibold text-slate-700">Name</th>
              <th className="text-left p-4 font-semibold text-slate-700">Email</th>
              <th className="text-left p-4 font-semibold text-slate-700">Role</th>
              <th className="text-left p-4 font-semibold text-slate-700">ID</th>
              <th className="text-left p-4 font-semibold text-slate-700">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="p-4">
                  {u.first_name} {u.last_name}
                </td>
                <td className="p-4 text-slate-600">{u.email}</td>
                <td className="p-4">{getRoleLabel(u.role)}</td>
                <td className="p-4 text-slate-600">{u.student_id || u.employee_id || '—'}</td>
                <td className="p-4">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      u.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-slate-500">No users found.</p>
        )}
      </div>

      <CreateUserModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleCreated}
      />
    </div>
  )
}
