'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAllUserProfiles } from '@/lib/supabase/queries'
import { adminFetch } from '@/lib/auth/client-session'
import { getRoleLabel } from '@/lib/auth/roles'
import { PERMISSION_LABELS } from '@/lib/security/constants'
import type { AuditLog, UserProfile, UserRole } from '@/lib/supabase/types'
import type { EffectivePermission as EffectivePerm } from '@/lib/security/permissions'
import {
  Loader2,
  Shield,
  Lock,
  Unlock,
  UserCog,
  ScrollText,
  KeyRound,
  Search,
} from 'lucide-react'

type Tab = 'accounts' | 'permissions' | 'audit'

const ACTION_LABELS: Record<string, string> = {
  'user.role_changed': 'Role changed',
  'user.locked': 'Account locked',
  'user.unlocked': 'Account unlocked',
  'user.permissions_updated': 'Permissions updated',
}

export default function AdminSecurityPage() {
  const [tab, setTab] = useState<Tab>('accounts')
  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [search, setSearch] = useState('')
  const [actingId, setActingId] = useState<string | null>(null)

  const [selectedUserId, setSelectedUserId] = useState('')
  const [permissions, setPermissions] = useState<EffectivePerm[]>([])
  const [permLoading, setPermLoading] = useState(false)
  const [permDirty, setPermDirty] = useState<Record<string, boolean | null>>({})

  const [roleModalUser, setRoleModalUser] = useState<UserProfile | null>(null)
  const [newRole, setNewRole] = useState<UserRole>('student')
  const [roleStudentId, setRoleStudentId] = useState('')
  const [roleEmployeeId, setRoleEmployeeId] = useState('')

  const [lockReason, setLockReason] = useState('')
  const [lockModalUser, setLockModalUser] = useState<UserProfile | null>(null)

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditFilter, setAuditFilter] = useState('')

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const loadUsers = useCallback(async () => {
    const data = await getAllUserProfiles()
    setUsers(data)
  }, [])

  useEffect(() => {
    loadUsers().finally(() => setLoading(false))
  }, [loadUsers])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.first_name.toLowerCase().includes(q) ||
        u.last_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.student_id || '').toLowerCase().includes(q) ||
        (u.employee_id || '').toLowerCase().includes(q)
    )
  }, [users, search])

  const selectedUser = users.find((u) => u.id === selectedUserId)

  const loadPermissions = useCallback(async (userId: string) => {
    setPermLoading(true)
    setPermDirty({})
    try {
      const res = await adminFetch(`/api/admin/security/users/${userId}/permissions`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load permissions')
      setPermissions(data.permissions || [])
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load permissions')
      setPermissions([])
    } finally {
      setPermLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'permissions' && selectedUserId) loadPermissions(selectedUserId)
  }, [tab, selectedUserId, loadPermissions])

  const loadAudit = useCallback(async () => {
    setAuditLoading(true)
    try {
      const qs = auditFilter ? `?action=${encodeURIComponent(auditFilter)}` : ''
      const res = await adminFetch(`/api/admin/security/audit${qs}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load audit log')
      setAuditLogs(data.logs || [])
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to load audit log')
    } finally {
      setAuditLoading(false)
    }
  }, [auditFilter])

  useEffect(() => {
    if (tab === 'audit') loadAudit()
  }, [tab, loadAudit])

  const openRoleModal = (u: UserProfile) => {
    setRoleModalUser(u)
    setNewRole(u.role)
    setRoleStudentId(u.student_id || '')
    setRoleEmployeeId(u.employee_id || '')
  }

  const submitRoleChange = async () => {
    if (!roleModalUser) return
    setActingId(roleModalUser.id)
    try {
      const res = await adminFetch(`/api/admin/security/users/${roleModalUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: newRole,
          studentId: newRole === 'student' ? roleStudentId : undefined,
          employeeId: newRole === 'faculty' ? roleEmployeeId : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to change role')
      showMsg('success', `Role updated to ${getRoleLabel(newRole)}.`)
      setRoleModalUser(null)
      loadUsers()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to change role')
    } finally {
      setActingId(null)
    }
  }

  const submitLock = async (locked: boolean) => {
    if (!lockModalUser) return
    setActingId(lockModalUser.id)
    try {
      const res = await adminFetch(`/api/admin/security/users/${lockModalUser.id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ locked, reason: locked ? lockReason : undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to update account')
      showMsg('success', locked ? 'Account locked.' : 'Account unlocked.')
      setLockModalUser(null)
      setLockReason('')
      loadUsers()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to update account')
    } finally {
      setActingId(null)
    }
  }

  const togglePermission = (key: string, current: EffectivePerm) => {
    const nextGranted = !current.effective
    setPermissions((prev) =>
      prev.map((p) =>
        p.key === key
          ? { ...p, effective: nextGranted, source: nextGranted ? 'grant' : 'deny' }
          : p
      )
    )
    const roleDefault = current.source === 'role' && nextGranted === current.effective
    setPermDirty((d) => ({
      ...d,
      [key]: roleDefault ? null : nextGranted,
    }))
  }

  const savePermissions = async () => {
    if (!selectedUserId) return
    const changes = Object.entries(permDirty)
      .filter(([, v]) => v !== undefined)
      .map(([key, granted]) => ({ key, granted: granted as boolean | null }))

    if (changes.length === 0) {
      showMsg('error', 'No permission changes to save.')
      return
    }

    setActingId(selectedUserId)
    try {
      const res = await adminFetch(`/api/admin/security/users/${selectedUserId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: changes }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save permissions')
      setPermissions(data.permissions || [])
      setPermDirty({})
      showMsg('success', 'Permissions updated.')
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to save permissions')
    } finally {
      setActingId(null)
    }
  }

  const resetPermissionOverrides = async () => {
    if (!selectedUserId || !confirm('Reset all permission overrides to role defaults?')) return
    setActingId(selectedUserId)
    try {
      const res = await adminFetch(`/api/admin/security/users/${selectedUserId}/permissions`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load')
      const overrides = (data.overrides || []) as { permission_key: string }[]
      const changes = overrides.map((o) => ({
        key: o.permission_key,
        granted: null as boolean | null,
      }))
      if (changes.length === 0) {
        showMsg('error', 'No overrides to reset.')
        return
      }
      const putRes = await adminFetch(`/api/admin/security/users/${selectedUserId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: changes }),
      })
      const putData = await putRes.json()
      if (!putRes.ok) throw new Error(putData.error || 'Failed to reset')
      setPermissions(putData.permissions || [])
      setPermDirty({})
      showMsg('success', 'Permissions reset to role defaults.')
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to reset')
    } finally {
      setActingId(null)
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof Shield }[] = [
    { id: 'accounts', label: 'Accounts & roles', icon: UserCog },
    { id: 'permissions', label: 'Permissions', icon: KeyRound },
    { id: 'audit', label: 'Audit log', icon: ScrollText },
  ]

  const submitLockForUser = async (u: UserProfile, locked: boolean) => {
    setActingId(u.id)
    try {
      const res = await adminFetch(`/api/admin/security/users/${u.id}/lock`, {
        method: 'PATCH',
        body: JSON.stringify({ locked }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      showMsg('success', locked ? 'Account locked.' : 'Account unlocked.')
      loadUsers()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed')
    } finally {
      setActingId(null)
    }
  }

  if (loading && users.length === 0) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Shield className="h-7 w-7 text-primary-600" />
          Security & Permissions
        </h1>
        <p className="text-slate-600 mt-1">
          Change roles, lock accounts, manage permission overrides, and review audit activity.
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

      {tab === 'accounts' && (
        <>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left p-4 font-semibold text-slate-700">User</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Role</th>
                  <th className="text-left p-4 font-semibold text-slate-700">Status</th>
                  <th className="text-right p-4 font-semibold text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-4">
                      <p className="font-medium text-slate-900">
                        {u.first_name} {u.last_name}
                      </p>
                      <p className="text-slate-500 text-xs">{u.email}</p>
                    </td>
                    <td className="p-4">{getRoleLabel(u.role)}</td>
                    <td className="p-4">
                      {u.is_active ? (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          Locked
                        </span>
                      )}
                      {u.lock_reason && (
                        <p className="text-xs text-slate-500 mt-1 max-w-[200px] truncate" title={u.lock_reason}>
                          {u.lock_reason}
                        </p>
                      )}
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        type="button"
                        disabled={actingId === u.id}
                        onClick={() => openRoleModal(u)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border border-slate-300 hover:bg-slate-50"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        Role
                      </button>
                      <button
                        type="button"
                        disabled={actingId === u.id}
                        onClick={() => {
                          if (u.is_active) {
                            setLockModalUser(u)
                            setLockReason('')
                          } else {
                            if (confirm(`Unlock ${u.first_name} ${u.last_name}?`)) submitLockForUser(u, false)
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border ${
                          u.is_active
                            ? 'border-red-200 text-red-700 hover:bg-red-50'
                            : 'border-green-200 text-green-700 hover:bg-green-50'
                        }`}
                      >
                        {u.is_active ? (
                          <>
                            <Lock className="h-3.5 w-3.5" /> Lock
                          </>
                        ) : (
                          <>
                            <Unlock className="h-3.5 w-3.5" /> Unlock
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 && (
              <p className="p-8 text-center text-slate-500">No users match your search.</p>
            )}
          </div>
        </>
      )}

      {tab === 'permissions' && (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <label className="text-sm font-medium text-slate-700 block mb-2">Select user</label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="">Choose a user…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.first_name} {u.last_name} ({getRoleLabel(u.role)})
                </option>
              ))}
            </select>
            {selectedUser && (
              <p className="text-xs text-slate-500 mt-2">
                Role defaults apply unless you grant or deny a permission below.
              </p>
            )}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            {!selectedUserId ? (
              <p className="text-slate-500 text-sm">Select a user to manage permissions.</p>
            ) : permLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="font-semibold text-slate-900">
                    {selectedUser?.first_name} {selectedUser?.last_name}
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetPermissionOverrides}
                      disabled={actingId === selectedUserId}
                      className="text-sm px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Reset to role defaults
                    </button>
                    <button
                      type="button"
                      onClick={savePermissions}
                      disabled={actingId === selectedUserId || Object.keys(permDirty).length === 0}
                      className="text-sm px-3 py-1.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                    >
                      Save changes
                    </button>
                  </div>
                </div>
                <ul className="space-y-2">
                  {permissions.map((p) => (
                    <li
                      key={p.key}
                      className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 last:border-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {PERMISSION_LABELS[p.key as keyof typeof PERMISSION_LABELS] || p.label}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.source === 'role' && 'From role default'}
                          {p.source === 'grant' && 'Explicit grant'}
                          {p.source === 'deny' && 'Explicit deny'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePermission(p.key, p)}
                        className={`relative w-11 h-6 rounded-full transition-colors ${
                          p.effective ? 'bg-primary-600' : 'bg-slate-300'
                        }`}
                        aria-pressed={p.effective}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                            p.effective ? 'translate-x-5' : ''
                          }`}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs text-slate-600 block mb-1">Filter by action</label>
              <select
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">All actions</option>
                {Object.entries(ACTION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={loadAudit}
              disabled={auditLoading}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {auditLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
              </div>
            ) : auditLogs.length === 0 ? (
              <p className="p-8 text-center text-slate-500 text-sm">No audit entries yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left p-3 font-semibold text-slate-700">When</th>
                    <th className="text-left p-3 font-semibold text-slate-700">Action</th>
                    <th className="text-left p-3 font-semibold text-slate-700">Actor</th>
                    <th className="text-left p-3 font-semibold text-slate-700">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-b border-slate-100">
                      <td className="p-3 text-slate-600 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="p-3">
                        <span className="font-medium text-slate-800">
                          {ACTION_LABELS[log.action] || log.action}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{log.actor_email || '—'}</td>
                      <td className="p-3 text-slate-600 text-xs max-w-md">
                        {log.details && typeof log.details === 'object' ? (
                          <pre className="whitespace-pre-wrap font-sans">
                            {JSON.stringify(log.details, null, 0).slice(0, 200)}
                          </pre>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {roleModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Change role</h3>
            <p className="text-sm text-slate-600">
              {roleModalUser.first_name} {roleModalUser.last_name} ({roleModalUser.email})
            </p>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="student">Student</option>
              <option value="faculty">Teacher / Advisor</option>
              <option value="admin">Registration Office</option>
            </select>
            {newRole === 'student' && (
              <input
                type="text"
                value={roleStudentId}
                onChange={(e) => setRoleStudentId(e.target.value)}
                placeholder="Student ID"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            )}
            {newRole === 'faculty' && (
              <input
                type="text"
                value={roleEmployeeId}
                onChange={(e) => setRoleEmployeeId(e.target.value)}
                placeholder="Employee ID"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleModalUser(null)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actingId === roleModalUser.id}
                onClick={submitRoleChange}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg disabled:opacity-50"
              >
                Save role
              </button>
            </div>
          </div>
        </div>
      )}

      {lockModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Lock account</h3>
            <p className="text-sm text-slate-600">
              {lockModalUser.first_name} {lockModalUser.last_name} will be unable to sign in.
            </p>
            <textarea
              value={lockReason}
              onChange={(e) => setLockReason(e.target.value)}
              placeholder="Reason (optional)"
              rows={3}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockModalUser(null)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actingId === lockModalUser.id}
                onClick={() => submitLock(true)}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg disabled:opacity-50"
              >
                Lock account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
