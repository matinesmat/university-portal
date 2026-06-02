'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import { getAllDepartments } from '@/lib/supabase/queries'
import CreateUserModal from '@/components/admin/CreateUserModal'
import type { AccessRequest, Department } from '@/lib/supabase/types'
import {
  Loader2,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
} from 'lucide-react'

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected'

export default function AdminAccessRequestsPage() {
  const [requests, setRequests] = useState<AccessRequest[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [approveRequest, setApproveRequest] = useState<AccessRequest | null>(null)

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments])

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 5000)
  }

  const load = useCallback(async () => {
    setLoading(true)
    const params = statusFilter === 'all' ? '' : `?status=${statusFilter}`
    const res = await adminFetch(`/api/admin/access-requests${params}`)
    const data = await res.json()
    if (res.ok) {
      setRequests(data.requests || [])
    } else {
      showMsg('error', data.error || 'Failed to load requests')
      setRequests([])
    }
    setLoading(false)
  }, [statusFilter])

  useEffect(() => {
    getAllDepartments().then(setDepartments)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return requests
    return requests.filter((r) => {
      const dept = r.department_id ? deptMap.get(r.department_id)?.name : ''
      return (
        r.first_name.toLowerCase().includes(q) ||
        r.last_name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.requested_role.includes(q) ||
        (dept || '').toLowerCase().includes(q)
      )
    })
  }, [requests, search, deptMap])

  const handleReject = async (req: AccessRequest) => {
    const note = window.prompt('Optional reason for rejection (shown in admin notes):')
    if (note === null) return

    setActingId(req.id)
    try {
      const res = await adminFetch(`/api/admin/access-requests/${req.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'rejected', adminNotes: note || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to reject request')
      showMsg('success', `Request from ${req.email} rejected.`)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to reject')
    } finally {
      setActingId(null)
    }
  }

  const handleAccountCreated = async () => {
    if (!approveRequest) return
    try {
      const res = await adminFetch(`/api/admin/access-requests/${approveRequest.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'approved', adminNotes: 'Account created by registration office.' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to mark request approved')
      showMsg('success', `Account created and request for ${approveRequest.email} marked approved.`)
      setApproveRequest(null)
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Account created but failed to update request')
      setApproveRequest(null)
      load()
    }
  }

  const statusBadge = (status: AccessRequest['status']) => {
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
          <Clock className="w-3 h-3" /> Pending
        </span>
      )
    }
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
          <CheckCircle2 className="w-3 h-3" /> Approved
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
        <XCircle className="w-3 h-3" /> Rejected
      </span>
    )
  }

  const approveInitialValues = approveRequest
    ? {
        email: approveRequest.email,
        firstName: approveRequest.first_name,
        lastName: approveRequest.last_name,
        departmentId: approveRequest.department_id || '',
        facultyId: approveRequest.department_id
          ? deptMap.get(approveRequest.department_id)?.faculty_id || ''
          : '',
        role: approveRequest.requested_role,
      }
    : undefined

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-7 h-7" />
            Access Requests
          </h1>
          <p className="text-slate-600 mt-1 text-sm">
            Review portal access requests. Approve by creating an account; reject if not eligible.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-lg text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, role..."
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
        >
          <option value="pending">Pending</option>
          <option value="all">All</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-slate-500" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
          <UserPlus className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600">No access requests found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left p-3 font-semibold text-slate-700">Name</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Email</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Role</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Department</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Submitted</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Status</th>
                  <th className="text-left p-3 font-semibold text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((req) => (
                  <tr key={req.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="p-3 font-medium">
                      {req.first_name} {req.last_name}
                    </td>
                    <td className="p-3 text-slate-600">{req.email}</td>
                    <td className="p-3 capitalize">{req.requested_role}</td>
                    <td className="p-3 text-slate-600">
                      {req.department_id
                        ? deptMap.get(req.department_id)?.name || '—'
                        : '—'}
                    </td>
                    <td className="p-3 text-slate-500 text-xs">
                      {new Date(req.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-3">{statusBadge(req.status)}</td>
                    <td className="p-3">
                      {req.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actingId === req.id}
                            onClick={() => setApproveRequest(req)}
                            className="px-3 py-1.5 text-xs font-medium bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                          >
                            Approve & create account
                          </button>
                          <button
                            type="button"
                            disabled={actingId === req.id}
                            onClick={() => handleReject(req)}
                            className="px-3 py-1.5 text-xs font-medium border border-red-300 text-red-700 rounded-lg hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                      {req.message && (
                        <p className="text-xs text-slate-500 mt-1 max-w-xs truncate" title={req.message}>
                          Note: {req.message}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CreateUserModal
        open={!!approveRequest}
        onClose={() => setApproveRequest(null)}
        onCreated={handleAccountCreated}
        studentOnly={approveRequest?.requested_role === 'student'}
        facultyOnly={approveRequest?.requested_role === 'faculty'}
        initialValues={approveInitialValues}
      />
    </div>
  )
}
