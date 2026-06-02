'use client'

import { useCallback, useEffect, useState } from 'react'
import { adminFetch } from '@/lib/auth/client-session'
import type { Department, Faculty } from '@/lib/supabase/types'
import FacultyFormModal from '@/components/admin/FacultyFormModal'
import DepartmentFormModal from '@/components/admin/DepartmentFormModal'
import { Building2, Loader2, Plus, Pencil, Trash2, Users } from 'lucide-react'

type Tab = 'departments' | 'faculties'

export default function AdminDepartmentsPage() {
  const [tab, setTab] = useState<Tab>('departments')
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [facultyFilter, setFacultyFilter] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [showFacultyModal, setShowFacultyModal] = useState(false)
  const [editFaculty, setEditFaculty] = useState<Faculty | null>(null)
  const [showDeptModal, setShowDeptModal] = useState(false)
  const [editDepartment, setEditDepartment] = useState<Department | null>(null)

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 6000)
  }

  const loadFaculties = useCallback(async () => {
    const res = await adminFetch('/api/admin/faculties')
    const data = await res.json()
    if (res.ok) setFaculties(data.faculties || [])
    else showMsg('error', data.error || 'Failed to load faculties')
  }, [])

  const loadDepartments = useCallback(async () => {
    const url = facultyFilter
      ? `/api/admin/departments?facultyId=${facultyFilter}`
      : '/api/admin/departments'
    const res = await adminFetch(url)
    const data = await res.json()
    if (res.ok) setDepartments(data.departments || [])
    else showMsg('error', data.error || 'Failed to load departments')
  }, [facultyFilter])

  const load = useCallback(async () => {
    setLoading(true)
    await Promise.all([loadFaculties(), loadDepartments()])
    setLoading(false)
  }, [loadFaculties, loadDepartments])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!loading) loadDepartments()
  }, [facultyFilter, loading, loadDepartments])

  const deleteFaculty = async (f: Faculty) => {
    if (!confirm(`Delete faculty "${f.name}"?`)) return
    setDeletingId(f.id)
    try {
      const res = await adminFetch(`/api/admin/faculties/${f.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      showMsg('success', 'Faculty deleted.')
      load()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  const deleteDepartment = async (d: Department) => {
    if (!confirm(`Delete department "${d.name}"?`)) return
    setDeletingId(d.id)
    try {
      const res = await adminFetch(`/api/admin/departments/${d.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to delete')
      showMsg('success', 'Department deleted.')
      loadDepartments()
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Building2 className="w-8 h-8 text-slate-700" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Department Management</h1>
            <p className="text-slate-600">Create departments, manage faculties, assign department heads</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (tab === 'faculties') {
              setEditFaculty(null)
              setShowFacultyModal(true)
            } else {
              setEditDepartment(null)
              setShowDeptModal(true)
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700"
        >
          <Plus className="w-5 h-5" />
          {tab === 'faculties' ? 'New faculty' : 'New department'}
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm border ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('departments')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
            tab === 'departments' ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-600'
          }`}
        >
          Departments
        </button>
        <button
          type="button"
          onClick={() => setTab('faculties')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
            tab === 'faculties' ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-600'
          }`}
        >
          Faculties
        </button>
      </div>

      {tab === 'faculties' ? (
        <div className="bg-white rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left p-4">Code</th>
                <th className="text-left p-4">Name</th>
                <th className="text-left p-4">Dean</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {faculties.map((f) => (
                <tr key={f.id} className="border-b hover:bg-slate-50">
                  <td className="p-4 font-mono">{f.code}</td>
                  <td className="p-4 font-medium">{f.name}</td>
                  <td className="p-4 text-slate-600">{f.dean_name || '—'}</td>
                  <td className="p-4 text-right">
                    <button type="button" onClick={() => { setEditFaculty(f); setShowFacultyModal(true) }} className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded-lg mr-1">
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button type="button" disabled={deletingId === f.id} onClick={() => deleteFaculty(f)} className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-red-200 text-red-700 rounded-lg disabled:opacity-50">
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {faculties.length === 0 && <p className="p-8 text-center text-slate-500">No faculties yet.</p>}
        </div>
      ) : (
        <>
          <select value={facultyFilter} onChange={(e) => setFacultyFilter(e.target.value)} className="px-4 py-2 border rounded-lg bg-white text-sm max-w-xs">
            <option value="">All faculties</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <div className="bg-white rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="text-left p-4">Code</th>
                  <th className="text-left p-4">Department</th>
                  <th className="text-left p-4">Faculty</th>
                  <th className="text-left p-4">Head</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d.id} className="border-b hover:bg-slate-50">
                    <td className="p-4 font-mono">{d.code}</td>
                    <td className="p-4 font-medium">{d.name}</td>
                    <td className="p-4 text-slate-600">{d.faculty?.name || '—'}</td>
                    <td className="p-4">
                      {d.head ? (
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Users className="w-3.5 h-3.5" />
                          {d.head.first_name} {d.head.last_name}
                        </span>
                      ) : (
                        <span className="text-slate-400">{d.head_name || '—'}</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <button type="button" onClick={() => { setEditDepartment(d); setShowDeptModal(true) }} className="inline-flex items-center gap-1 px-2 py-1 text-xs border rounded-lg mr-1">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button type="button" disabled={deletingId === d.id} onClick={() => deleteDepartment(d)} className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-red-200 text-red-700 rounded-lg disabled:opacity-50">
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {departments.length === 0 && <p className="p-8 text-center text-slate-500">No departments yet.</p>}
          </div>
        </>
      )}

      <FacultyFormModal open={showFacultyModal} faculty={editFaculty} onClose={() => setShowFacultyModal(false)} onSaved={() => { showMsg('success', 'Faculty saved.'); load() }} />
      <DepartmentFormModal open={showDeptModal} department={editDepartment} faculties={faculties} onClose={() => setShowDeptModal(false)} onSaved={() => { showMsg('success', 'Department saved.'); load() }} />
    </div>
  )
}
